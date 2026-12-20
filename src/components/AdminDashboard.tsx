import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Cloud,
  LayoutDashboard,
  MessageSquareWarning,
  RotateCcw,
  ShieldAlert,
  Users,
} from 'lucide-react';
import { api } from '../services/api';
import {
  formatDateTime,
  type AdminAnalytics,
  type Allocation,
  type AppNotification,
  type Complaint,
  type Delivery,
  type Donation,
  type ImpactStats,
  type UserProfile,
} from '../types';
import { AwsArchitectureView } from './AwsArchitectureView';
import { DashboardShell, type NavItem } from './DashboardShell';
import { ImpactDashboard } from './ImpactDashboard';
import {
  AllocationStatusLabel,
  Button,
  ConfirmDialog,
  DeliveryStatusLabel,
  DonationStatusLabel,
  SafetyStatusLabel,
  StatCard,
} from './ui/Primitives';

interface AdminDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Control Centre', Icon: LayoutDashboard },
  { id: 'users', label: 'Users & Verification', Icon: Users },
  { id: 'donations', label: 'Donations & Safety', Icon: ShieldAlert },
  { id: 'operations', label: 'Allocations & Deliveries', Icon: ClipboardList },
  { id: 'complaints', label: 'Complaints', Icon: MessageSquareWarning },
  { id: 'impact', label: 'Impact Analytics', Icon: BarChart3 },
  { id: 'aws', label: 'AWS Status', Icon: Cloud },
];

export function AdminDashboard({ user, onLogout, onNotify }: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState('overview');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [donations, setDonations] = useState<Donation[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [aRes, uRes, dRes, alRes, delRes, cRes, nRes, impRes] = await Promise.all([
        api.getAdminAnalytics(),
        api.listUsers(),
        api.listDonations(),
        api.listAllocations(),
        api.listDeliveries(),
        api.listComplaints(),
        api.listNotifications(),
        api.getImpact(),
      ]);
      setAnalytics(aRes);
      setUsers(uRes.users);
      setDonations(dRes.donations);
      setAllocations(alRes.allocations);
      setDeliveries(delRes.deliveries);
      setComplaints(cRes.complaints);
      setNotifications(nRes.notifications);
      setImpact(impRes);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load admin data.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSafetyScan = async () => {
    setScanning(true);
    try {
      const res = await api.runSafetyScan();
      onNotify(
        'success',
        `Safety scan checked ${res.scan.checkedCount} donations (${res.scan.newlyExpiredCount} expired, ${res.scan.approachingDeadlineCount} approaching deadline).`
      );
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Safety scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleVerify = async (u: UserProfile, verified: boolean) => {
    try {
      await api.verifyUser(u.id, verified);
      onNotify('success', `${u.organizationName || u.fullName} ${verified ? 'verified' : 'marked pending'}.`);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update verification.');
    }
  };

  const handleSuspend = async (u: UserProfile, suspended: boolean) => {
    try {
      await api.suspendUser(u.id, suspended);
      onNotify('success', `${u.organizationName || u.fullName} ${suspended ? 'suspended' : 'reactivated'}.`);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update account status.');
    }
  };

  const handleResolveComplaint = async (id: string) => {
    try {
      await api.resolveComplaint(id, 'RESOLVED', 'Reviewed and resolved by platform administrator.');
      onNotify('success', 'Complaint marked resolved.');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not resolve complaint.');
    }
  };

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await api.resetDemoData();
      setResetOpen(false);
      onNotify('success', 'Demonstration records restored (admin credentials preserved).');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setResetting(false);
    }
  };

  const t = analytics?.totals;

  return (
    <DashboardShell
      user={user}
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
      notifications={notifications}
      onRefreshNotifications={() => api.listNotifications().then((r) => setNotifications(r.notifications)).catch(() => {})}
      onLogout={onLogout}
      onNotify={onNotify}
      headerAction={
        <Button size="sm" variant="outline" disabled={scanning} onClick={handleSafetyScan}>
          <ShieldAlert className="w-3.5 h-3.5" />
          {scanning ? 'Scanning…' : 'Run Safety Scan'}
        </Button>
      }
    >
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Admin Control Centre</h1>
              <p className="text-sm text-slate-500 mt-1">
                Verify organisations, monitor food safety deadlines, oversee deliveries, and inspect AWS runtime status.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setResetOpen(true)}>
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo Data
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total users" value={t?.totalUsers ?? 0} subtext={`${t?.donors ?? 0} donors · ${t?.ngos ?? 0} NGOs · ${t?.activeVolunteers ?? 0} volunteers`} />
            <StatCard label="Verified meals delivered" value={t?.verifiedMealsDelivered ?? 0} subtext={`${t?.totalMealsRegistered ?? 0} registered est.`} accent="green" />
            <StatCard label="Pending verifications" value={t?.pendingVerifications ?? 0} subtext="Organisations awaiting review" accent="amber" />
            <StatCard label="Expired donations" value={t?.expiredDonations ?? 0} subtext="Automatically locked by safety check" accent="red" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <StatCard label="Total donations" value={t?.totalDonations ?? 0} />
            <StatCard label="Successful deliveries" value={t?.successfulDeliveries ?? 0} />
            <StatCard label="Open complaints" value={t?.openComplaints ?? 0} />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-[#1E293B]">EventBridge Food Safety Monitor</h2>
              <p className="text-xs text-slate-500 mt-1">
                Last scan: {analytics?.lastSafetyScanAt ? formatDateTime(analytics.lastSafetyScanAt) : 'Not run yet'} ·
                AWS Runtime:{' '}
                <strong className="text-[#B45309]">
                  {analytics?.aws.overallMode === 'live_aws' ? 'Live AWS' : 'Local Demonstration Mode'}
                </strong>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setActiveTab('aws')}>
                AWS Architecture
              </Button>
              <Button size="sm" disabled={scanning} onClick={handleSafetyScan}>
                {scanning ? 'Scanning…' : 'Trigger Safety Check'}
              </Button>
            </div>
          </div>
        </div>
      )}

      {activeTab === 'users' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Users & Organisation Verification</h1>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">User / Organisation</th>
                  <th className="px-5 py-3">Role</th>
                  <th className="px-5 py-3">Verification</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#1E293B]">{u.organizationName || u.fullName}</p>
                      <p className="text-xs text-slate-500">{u.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium text-slate-700">{u.role}</td>
                    <td className="px-5 py-3.5 text-xs font-medium">
                      {u.verified ? (
                        <span className="text-[#15803D] inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Verified
                        </span>
                      ) : (
                        <span className="text-[#B45309]">Pending</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-medium">
                      {u.suspended ? <span className="text-red-700">Suspended</span> : <span className="text-slate-600">Active</span>}
                    </td>
                    <td className="px-5 py-3.5 text-right whitespace-nowrap">
                      {u.role !== 'ADMIN' ? (
                        <div className="inline-flex items-center gap-2">
                          <Button
                            size="sm"
                            variant={u.verified ? 'outline' : 'primary'}
                            onClick={() => handleVerify(u, !u.verified)}
                          >
                            {u.verified ? 'Revoke Verify' : 'Verify'}
                          </Button>
                          <Button
                            size="sm"
                            variant={u.suspended ? 'outline' : 'danger'}
                            onClick={() => handleSuspend(u, !u.suspended)}
                          >
                            {u.suspended ? 'Reactivate' : 'Suspend'}
                          </Button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-400">Protected</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'donations' && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Donations & Food Safety Monitor</h1>
            <Button size="sm" disabled={scanning} onClick={handleSafetyScan}>
              {scanning ? 'Scanning…' : 'Run Deadline Safety Scan'}
            </Button>
          </div>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Food Lot</th>
                  <th className="px-5 py-3">Donor</th>
                  <th className="px-5 py-3">Remaining / Total</th>
                  <th className="px-5 py-3">Safety Status</th>
                  <th className="px-5 py-3">Workflow Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {donations.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#1E293B]">{d.foodName}</p>
                      <p className="text-xs text-slate-500">
                        {d.category} · Deadline: {formatDateTime(d.safeConsumptionDeadline)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">{d.donorName}</td>
                    <td className="px-5 py-3.5 tabular-nums whitespace-nowrap">
                      {d.remainingQuantity} / {d.quantity} {d.unit}
                    </td>
                    <td className="px-5 py-3.5">
                      <SafetyStatusLabel status={d.safetyStatus} />
                    </td>
                    <td className="px-5 py-3.5">
                      <DonationStatusLabel status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'operations' && (
        <div className="space-y-6">
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Allocations & Deliveries</h1>
          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-[#1E293B]">Allocations</div>
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Food</th>
                  <th className="px-5 py-3">Donor → NGO</th>
                  <th className="px-5 py-3">Qty</th>
                  <th className="px-5 py-3">Match</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {allocations.map((a) => (
                  <tr key={a.id}>
                    <td className="px-5 py-3 font-medium text-[#1E293B]">{a.foodName}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {a.donorName} → {a.recipientName}
                    </td>
                    <td className="px-5 py-3 tabular-nums">
                      {a.allocatedQuantity} {a.unit}
                    </td>
                    <td className="px-5 py-3 font-mono text-[#15803D]">{a.matchScore}%</td>
                    <td className="px-5 py-3">
                      <AllocationStatusLabel status={a.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <div className="px-5 py-3.5 border-b border-slate-200 font-semibold text-sm text-[#1E293B]">Deliveries</div>
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3">Food</th>
                  <th className="px-5 py-3">Volunteer</th>
                  <th className="px-5 py-3">Route</th>
                  <th className="px-5 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {deliveries.map((d) => (
                  <tr key={d.id}>
                    <td className="px-5 py-3 font-medium text-[#1E293B]">{d.foodName}</td>
                    <td className="px-5 py-3 text-slate-700">{d.volunteerName || 'Unassigned'}</td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {d.donorName} → {d.recipientName}
                    </td>
                    <td className="px-5 py-3">
                      <DeliveryStatusLabel status={d.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === 'complaints' && (
        <div className="space-y-4">
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Complaints & Safety Reports</h1>
          <div className="space-y-3">
            {complaints.map((c) => (
              <div key={c.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-[#1E293B]">{c.subject}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Reported by {c.reporterName} ({c.reporterRole}) · {formatDateTime(c.createdAt)}
                  </p>
                  <p className="text-sm text-slate-600 mt-2">{c.description}</p>
                </div>
                <div className="shrink-0">
                  {c.status === 'RESOLVED' ? (
                    <span className="text-xs font-semibold text-[#15803D]">Resolved</span>
                  ) : (
                    <Button size="sm" onClick={() => handleResolveComplaint(c.id)}>
                      Mark Resolved
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'impact' && <ImpactDashboard impact={impact} loading={loading} onRefresh={loadAll} />}

      {activeTab === 'aws' && <AwsArchitectureView />}

      <ConfirmDialog
        open={resetOpen}
        title="Reset demonstration data?"
        message="This restores the initial sample donors, NGOs, donations, and requests. Your administrator credentials remain intact."
        confirmLabel="Reset Data"
        busy={resetting}
        onConfirm={handleResetDemo}
        onCancel={() => setResetOpen(false)}
      />
    </DashboardShell>
  );
}
