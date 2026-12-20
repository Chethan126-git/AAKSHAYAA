import type {
  DonationRecord,
  GeoCoordinates,
  MatchResult,
  MatchScoreBreakdown,
  RecipientRequestRecord,
  SafetyStatus,
  UrgencyLevel,
} from './types.ts';

/**
 * Computes real great-circle distance in kilometers via Haversine formula.
 * Returns null if either coordinate pair is absent (never fabricates distances).
 */
export function calculateHaversineKm(a?: GeoCoordinates, b?: GeoCoordinates): number | null {
  if (!a || !b) return null;
  if (
    !Number.isFinite(a.lat) ||
    !Number.isFinite(a.lng) ||
    !Number.isFinite(b.lat) ||
    !Number.isFinite(b.lng)
  ) {
    return null;
  }
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  const km = 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
  return Math.round(km * 100) / 100;
}

export function computeSafetyStatus(safeConsumptionDeadline: string, nowMs = Date.now()): SafetyStatus {
  const deadlineMs = new Date(safeConsumptionDeadline).getTime();
  if (!Number.isFinite(deadlineMs)) return 'EXPIRED';
  const remainingMinutes = (deadlineMs - nowMs) / 60000;
  if (remainingMinutes <= 0) return 'EXPIRED';
  if (remainingMinutes <= 30) return 'CRITICAL';
  if (remainingMinutes <= 90) return 'APPROACHING_DEADLINE';
  return 'SAFE';
}

const URGENCY_SCORES: Record<UrgencyLevel, number> = {
  LOW: 35,
  MEDIUM: 60,
  HIGH: 82,
  CRITICAL: 100,
};

function clampScore(value: number): number {
  return Math.round(Math.max(0, Math.min(100, value)) * 10) / 10;
}

/**
 * Evaluates a single (donation, recipientRequest) pair using AAKSHAYAA's
 * hard eligibility gates followed by the weighted formula:
 *
 * Matching Score =
 *   (0.25 × Distance Score) +
 *   (0.25 × Quantity Score) +
 *   (0.20 × Urgency Score) +
 *   (0.15 × Food Compatibility Score) +
 *   (0.15 × Time Suitability Score)
 */
export function evaluateMatch(
  donation: DonationRecord,
  request: RecipientRequestRecord,
  nowMs = Date.now()
): MatchResult {
  const distanceKm = calculateHaversineKm(donation.coordinates, request.coordinates);
  const remainingDeadlineMinutes = (new Date(donation.safeConsumptionDeadline).getTime() - nowMs) / 60000;
  const safetyStatus = computeSafetyStatus(donation.safeConsumptionDeadline, nowMs);
  const openNeededQty = Math.max(0, request.requiredQuantity - request.fulfilledQuantity);

  const baseResult: MatchResult = {
    donationId: donation.id,
    requestId: request.id,
    donorName: donation.donorName,
    recipientName: request.recipientName,
    foodName: donation.foodName,
    category: donation.category,
    availableQuantity: donation.remainingQuantity,
    requestedQuantity: openNeededQty,
    unit: donation.unit,
    distanceKm,
    preparationTime: donation.preparationTime,
    safeConsumptionDeadline: donation.safeConsumptionDeadline,
    safetyStatus,
    urgency: request.urgency,
    totalScore: 0,
    breakdown: {
      distanceScore: 0,
      quantityScore: 0,
      urgencyScore: 0,
      foodCompatibilityScore: 0,
      timeSuitabilityScore: 0,
    },
    explanation: [],
    eligible: false,
  };

  // Hard eligibility rule 1: Expired, unsafe, or cancelled donations are never recommended.
  if (donation.status === 'CANCELLED' || donation.status === 'COMPLETED' || donation.status === 'EXPIRED') {
    return { ...baseResult, disqualificationReason: `Donation status is ${donation.status}.` };
  }
  if (safetyStatus === 'EXPIRED' || remainingDeadlineMinutes <= 0) {
    return { ...baseResult, disqualificationReason: 'Donation has passed its safe consumption deadline.' };
  }

  // Hard eligibility rule 2: Fully allocated donations cannot appear.
  if (donation.remainingQuantity <= 0 || donation.status === 'FULLY_ALLOCATED') {
    return { ...baseResult, disqualificationReason: 'Donation inventory is fully allocated.' };
  }

  // Hard eligibility rule 3: Request must still need quantity.
  if (request.status === 'CANCELLED' || request.status === 'FULFILLED' || openNeededQty <= 0) {
    return { ...baseResult, disqualificationReason: 'Recipient request is already fulfilled or closed.' };
  }

  // Hard eligibility rule 4: Respect strict dietary / food category restrictions.
  if (request.strictVegetarian && donation.category === 'Non-vegetarian') {
    return {
      ...baseResult,
      disqualificationReason: 'Recipient enforces strict vegetarian dietary requirements.',
    };
  }

  // Hard eligibility rule 5: Unit compatibility check.
  if (donation.unit !== request.unit) {
    return {
      ...baseResult,
      disqualificationReason: `Unit mismatch (${donation.unit} available vs ${request.unit} requested).`,
    };
  }

  // Hard eligibility rule 6: Sufficient remaining time for collection and delivery.
  // Conservative transit estimate when real coordinates are available: 20 min pickup/dropoff + 3 min/km.
  const estimatedTransitMinutes = distanceKm !== null ? 20 + distanceKm * 3 : 35;
  if (remainingDeadlineMinutes < estimatedTransitMinutes) {
    return {
      ...baseResult,
      disqualificationReason: `Insufficient time remaining (${Math.max(0, Math.round(remainingDeadlineMinutes))} min left vs ~${Math.round(estimatedTransitMinutes)} min needed for pickup & delivery).`,
    };
  }

  // --- Component 1: Distance Score (0.25) ---
  let distanceScore: number;
  const explanation: string[] = [];
  if (distanceKm === null) {
    distanceScore = 50;
    explanation.push('Coordinates unavailable for one party; neutral distance score applied without inventing distance.');
  } else if (distanceKm <= 2) {
    distanceScore = 100;
    explanation.push(`Very close pickup corridor (${distanceKm} km).`);
  } else if (distanceKm <= 5) {
    distanceScore = 88 - (distanceKm - 2) * 4;
    explanation.push(`Nearby delivery route (${distanceKm} km).`);
  } else if (distanceKm <= 15) {
    distanceScore = 76 - (distanceKm - 5) * 4.5;
    explanation.push(`Moderate transit distance (${distanceKm} km).`);
  } else {
    distanceScore = Math.max(10, 31 - (distanceKm - 15) * 1.4);
    explanation.push(`Longer transit route (${distanceKm} km).`);
  }

  // --- Component 2: Quantity Score (0.25) ---
  const ratio = donation.remainingQuantity / openNeededQty;
  let quantityScore: number;
  if (ratio >= 1 && ratio <= 1.5) {
    quantityScore = 100;
    explanation.push(`Strong quantity fit: ${donation.remainingQuantity} ${donation.unit} available covers all ${openNeededQty} needed.`);
  } else if (ratio > 1.5) {
    quantityScore = Math.max(65, 100 - (ratio - 1.5) * 12);
    explanation.push(`Surplus available: ${donation.remainingQuantity} ${donation.unit} available for ${openNeededQty} needed (remainder stays open).`);
  } else {
    quantityScore = clampScore(ratio * 95);
    explanation.push(`Partial fulfillment: covers ${Math.round(ratio * 100)}% of the ${openNeededQty} ${donation.unit} requested.`);
  }

  // --- Component 3: Urgency Score (0.20) ---
  const urgencyScore = URGENCY_SCORES[request.urgency];
  explanation.push(`Recipient urgency is ${request.urgency.toLowerCase()}.`);

  // --- Component 4: Food Compatibility Score (0.15) ---
  let foodCompatibilityScore: number;
  if (request.preferredCategories.includes(donation.category)) {
    foodCompatibilityScore = 100;
    explanation.push(`${donation.category} directly matches recipient preferences.`);
  } else if (donation.category === 'Vegetarian' || donation.category === 'Fruits' || donation.category === 'Vegetables') {
    foodCompatibilityScore = 65;
    explanation.push(`${donation.category} is broadly suitable as an alternate category.`);
  } else {
    foodCompatibilityScore = 35;
    explanation.push(`${donation.category} is outside preferred categories.`);
  }

  // --- Component 5: Time Suitability Score (0.15) ---
  const requiredByMs = new Date(request.requiredBy).getTime();
  const deadlineMs = new Date(donation.safeConsumptionDeadline).getTime();
  let timeSuitabilityScore: number;
  const slackMinutes = remainingDeadlineMinutes - estimatedTransitMinutes;
  if (slackMinutes >= 120) {
    timeSuitabilityScore = 100;
  } else if (slackMinutes >= 60) {
    timeSuitabilityScore = 82;
  } else if (slackMinutes >= 25) {
    timeSuitabilityScore = 60;
  } else {
    timeSuitabilityScore = 40;
  }
  if (Number.isFinite(requiredByMs) && requiredByMs >= nowMs && deadlineMs >= requiredByMs - 30 * 60000) {
    timeSuitabilityScore = Math.min(100, timeSuitabilityScore + 8);
    explanation.push(`Delivery window aligns well (~${Math.round(remainingDeadlineMinutes)} min before safety deadline).`);
  } else {
    explanation.push(`Requires prompt dispatch (~${Math.round(remainingDeadlineMinutes)} min remaining before safety deadline).`);
  }

  const breakdown: MatchScoreBreakdown = {
    distanceScore: clampScore(distanceScore),
    quantityScore: clampScore(quantityScore),
    urgencyScore: clampScore(urgencyScore),
    foodCompatibilityScore: clampScore(foodCompatibilityScore),
    timeSuitabilityScore: clampScore(timeSuitabilityScore),
  };

  const totalScore = clampScore(
    0.25 * breakdown.distanceScore +
      0.25 * breakdown.quantityScore +
      0.2 * breakdown.urgencyScore +
      0.15 * breakdown.foodCompatibilityScore +
      0.15 * breakdown.timeSuitabilityScore
  );

  return {
    ...baseResult,
    breakdown,
    totalScore,
    explanation,
    eligible: true,
  };
}

export function estimateMeals(quantity: number, unit: string): number {
  switch (unit) {
    case 'meals':
      return Math.round(quantity);
    case 'trays':
      return Math.round(quantity * 12);
    case 'packs':
      return Math.round(quantity * 2);
    case 'crates':
      return Math.round(quantity * 15);
    case 'kg':
      return Math.round(quantity * 2.5);
    default:
      return Math.round(quantity);
  }
}

export function rankMatchesForDonation(
  donation: DonationRecord,
  requests: RecipientRequestRecord[]
): MatchResult[] {
  return requests
    .map((req) => evaluateMatch(donation, req))
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.totalScore - a.totalScore;
    });
}

export function rankMatchesForRequest(
  request: RecipientRequestRecord,
  donations: DonationRecord[]
): MatchResult[] {
  return donations
    .map((don) => evaluateMatch(don, request))
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      return b.totalScore - a.totalScore;
    });
}
