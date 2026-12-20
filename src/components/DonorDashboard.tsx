import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  ClipboardList,
  Handshake,
  PackagePlus,
  Pencil,
  Plus,
  Scale,
  Search,
  Trash2,
  Truck,
  Upload,
} from 'lucide-react';
import { api } from '../services/api';
import {
  categoryFallbackImage,
  FOOD_CATEGORIES,
  formatDateTime,
  formatTimeRemaining,
  LOCATION_PRESETS,
  QUANTITY_UNITS,
  STORAGE_CONDITIONS,
  type Allocation,
  type AppNotification,
  type Delivery,
  type Donation,
  type FoodCategory,
  type ImpactStats,
  type MatchResult,
  type QuantityUnit,
  type StorageCondition,
  type UserProfile,
} from '../types';
import { DashboardShell, type NavItem } from './DashboardShell';
import { ImpactDashboard } from './ImpactDashboard';
import {
  AllocationStatusLabel,
  Button,
  ConfirmDialog,
  DeliveryStatusLabel,
  DonationStatusLabel,
  EmptyState,
  Modal,
  SafeImage,
  SafetyStatusLabel,
  StatCard,
} from './ui/Primitives';

interface DonorDashboardProps {
  user: UserProfile;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

function toLocalDatetimeInput(hoursOffset = 0): string {
  const dt = new Date(Date.now() + hoursOffset * 3600000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

function isoToLocalInput(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return toLocalDatetimeInput(0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'donations', label: 'My Donations', Icon: ClipboardList },
  { id: 'allocations', label: 'Allocation Requests', Icon: Handshake },
  { id: 'deliveries', label: 'Delivery Tracking', Icon: Truck },
  { id: 'impact', label: 'Community Impact', Icon: BarChart3 },
];

export function DonorDashboard({ user, onLogout, onNotify }: DonorDashboardProps) {
  const [activeTab, setActiveTab] = useState('donations');
  const [donations, setDonations] = useState<Donation[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [impact, setImpact] = useState<ImpactStats | null>(null);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [categoryFilter, setCategoryFilter] = useState('ALL');

  // Create / Edit modal state
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Donation | null>(null);
  const [foodName, setFoodName] = useState('');
  const [category, setCategory] = useState<FoodCategory>('Vegetarian');
  const [description, setDescription] = useState('');
  const [quantity, setQuantity] = useState('100');
  const [unit, setUnit] = useState<QuantityUnit>('meals');
  const [preparationTime, setPreparationTime] = useState(toLocalDatetimeInput(-1));
  const [safeConsumptionDeadline, setSafeConsumptionDeadline] = useState(toLocalDatetimeInput(5));
  const [storageCondition, setStorageCondition] = useState<StorageCondition>('Hot holding (>= 60°C)');
  const [pickupAddress, setPickupAddress] = useState(user.address);
  const [lat, setLat] = useState(user.coordinates ? String(user.coordinates.lat) : String(LOCATION_PRESETS[0].lat));
  const [lng, setLng] = useState(user.coordinates ? String(user.coordinates.lng) : String(LOCATION_PRESETS[0].lng));
  const [handlingNotes, setHandlingNotes] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [saving, setSaving] = useState(false);

  // Match modal state
  const [matchModalDonation, setMatchModalDonation] = useState<Donation | null>(null);
  const [matches, setMatches] = useState<MatchResult[]>([]);
  const [loadingMatches, setLoadingMatches] = useState(false);
  const [allocQuantities, setAllocQuantities] = useState<Record<string, string>>({});
  const [allocatingId, setAllocatingId] = useState<string | null>(null);

  // Cancel confirmation
  const [cancelTarget, setCancelTarget] = useState<Donation | null>(null);
  const [cancelling, setCancelling] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [dRes, aRes, delRes, nRes, impRes] = await Promise.all([
        api.listDonations(),
        api.listAllocations(),
        api.listDeliveries(),
        api.listNotifications(),
        api.getImpact(),
      ]);
      setDonations(dRes.donations);
      setAllocations(aRes.allocations);
      setDeliveries(delRes.deliveries);
      setNotifications(nRes.notifications);
      setImpact(impRes);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load dashboard data.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateModal = () => {
    setEditing(null);
    setFoodName('');
    setCategory('Vegetarian');
    setDescription('');
    setQuantity('100');
    setUnit('meals');
    setPreparationTime(toLocalDatetimeInput(-1));
    setSafeConsumptionDeadline(toLocalDatetimeInput(5));
    setStorageCondition('Hot holding (>= 60°C)');
    setPickupAddress(user.address);
    setLat(user.coordinates ? String(user.coordinates.lat) : String(LOCATION_PRESETS[0].lat));
    setLng(user.coordinates ? String(user.coordinates.lng) : String(LOCATION_PRESETS[0].lng));
    setHandlingNotes('');
    setImageUrl('');
    setFormOpen(true);
  };

  const openEditModal = (d: Donation) => {
    setEditing(d);
    setFoodName(d.foodName);
    setCategory(d.category);
    setDescription(d.description);
    setQuantity(String(d.quantity));
    setUnit(d.unit);
    setPreparationTime(isoToLocalInput(d.preparationTime));
    setSafeConsumptionDeadline(isoToLocalInput(d.safeConsumptionDeadline));
    setStorageCondition(d.storageCondition);
    setPickupAddress(d.pickupAddress);
    setLat(d.coordinates ? String(d.coordinates.lat) : '');
    setLng(d.coordinates ? String(d.coordinates.lng) : '');
    setHandlingNotes(d.handlingNotes || '');
    setImageUrl(d.imageUrl || '');
    setFormOpen(true);
  };

  const handleImageFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      onNotify('error', 'Select a JPEG, PNG, or WebP food photo.');
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onNotify('error', 'Food image must be under 4 MB.');
      return;
    }
    setUploadingImage(true);
    try {
      const presign = await api.presignUpload(file.name, file.type);
      if (presign.mode === 's3' && presign.uploadUrl && presign.publicUrl) {
        const uploadRes = await fetch(presign.uploadUrl, {
          method: 'PUT',
          headers: { 'Content-Type': file.type },
          body: file,
        });
        if (!uploadRes.ok) throw new Error('Direct S3 upload failed.');
        setImageUrl(presign.publicUrl);
        onNotify('success', 'Photo uploaded to Amazon S3.');
      } else {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.onerror = () => reject(new Error('Failed to read image file.'));
          reader.readAsDataURL(file);
        });
        const localRes = await api.uploadLocalImage(file.type, dataUrl);
        setImageUrl(localRes.url);
        onNotify('success', 'Photo uploaded (Local Demonstration Storage).');
      }
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Image upload failed.');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveDonation = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const qtyNum = Number(quantity);
      if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
        throw new Error('Quantity must be a positive number.');
      }
      const payload = {
        foodName,
        category,
        description,
        quantity: qtyNum,
        unit,
        preparationTime: new Date(preparationTime).toISOString(),
        safeConsumptionDeadline: new Date(safeConsumptionDeadline).toISOString(),
        storageCondition,
        pickupAddress,
        lat: lat.trim() ? Number(lat) : undefined,
        lng: lng.trim() ? Number(lng) : undefined,
        handlingNotes: handlingNotes.trim() || undefined,
        imageUrl: imageUrl || categoryFallbackImage(category),
      };
      if (editing) {
        await api.updateDonation(editing.id, payload);
        onNotify('success', 'Donation updated.');
      } else {
        await api.createDonation(payload);
        onNotify('success', 'Surplus food donation published and ready for matching.');
      }
      setFormOpen(false);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not save donation.');
    } finally {
      setSaving(false);
    }
  };

  const handleCancelDonation = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      await api.cancelDonation(cancelTarget.id);
      onNotify('success', 'Donation cancelled.');
      setCancelTarget(null);
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not cancel donation.');
    } finally {
      setCancelling(false);
    }
  };

  const openMatches = async (d: Donation) => {
    setMatchModalDonation(d);
    setLoadingMatches(true);
    try {
      const res = await api.matchForDonation(d.id);
      setMatches(res.matches);
      const defaults: Record<string, string> = {};
      for (const m of res.matches) {
        defaults[m.requestId] = String(Math.min(d.remainingQuantity, m.requestedQuantity));
      }
      setAllocQuantities(defaults);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to calculate matches.');
    } finally {
      setLoadingMatches(false);
    }
  };

  const proposeAllocation = async (m: MatchResult) => {
    const qty = Number(allocQuantities[m.requestId]);
    if (!Number.isFinite(qty) || qty <= 0) {
      onNotify('error', 'Enter a valid allocation quantity.');
      return;
    }
    setAllocatingId(m.requestId);
    try {
      await api.createAllocation(m.donationId, m.requestId, qty);
      onNotify('success', `Allocation offer (${qty} ${m.unit}) sent to ${m.recipientName}.`);
      setMatchModalDonation(null);
      setActiveTab('allocations');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Allocation failed.');
    } finally {
      setAllocatingId(null);
    }
  };

  const respondAllocation = async (allocId: string, status: 'ACCEPTED' | 'REJECTED') => {
    try {
      await api.updateAllocation(allocId, status);
      onNotify(
        'success',
        status === 'ACCEPTED'
          ? 'Allocation accepted and published as a volunteer pickup assignment.'
          : 'Allocation request rejected.'
      );
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update allocation.');
    }
  };

  const filtered = donations.filter((d) => {
    if (statusFilter !== 'ALL' && d.status !== statusFilter) return false;
    if (categoryFilter !== 'ALL' && d.category !== categoryFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        d.foodName.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q) ||
        d.pickupAddress.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const totalDonations = donations.length;
  const availableCount = donations.filter((d) => (d.status === 'AVAILABLE' || d.status === 'PARTIALLY_ALLOCATED') && d.remainingQuantity > 0).length;
  const completedCount = donations.filter((d) => d.status === 'COMPLETED').length;
  const verifiedMealsDistributed = deliveries
    .filter((del) => del.status === 'CONFIRMED')
    .reduce((sum, del) => sum + del.estimatedMeals, 0);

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
        <Button size="sm" onClick={openCreateModal}>
          <Plus className="w-4 h-4" />
          Add New Donation
        </Button>
      }
    >
      {activeTab === 'donations' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Donor Dashboard</h1>
              <p className="text-sm text-slate-500 mt-1">
                Manage surplus food lots, inspect weighted NGO matches, and monitor delivery progress.
              </p>
            </div>
            <Button size="md" onClick={openCreateModal}>
              <PackagePlus className="w-4 h-4" />
              Add New Donation
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total donations" value={totalDonations} subtext="Listed by your organisation" />
            <StatCard label="Available donations" value={availableCount} subtext="Eligible for NGO matching" accent="green" />
            <StatCard label="Completed donations" value={completedCount} subtext="Fully delivered & verified" />
            <StatCard
              label="Meals distributed"
              value={verifiedMealsDistributed}
              subtext="Verified by recipient receipt"
              accent="amber"
            />
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-col md:flex-row gap-3 md:items-center justify-between">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search food name or address…"
                  className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#15803D] focus:outline-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={categoryFilter}
                  onChange={(e) => setCategoryFilter(e.target.value)}
                  className="text-xs font-medium border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-700"
                >
                  <option value="ALL">All categories</option>
                  {FOOD_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="text-xs font-medium border border-slate-300 rounded-lg px-3 py-2 bg-white text-slate-700"
                >
                  <option value="ALL">All statuses</option>
                  <option value="AVAILABLE">Available</option>
                  <option value="PARTIALLY_ALLOCATED">Partially allocated</option>
                  <option value="FULLY_ALLOCATED">Fully allocated</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="EXPIRED">Expired</option>
                  <option value="CANCELLED">Cancelled</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">Loading donations…</div>
            ) : filtered.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<PackagePlus className="w-8 h-8" />}
                  title="No matching donations found"
                  description="List your first surplus food lot with preparation timestamp, storage condition, and safe consumption deadline."
                  action={<Button onClick={openCreateModal}>Add New Donation</Button>}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Food Item</th>
                      <th className="px-5 py-3">Remaining / Total</th>
                      <th className="px-5 py-3">Safe Deadline</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filtered.map((d) => {
                      const canMatch =
                        (d.status === 'AVAILABLE' || d.status === 'PARTIALLY_ALLOCATED') &&
                        d.safetyStatus !== 'EXPIRED' &&
                        d.remainingQuantity > 0;
                      const canEdit = d.status !== 'COMPLETED' && d.status !== 'CANCELLED';
                      const canCancel = d.remainingQuantity === d.quantity && d.status === 'AVAILABLE';
                      return (
                        <tr key={d.id} className="hover:bg-[#F8FAFC]/70 align-middle">
                          <td className="px-5 py-3.5">
                            <div className="flex items-center gap-3 min-w-[210px]">
                              <SafeImage
                                src={d.imageUrl}
                                alt={d.foodName}
                                className="w-12 h-10 rounded-md object-cover border border-slate-200 shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-[#1E293B] truncate">{d.foodName}</p>
                                <p className="text-xs text-slate-500 truncate">
                                  {d.category} · {d.storageCondition}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap tabular-nums">
                            <span className="font-semibold text-[#1E293B]">{d.remainingQuantity}</span>
                            <span className="text-slate-400"> / {d.quantity} {d.unit}</span>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <div className="text-xs text-[#1E293B] tabular-nums">{formatDateTime(d.safeConsumptionDeadline)}</div>
                            <div className="mt-0.5">
                              <SafetyStatusLabel status={d.safetyStatus} />
                            </div>
                          </td>
                          <td className="px-5 py-3.5 whitespace-nowrap">
                            <DonationStatusLabel status={d.status} />
                          </td>
                          <td className="px-5 py-3.5 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {canMatch && (
                                <Button size="sm" variant="primary" onClick={() => openMatches(d)}>
                                  <Scale className="w-3.5 h-3.5" />
                                  Matches
                                </Button>
                              )}
                              {canEdit && (
                                <Button
                                  size="sm"
                                  variant="outline"
                                  aria-label="Edit donation"
                                  onClick={() => openEditModal(d)}
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </Button>
                              )}
                              {canCancel && (
                                <Button
                                  size="sm"
                                  variant="danger"
                                  aria-label="Cancel donation"
                                  onClick={() => setCancelTarget(d)}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </Button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {activeTab === 'allocations' && (
        <div className="space-y-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Allocation Requests</h1>
            <p className="text-sm text-slate-500 mt-1">
              Review recipient requests and outgoing allocation offers. Accepting atomically reserves inventory and dispatches a volunteer task.
            </p>
          </div>
          {allocations.length === 0 ? (
            <EmptyState
              icon={<Handshake className="w-8 h-8" />}
              title="No allocations yet"
              description="Open a donation and select Matches to allocate surplus food to an eligible organisation."
              action={<Button onClick={() => setActiveTab('donations')}>View Donations</Button>}
            />
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-5 py-3">Donation</th>
                    <th className="px-5 py-3">Recipient NGO</th>
                    <th className="px-5 py-3">Quantity</th>
                    <th className="px-5 py-3">Match Score</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {allocations.map((a) => (
                    <tr key={a.id} className="hover:bg-[#F8FAFC]/60">
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#1E293B]">{a.foodName}</p>
                        <p className="text-xs text-slate-500">
                          Initiated by {a.initiatedBy === 'DONOR' ? 'you' : a.recipientName}
                        </p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{a.recipientName}</td>
                      <td className="px-5 py-3.5 tabular-nums whitespace-nowrap">
                        {a.allocatedQuantity} {a.unit}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums font-mono text-[#15803D] font-medium">
                        {a.matchScore}%
                      </td>
                      <td className="px-5 py-3.5">
                        <AllocationStatusLabel status={a.status} />
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        {a.status === 'PENDING' && a.initiatedBy === 'RECIPIENT' ? (
                          <div className="inline-flex items-center gap-2">
                            <Button size="sm" onClick={() => respondAllocation(a.id, 'ACCEPTED')}>
                              Accept
                            </Button>
                            <Button size="sm" variant="danger" onClick={() => respondAllocation(a.id, 'REJECTED')}>
                              Reject
                            </Button>
                          </div>
                        ) : a.status === 'PENDING' ? (
                          <span className="text-xs text-slate-500">Awaiting NGO confirmation</span>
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
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Delivery Tracking</h1>
            <p className="text-sm text-slate-500 mt-1">
              Monitor volunteer collection, transit status, and recipient receipt verification.
            </p>
          </div>
          {deliveries.length === 0 ? (
            <EmptyState
              icon={<Truck className="w-8 h-8" />}
              title="No deliveries scheduled"
              description="Once an allocation is accepted, volunteer pickup assignments appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {deliveries.map((del) => (
                <div key={del.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-base font-semibold text-[#1E293B]">{del.foodName}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {del.quantity} {del.unit} · {del.recipientName}
                      </p>
                    </div>
                    <DeliveryStatusLabel status={del.status} />
                  </div>
                  <div className="text-xs text-slate-600 space-y-1 pt-2 border-t border-slate-100">
                    <p>
                      <strong className="text-[#1E293B]">Volunteer:</strong> {del.volunteerName || 'Pending assignment'}
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Distance:</strong>{' '}
                      {del.distanceKm !== null ? `${del.distanceKm} km` : 'Coordinates unavailable'}
                    </p>
                    <p>
                      <strong className="text-[#1E293B]">Destination:</strong> {del.recipientAddress}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'impact' && <ImpactDashboard impact={impact} loading={loading} onRefresh={loadAll} />}

      {/* Add / Edit Donation Modal */}
      <Modal
        open={formOpen}
        title={editing ? 'Edit Donation Listing' : 'Add New Surplus Donation'}
        subtitle="Provide accurate preparation, storage, and safe consumption deadline details."
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSaveDonation} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Food name</label>
            <input
              type="text"
              required
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              placeholder="e.g., Fresh Vegetarian Meals"
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Food category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value as FoodCategory)} className={inputClass}>
              {FOOD_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Storage condition</label>
            <select
              value={storageCondition}
              onChange={(e) => setStorageCondition(e.target.value as StorageCondition)}
              className={inputClass}
            >
              {STORAGE_CONDITIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Quantity</label>
            <input
              type="number"
              required
              min="1"
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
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
            <label className="block text-xs font-medium text-slate-700 mb-1">Preparation date & time</label>
            <input
              type="datetime-local"
              required
              value={preparationTime}
              onChange={(e) => setPreparationTime(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Safe consumption deadline</label>
            <input
              type="datetime-local"
              required
              value={safeConsumptionDeadline}
              onChange={(e) => setSafeConsumptionDeadline(e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Food description</label>
            <textarea
              rows={2}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contents, allergens, packaging details…"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-medium text-slate-700">Pickup address</label>
              <select
                onChange={(e) => {
                  const p = LOCATION_PRESETS[Number(e.target.value)];
                  if (p) {
                    setPickupAddress(p.address);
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
            <input
              type="text"
              required
              value={pickupAddress}
              onChange={(e) => setPickupAddress(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Latitude</label>
            <input
              type="number"
              step="any"
              value={lat}
              onChange={(e) => setLat(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Longitude</label>
            <input
              type="number"
              step="any"
              value={lng}
              onChange={(e) => setLng(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">Handling instructions (optional)</label>
            <input
              type="text"
              value={handlingNotes}
              onChange={(e) => setHandlingNotes(e.target.value)}
              placeholder="e.g., Rear kitchen entrance, bring insulated containers"
              className={inputClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Food image upload (S3 / Local demo)</label>
            <div className="flex items-center gap-4">
              <SafeImage
                src={imageUrl || categoryFallbackImage(category)}
                alt="Food preview"
                className="w-20 h-14 rounded-lg object-cover border border-slate-200 shrink-0"
              />
              <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-700 hover:bg-[#F8FAFC] cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                {uploadingImage ? 'Uploading…' : 'Upload Photo'}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImageFile} className="sr-only" />
              </label>
            </div>
          </div>

          <div className="sm:col-span-2 pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <Button variant="outline" onClick={() => setFormOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || uploadingImage}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Publish Donation'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Weighted Matching Engine Modal */}
      <Modal
        open={Boolean(matchModalDonation)}
        title={matchModalDonation ? `Matching Organisations — ${matchModalDonation.foodName}` : 'Matches'}
        subtitle={
          matchModalDonation
            ? `${matchModalDonation.remainingQuantity} ${matchModalDonation.unit} remaining · ${formatTimeRemaining(matchModalDonation.safeConsumptionDeadline)}`
            : ''
        }
        onClose={() => setMatchModalDonation(null)}
        maxWidth="max-w-3xl"
      >
        {loadingMatches ? (
          <div className="py-10 text-center text-sm text-slate-500">Running weighted matching engine…</div>
        ) : matches.length === 0 ? (
          <EmptyState
            icon={<Scale className="w-8 h-8" />}
            title="No recipient requests registered"
            description="Once an NGO submits a food requirement, ranked matches appear here."
          />
        ) : (
          <div className="space-y-4">
            {matches.map((m) => (
              <div
                key={m.requestId}
                className={`border rounded-xl p-4 space-y-3 ${
                  m.eligible ? 'border-slate-200 bg-white' : 'border-slate-200 bg-[#F8FAFC] opacity-75'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <h4 className="text-base font-semibold text-[#1E293B]">{m.recipientName}</h4>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Needs {m.requestedQuantity} {m.unit} · Urgency: {m.urgency} ·{' '}
                      {m.distanceKm !== null ? `${m.distanceKm} km away` : 'Distance unavailable'}
                    </p>
                  </div>
                  <div className="text-right">
                    {m.eligible ? (
                      <span className="text-xl font-bold font-mono text-[#15803D] tabular-nums">
                        {m.totalScore}%
                      </span>
                    ) : (
                      <span className="text-xs font-medium text-red-700">Ineligible</span>
                    )}
                  </div>
                </div>

                {m.eligible ? (
                  <>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px] pt-2 border-t border-slate-100">
                      <div>
                        <span className="text-slate-500 block">Distance (25%)</span>
                        <span className="font-mono font-semibold text-[#1E293B]">{m.breakdown.distanceScore}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Quantity (25%)</span>
                        <span className="font-mono font-semibold text-[#1E293B]">{m.breakdown.quantityScore}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Urgency (20%)</span>
                        <span className="font-mono font-semibold text-[#1E293B]">{m.breakdown.urgencyScore}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Category (15%)</span>
                        <span className="font-mono font-semibold text-[#1E293B]">{m.breakdown.foodCompatibilityScore}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Time (15%)</span>
                        <span className="font-mono font-semibold text-[#1E293B]">{m.breakdown.timeSuitabilityScore}</span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">{m.explanation.join(' ')}</p>
                    <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100">
                      <label className="text-xs text-slate-600 flex items-center gap-2">
                        Allocate qty:
                        <input
                          type="number"
                          min="1"
                          max={Math.min(m.availableQuantity, m.requestedQuantity)}
                          value={allocQuantities[m.requestId] || ''}
                          onChange={(e) =>
                            setAllocQuantities((prev) => ({ ...prev, [m.requestId]: e.target.value }))
                          }
                          className="w-24 rounded-md border border-slate-300 px-2.5 py-1.5 text-sm font-mono tabular-nums"
                        />
                        <span>{m.unit}</span>
                      </label>
                      <Button
                        size="sm"
                        disabled={allocatingId === m.requestId}
                        onClick={() => proposeAllocation(m)}
                      >
                        {allocatingId === m.requestId ? 'Sending…' : 'Send Allocation Offer'}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-red-700">{m.disqualificationReason}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel donation listing?"
        message={`"${cancelTarget?.foodName}" will be marked as cancelled and removed from recipient matching.`}
        confirmLabel="Cancel Donation"
        busy={cancelling}
        onConfirm={handleCancelDonation}
        onCancel={() => setCancelTarget(null)}
      />
    </DashboardShell>
  );
}
