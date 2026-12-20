import { computeSafetyStatus } from './matchingEngine.ts';
import { store } from './store.ts';
import { awsAdapters } from './awsAdapters.ts';

export interface SafetyScanResult {
  scannedAt: string;
  checkedCount: number;
  newlyExpiredCount: number;
  approachingDeadlineCount: number;
  criticalCount: number;
}

/**
 * Mirrors the EventBridge scheduled Lambda (rate 10 minutes) that monitors
 * safe consumption deadlines, flags approaching warnings, and automatically
 * removes expired donations from active availability.
 */
export async function runFoodSafetyScan(): Promise<SafetyScanResult> {
  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  const alertsToPublish: Array<{ subject: string; message: string; detailType: string; donationId: string }> = [];

  const result = await store.mutate<SafetyScanResult>((draft) => {
    let checkedCount = 0;
    let newlyExpiredCount = 0;
    let approachingDeadlineCount = 0;
    let criticalCount = 0;

    for (const donation of draft.donations) {
      if (donation.status === 'COMPLETED' || donation.status === 'CANCELLED') {
        continue;
      }
      checkedCount += 1;
      const previousSafety = donation.safetyStatus;
      const nextSafety = computeSafetyStatus(donation.safeConsumptionDeadline, nowMs);
      donation.safetyStatus = nextSafety;

      if (nextSafety === 'EXPIRED' && donation.status !== 'EXPIRED') {
        donation.status = 'EXPIRED';
        donation.updatedAt = nowIso;
        newlyExpiredCount += 1;

        store.pushNotification(draft, {
          roleTarget: 'ALL',
          userId: donation.donorId,
          channel: 'EVENTBRIDGE_SAFETY',
          severity: 'CRITICAL',
          title: `Donation expired: ${donation.foodName}`,
          message: `Safe consumption deadline passed. Automatically removed from active availability and locked from allocation.`,
        });
        alertsToPublish.push({
          subject: `Expired donation locked: ${donation.foodName}`,
          message: `Donation ${donation.id} by ${donation.donorName} passed its deadline and was locked.`,
          detailType: 'DonationExpired',
          donationId: donation.id,
        });
      } else if (nextSafety === 'CRITICAL') {
        criticalCount += 1;
        if (previousSafety !== 'CRITICAL') {
          store.pushNotification(draft, {
            roleTarget: 'ALL',
            userId: donation.donorId,
            channel: 'EVENTBRIDGE_SAFETY',
            severity: 'CRITICAL',
            title: `Urgent (<30m left): ${donation.foodName}`,
            message: `Less than 30 minutes remain before safe consumption deadline. Confirm immediate dispatch or withdraw.`,
          });
          alertsToPublish.push({
            subject: `Critical deadline warning: ${donation.foodName}`,
            message: `Donation ${donation.id} has under 30 minutes remaining.`,
            detailType: 'DeadlineCritical',
            donationId: donation.id,
          });
        }
      } else if (nextSafety === 'APPROACHING_DEADLINE') {
        approachingDeadlineCount += 1;
        if (previousSafety === 'SAFE') {
          store.pushNotification(draft, {
            roleTarget: 'ALL',
            userId: donation.donorId,
            channel: 'EVENTBRIDGE_SAFETY',
            severity: 'WARNING',
            title: `Approaching deadline: ${donation.foodName}`,
            message: `Under 90 minutes remaining before safe consumption deadline. Prioritize matching and pickup.`,
          });
          alertsToPublish.push({
            subject: `Approaching deadline: ${donation.foodName}`,
            message: `Donation ${donation.id} has under 90 minutes remaining.`,
            detailType: 'DeadlineApproaching',
            donationId: donation.id,
          });
        }
      }
    }

    draft.adminConfig.lastSafetyScanAt = nowIso;

    return {
      scannedAt: nowIso,
      checkedCount,
      newlyExpiredCount,
      approachingDeadlineCount,
      criticalCount,
    };
  });

  // Dispatch real SNS / EventBridge events if live AWS credentials are configured
  for (const alert of alertsToPublish) {
    awsAdapters.publishNotification(alert.subject, alert.message, alert.detailType).catch(() => {});
    awsAdapters.emitSafetyEvent(alert.detailType, { donationId: alert.donationId, scannedAt: nowIso }).catch(() => {});
  }

  return result;
}
