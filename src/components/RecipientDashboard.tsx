import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  ClipboardPlus,
  Compass,
  Handshake,
  Plus,
  Scale,
  Truck,
} from 'lucide-react';
import { api } from '../services/api';
import {
  FOOD_CATEGORIES,
  formatDateTime,
  formatTimeRemaining,
  LOCATION_PRESETS,
  QUANTITY_UNITS,
  type Allocation,
  type AppNotification,
  type Delivery,
  type Donation,
  type FoodCategory,
  type ImpactStats,
  type MatchResult,
  type QuantityUnit,
  type RecipientRequest,
  type UrgencyLevel,
  type UserProfile,
} from '../types';
import { DashboardShell, type NavItem } from './DashboardShell';
import { ImpactDashboard } from './ImpactDashboard';
import {
  AllocationStatusLabel,
  Button,
  DeliveryStatusLabel,
  EmptyState,
  Modal,
  SafeImage,
  SafetyStatusLabel,
  StatCard,
} from './ui/Primitives';

interface RecipientDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

function toLocalDatetimeInput(hoursOffset = 4): string {
  const dt = new Date(Date.now() + hoursOffset * 3600000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'discover', label: 'Discover Food', Icon: Compass },
  { id: 'requests', label: 'My Requirements', Icon: ClipboardPlus },
  { id: 'allocations', label: 'Offers & Allocations', Icon: Handshake },
  { id: 'deliveries', label: 'Deliveries & Receipt', Icon: Truck },
  { id: 'impact', label: 'Community Impact', Icon: BarChart3 },
];

export function RecipientDashboard({ user, onLogout, onNotify }: RecipientDashboardProps) {
  const [activeTab, setActiveTab] = useState('discover');
  const [donations, setDonations] = useState<Donation[]>([]);
  const [requests, setRequests] = useState<RecipientRequest[]>([]);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [selectedRequestId, setSelectedRequestId] = useState<string>('');
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [loading, setLoading] = useState(true);

  // New requirement modal
  const [reqModalOpen, setReqModalOpen] = useState(false);
  const [requiredQuantity, setRequiredQuantity] = useState('80');
  const [unit, setUnit] = useState<QuantityUnit>('meals');
  const [preferredCategories, setPreferredCategories] = useState<FoodCategory[]>(
    user.preferredCategories?.length ? user.preferredCategories : ['Vegetarian']
  );
  const [strictVegetarian, setStrictVegetarian] = useState(user.strictVegetarian ?? true);
  const [urgency, setUrgency] = useState<UrgencyLevel>('HIGH');
  const [requiredBy, setRequiredBy] = useState(toLocalDatetimeInput(4));
  const [address, setAddress] = useState(user.address);
  const [lat, setLat] = useState(user.coordinates ? String(user.coordinates.lat) : String(LOCATION_PRESETS[1].lat));
  const [lng, setLng] = useState(user.coordinates ? String(user.coordinates.lng) : String(LOCATION_PRESETS[1].lng));
  const [notes, setNotes] = useState('');
  const [savingReq, setSavingReq] = useState(false);
  const [actionBusyId, setActionBusyId] = useState<string | null>(null);

  const selectedRequestRef = useRef<string>('');

  const loadAll = useCallback(async (overrideRequestId?: string) => {
    setLoading(true);
    try {
      const [dRes, rRes, aRes, delRes, nRes, impRes] = await Promise.all([
        api.listDonations(),
        api.listRequests(),
        api.listAllocations(),
        api.listDeliveries(),
        api.listNotifications(),
        api.getImpact(),
      ]);
      setDonations(dRes.donations);
      setRequests(rRes.requests);
      setAllocations(aRes.allocations);
      setDeliveries(delRes.deliveries);
      setNotifications(nRes.notifications);
      setImpact(impRes);

      const openReq = rRes.requests.find((r) => r.status === 'OPEN' || r.status === 'PARTIALLY_FULFILLED');
      const currentId = overrideRequestId ?? selectedRequestRef.current;
      const targetId = currentId && rRes.requests.some((r) => r.id === currentId) ? currentId : openReq?.id || '';
      selectedRequestRef.current = targetId;
      setSelectedRequestId(targetId);
      if (targetId) {
        const mRes = await api.matchForRequest(targetId);
        setMatches(mRes.matches);
      } else {
        setMatches([]);
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load recipient dashboard.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSelectRequest = async (id: string) => {
    selectedRequestRef.current = id;
    setSelectedRequestId(id);
    try {
      const mRes = await api.matchForRequest(id);
      setMatches(mRes.matches);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load matches.');
    }
  };

  const toggleCategory = (cat: FoodCategory) => {
    setPreferredCategories((prev) =>
      prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]
    );
  };

  const handleCreateRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preferredCategories.length === 0) {
      onNotify('error', 'Select at least one preferred food category.');
      return;
    }
    setSavingReq(true);
    try {
      const created = await api.createRequest({
        requiredQuantity: Number(requiredQuantity),
        unit,
        preferredCategories,
        strictVegetarian,
        urgency,
        requiredBy: new Date(requiredBy).toISOString(),
        address,
        lat: lat.trim() ? Number(lat) : undefined,
        lng: lng.trim() ? Number(lng) : undefined,
        notes: notes.trim() || undefined,
      });
      setReqModalOpen(false);
      selectedRequestRef.current = created.request.id;
      setSelectedRequestId(created.request.id);
      onNotify('success', 'Food requirement submitted. Matching donations updated.');
      await loadAll(created.request.id);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to submit requirement.');
    } finally {
      setSavingReq(false);
    }
  };

  const handleRequestDonation = async (m: MatchResult) => {
    const qty = Math.min(m.availableQuantity, m.requestedQuantity);
    setActionBusyId(m.donationId);
    try {
      await api.createAllocation(m.donationId, m.requestId, qty);
      onNotify('success', `Requested ${qty} ${m.unit} from ${m.donorName}. Awaiting donor confirmation.`);
      setActiveTab('allocations');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to send request.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleRespondAllocation = async (allocId: string, status: 'ACCEPTED' | 'REJECTED') => {
    setActionBusyId(allocId);
    try {
      await api.updateAllocation(allocId, status);
      onNotify(
        'success',
        status === 'ACCEPTED'
          ? 'Allocation accepted! Volunteer pickup assignment is now live.'
          : 'Allocation offer rejected.'
      );
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to update offer.');
    } finally {
      setActionBusyId(null);
    }
  };

  const handleConfirmReceipt = async (deliveryId: string) => {
    setActionBusyId(deliveryId);
    try {
      await api.confirmDelivery(deliveryId);
      onNotify('success', 'Food receipt verified! Donor statistics and community impact updated.');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to confirm receipt.');
    } finally {
      setActionBusyId(null);
    }
  };

  const eligibleMatches = matches.filter((m) => m.eligible);
  const acceptedAllocs = allocations.filter((a) => a.status === 'ACCEPTED' || a.status === 'COMPLETED').length;
  const completedDeliveries = deliveries.filter((d) => d.status === 'CONFIRMED').length;

  const donationById = new Map(donations.map((d) => [d.id, d]));

  const inputClass =
    'w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-[#1E293B] focus:border-[#15803D] focus:outline-none focus:ring-2 focus:ring-[#15803D]/15';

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
        <Button size="sm" onClick={() => setReqModalOpen(true)}>
          <Plus className="w-4 h-4" />
          Submit Requirement
        </Button>
      }
    >
      {activeTab === 'discover' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Recipient / NGO Dashboard</h1>
              <p className="text-sm text-slate-500 mt-1">
                Browse eligible surplus donations scored against your organisation’s requirements and location.
              </p>
            </div>
            <Button onClick={() => setReqModalOpen(true)}>
              <ClipboardPlus className="w-4 h-4" />
              Submit Food Requirement
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total requests" value={requests.length} subtext="Submitted by your NGO" />
            <StatCard
              label="Available matching donations"
              value={eligibleMatches.length}
              subtext="Passed safety & dietary rules"
              accent="green"
            />
            <StatCard label="Accepted donations" value={acceptedAllocs} subtext="Allocated or completed" />
            <StatCard label="Completed deliveries" value={completedDeliveries} subtext="Receipt verified" accent="amber" />
          </div>

          {requests.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-xl px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span className="text-xs font-medium text-slate-600">Scoring donations against requirement:</span>
              <select
                value={selectedRequestId}
                onChange={(e) => handleSelectRequest(e.target.value)}
                className="text-sm border border-slate-300 rounded-lg px-3 py-1.5 bg-white text-[#1E293B]"
              >
                {requests.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.requiredQuantity - r.fulfilledQuantity}/{r.requiredQuantity} {r.unit} · {r.urgency} · {r.status}
                  </option>
                ))}
              </select>
            </div>
          )}

          {loading ? (
            <div className="p-10 text-center text-sm text-slate-500">Finding suitable donations…</div>
          ) : !selectedRequestId ? (
            <EmptyState
              icon={<Scale className="w-8 h-8" />}
              title="Submit your food requirement to run matching"
              description="Specify how many meals you need, preferred food categories, urgency, and delivery time so the matching engine can rank eligible surplus lots."
              action={<Button onClick={() => setReqModalOpen(true)}>Submit Food Requirement</Button>}
            />
          ) : eligibleMatches.length === 0 ? (
            <EmptyState
              icon={<Compass className="w-8 h-8" />}
              title="No eligible donations match right now"
              description="Check back soon or submit a broader food requirement with compatible units and categories."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {eligibleMatches.map((m) => {
                const don = donationById.get(m.donationId);
                return (
                  <div
                    key={`${m.donationId}-${m.requestId}`}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col"
                  >
                    <div className="h-40 bg-[#F8FAFC] border-b border-slate-100">
                      <SafeImage
                        src={don?.imageUrl}
                        alt={m.foodName}
                        className="w-full h-full object-cover"
                        fallbackTitle={m.foodName}
                      />
                    </div>
                    <div className="p-5 flex-1 flex flex-col gap-3">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h3 className="text-base font-semibold text-[#1E293B]">{m.foodName}</h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {m.donorName} · {m.category}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-lg font-bold font-mono text-[#15803D] tabular-nums">{m.totalScore}%</p>
                          <p className="text-[11px] text-slate-500">Match score</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs text-slate-600 pt-2 border-t border-slate-100">
                        <span>
                          Quantity: <strong className="text-[#1E293B] tabular-nums">{m.availableQuantity} {m.unit}</strong>
                        </span>
                        <span>
                          Distance:{' '}
                          <strong className="text-[#1E293B] tabular-nums">
                            {m.distanceKm !== null ? `${m.distanceKm} km` : 'Unavailable'}
                          </strong>
                        </span>
                        <span>Prepared: {formatDateTime(m.preparationTime)}</span>
                        <span>Deadline: {formatTimeRemaining(m.safeConsumptionDeadline)}</span>
                      </div>

                      <div className="pt-1">
                        <SafetyStatusLabel status={m.safetyStatus} />
                      </div>

                      <p className="text-xs text-slate-600 leading-relaxed">{m.explanation.join(' ')}</p>

                      <div className="mt-auto pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                        <span className="text-xs text-slate-500">
                          Will request {Math.min(m.availableQuantity, m.requestedQuantity)} {m.unit}
                        </span>
                        <Button
                          size="sm"
                          disabled={actionBusyId === m.donationId}
                          onClick={() => handleRequestDonation(m)}
                        >
                          {actionBusyId === m.donationId ? 'Sending…' : 'Request Donation'}
                        </Button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'requests' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">My Food Requirements</h1>
              <p className="text-sm text-slate-500 mt-1">Track submitted requests and fulfillment progress.</p>
            </div>
            <Button onClick={() => setReqModalOpen(true)}>New Requirement</Button>
          </div>

          {requests.length === 0 ? (
            <EmptyState
              icon={<ClipboardPlus className="w-8 h-8" />}
              title="No requirements posted yet"
              description="Create a food requirement to activate intelligent matching."
              action={<Button onClick={() => setReqModalOpen(true)}>Submit Requirement</Button>}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Requirement</th>
                    <th className="px-5 py-3">Fulfilled / Needed</th>
                    <th className="px-5 py-3">Urgency</th>
                    <th className="px-5 py-3">Required By</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1E293B]">{r.preferredCategories.join(', ')}</p>
                        <p className="text-xs text-slate-500">
                          {r.strictVegetarian ? 'Strict vegetarian · ' : ''}
                          {r.address}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 tabular-nums whitespace-nowrap">
                        {r.fulfilledQuantity} / {r.requiredQuantity} {r.unit}
                      </td>
                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">{r.urgency}</td>
                      <td className="px-5 py-3.5 text-xs text-slate-600 whitespace-nowrap">{formatDateTime(r.requiredBy)}</td>
                      <td className="px-5 py-3.5 text-xs font-medium text-[#15803D]">{r.status.replace('_', ' ')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'allocations' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Offers & Allocations</h1>
            <p className="text-sm text-slate-500 mt-1">
              Accept suitable donor offers to release a pickup task to volunteers, or reject unsuitable offers.
            </p>
          </div>
          {allocations.length === 0 ? (
            <EmptyState
              icon={<Handshake className="w-8 h-8" />}
              title="No allocation offers yet"
              description="Offers sent by donors or requested by you will appear here."
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Food Lot</th>
                    <th className="px-5 py-3">Donor</th>
                    <th className="px-5 py-3">Quantity</th>
                    <th className="px-5 py-3">Score</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allocations.map((a) => (
                    <tr key={a.id}>
                      <td className="px-5 py-3.5 font-semibold text-[#1E293B]">{a.foodName}</td>
                      <td className="px-5 py-3.5 text-slate-700">{a.donorName}</td>
                      <td className="px-5 py-3.5 tabular-nums whitespace-nowrap">
                        {a.allocatedQuantity} {a.unit}
                      </td>
                      <td className="px-5 py-3.5 font-mono text-[#15803D] font-medium tabular-nums">{a.matchScore}%</td>
                      <td className="px-5 py-3.5">
                        <AllocationStatusLabel status={a.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {a.status === 'PENDING' && a.initiatedBy === 'DONOR' ? (
                          <div className="inline-flex items-center gap-2">
                            <Button
                              size="sm"
                              disabled={actionBusyId === a.id}
                              onClick={() => handleRespondAllocation(a.id, 'ACCEPTED')}
                            >
                              Accept Offer
                            </Button>
                            <Button
                              size="sm"
                              variant="danger"
                              disabled={actionBusyId === a.id}
                              onClick={() => handleRespondAllocation(a.id, 'REJECTED')}
                            >
                              Reject
                            </Button>
                          </div>
                        ) : a.status === 'PENDING' ? (
                          <span className="text-xs text-slate-500">Awaiting donor approval</span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {activeTab === 'deliveries' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Deliveries & Receipt Confirmation</h1>
            <p className="text-sm text-slate-500 mt-1">
              Track volunteer hand-offs and formally confirm received food to record verified impact.
            </p>
          </div>
          {deliveries.length === 0 ? (
            <EmptyState
              icon={<Truck className="w-8 h-8" />}
              title="No active deliveries"
              description="Accepted allocations automatically create tracked deliveries here."
            />
          ) : (
            <div className="space-y-4">
              {deliveries.map((del) => {
                const canConfirm = del.status === 'DELIVERED' || del.status === 'PICKED_UP';
                return (
                  <div key={del.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="text-base font-semibold text-[#1E293B]">{del.foodName}</h3>
                        <DeliveryStatusLabel status={del.status} />
                      </div>
                      <p className="text-xs text-slate-600">
                        {del.quantity} {del.unit} ({del.estimatedMeals} est. meals) · From {del.donorName} · Volunteer:{' '}
                        {del.volunteerName || 'Waiting for volunteer claim'}
                      </p>
                      <p className="text-xs text-slate-500">{del.instructions}</p>
                    </div>
                    <div className="shrink-0">
                      {canConfirm ? (
                        <Button
                          size="sm"
                          disabled={actionBusyId === del.id}
                          onClick={() => handleConfirmReceipt(del.id)}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {actionBusyId === del.id ? 'Confirming…' : 'Confirm Received Food'}
                        </Button>
                      ) : del.status === 'CONFIRMED' ? (
                        <span className="text-xs font-medium text-[#15803D]">
                          Verified {del.recipientConfirmedAt ? formatDateTime(del.recipientConfirmedAt) : ''}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-500">In coordination</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {activeTab === 'impact' && <ImpactDashboard impact={impact} loading={loading} onRefresh={loadAll} />}

      {/* Submit Food Requirement Modal */}
      <Modal
        open={reqModalOpen}
        title="Submit Food Requirement"
        subtitle="The matching engine evaluates available donations against these requirements."
        onClose={() => setReqModalOpen(false)}
      >
        <form onSubmit={handleCreateRequest} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Required quantity</label>
            <input
              type="number"
              min="1"
              required
              value={requiredQuantity}
              onChange={(e) => setRequiredQuantity(e.target.value)}
              className={`${inputClass} tabular-nums`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Unit</label>
            <select value={unit} onChange={(e) => setUnit(e.target.value as QuantityUnit)} className={inputClass}>
              {QUANTITY_UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Urgency level</label>
            <select value={urgency} onChange={(e) => setUrgency(e.target.value as UrgencyLevel)} className={inputClass}>
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Required delivery time</label>
            <input
              type="datetime-local"
              required
              value={requiredBy}
              onChange={(e) => setRequiredBy(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <span className="block text-xs font-medium text-slate-700 mb-1.5">Preferred food categories</span>
            <div className="flex flex-wrap gap-2">
              {FOOD_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => toggleCategory(cat)}
                  className={`px-3 py-1.5 text-xs rounded-md border cursor-pointer transition-colors ${
                    preferredCategories.includes(cat)
                      ? 'bg-[#F0FDF4] border-[#15803D] text-[#15803D] font-medium'
                      : 'bg-white border-slate-200 text-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2 flex items-center gap-2">
            <input
              id="reqStrictVeg"
              type="checkbox"
              checked={strictVegetarian}
              onChange={(e) => setStrictVegetarian(e.target.checked)}
              className="w-4 h-4 accent-[#15803D]"
            />
            <label htmlFor="reqStrictVeg" className="text-sm text-slate-700">
              Strict vegetarian only (disqualifies non-vegetarian donations)
            </label>
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">Delivery location</label>
              <select
                onChange={(e) => {
                  const p = LOCATION_PRESETS[Number(e.target.value)];
                  if (p) {
                    setAddress(p.address);
                    setLat(String(p.lat));
                    setLng(String(p.lng));
                  }
                }}
                defaultValue=""
                className="text-xs border border-slate-200 rounded px-2 py-0.5 text-slate-600 bg-white"
              >
                <option value="" disabled>
                  Use location preset
                </option>
                {LOCATION_PRESETS.map((p, idx) => (
                  <option key={p.label} value={idx}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <input type="text" required value={address} onChange={(e) => setAddress(e.target.value)} className={inputClass} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
            <input type="number" step="any" value={lat} onChange={(e) => setLat(e.target.value)} className={`${inputClass} font-mono`} />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
            <input type="number" step="any" value={lng} onChange={(e) => setLng(e.target.value)} className={`${inputClass} font-mono`} />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Notes (optional)</label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} className={inputClass} />
          </div>
          <div className="sm:col-span-2 pt-3 border-t border-slate-200 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setReqModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={savingReq}>
              {savingReq ? 'Submitting…' : 'Submit Requirement'}
            </Button>
          </div>
        </form>
      </Modal>
    </DashboardShell>
  );
}
