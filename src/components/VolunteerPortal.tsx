import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  MapPin,
  Package,
  Truck,
  User,
} from 'lucide-react';
import { api } from '../services/api';
import {
  formatDateTime,
  formatTimeRemaining,
  GENERATED_IMAGES,
  type AppNotification,
  type Delivery,
  type UserProfile,
  type VolunteerAvailability,
} from '../types';
import { DashboardShell, type NavItem } from './DashboardShell';
import {
  Button,
  DeliveryStatusLabel,
  EmptyState,
  SafeImage,
  StatCard,
} from './ui/Primitives';

interface VolunteerPortalProps {
  user: UserProfile;
  onUserUpdate: (user: UserProfile) => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'available', label: 'Available Pickups', Icon: Package },
  { id: 'active', label: 'Active Assignments', Icon: Truck },
  { id: 'completed', label: 'Completed Tasks', Icon: ClipboardCheck },
  { id: 'profile', label: 'Volunteer Profile', Icon: User },
];

export function VolunteerPortal({ user, onUserUpdate, onLogout, onNotify }: VolunteerPortalProps) {
  const [activeTab, setActiveTab] = useState('available');
  const [available, setAvailable] = useState<Delivery[]>([]);
  const [active, setActive] = useState<Delivery[]>([]);
  const [completed, setCompleted] = useState<Delivery[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [updatingAvail, setUpdatingAvail] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [tasksRes, nRes] = await Promise.all([api.getVolunteerTasks(), api.listNotifications()]);
      setAvailable(tasksRes.available);
      setActive(tasksRes.active);
      setCompleted(tasksRes.completed);
      setNotifications(nRes.notifications);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load volunteer tasks.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleAvailability = async (next: VolunteerAvailability) => {
    setUpdatingAvail(true);
    try {
      const res = await api.updateAvailability(next);
      onUserUpdate(res.user);
      onNotify('success', `Availability updated to ${next.toLowerCase()}.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update availability.');
    } finally {
      setUpdatingAvail(false);
    }
  };

  const handleClaim = async (deliveryId: string) => {
    setBusyId(deliveryId);
    try {
      await api.claimAssignment(deliveryId);
      onNotify('success', 'Assignment claimed atomically! View details under Active Assignments.');
      setActiveTab('active');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not claim assignment.');
      await loadAll();
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusUpdate = async (deliveryId: string, nextStatus: 'PICKED_UP' | 'DELIVERED') => {
    setBusyId(deliveryId);
    try {
      await api.updateAssignmentStatus(deliveryId, nextStatus);
      onNotify(
        'success',
        nextStatus === 'PICKED_UP'
          ? 'Status updated to Picked Up.'
          : 'Delivery confirmed! Awaiting recipient receipt confirmation.'
      );
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not update status.');
    } finally {
      setBusyId(null);
    }
  };

  const currentAvail = user.availability || 'AVAILABLE';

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
        <div className="hidden sm:flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {(['AVAILABLE', 'BUSY', 'OFFLINE'] as const).map((status) => (
            <button
              key={status}
              type="button"
              disabled={updatingAvail}
              onClick={() => handleAvailability(status)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                currentAvail === status
                  ? 'bg-white text-[#15803D] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {status === 'AVAILABLE' ? 'Available' : status === 'BUSY' ? 'Busy' : 'Offline'}
            </button>
          ))}
        </div>
      }
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Open pickup assignments" value={available.length} subtext="Ready for single-volunteer claim" accent="amber" />
          <StatCard label="My active deliveries" value={active.length} subtext="In progress" accent="green" />
          <StatCard label="Completed tasks" value={completed.length} subtext="Delivered & verified" />
        </div>

        {activeTab === 'available' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Available Pickup Assignments</h1>
              <p className="text-sm text-slate-500 mt-1">
                Atomic backend reservation ensures only one volunteer can claim each assignment.
              </p>
            </div>

            {loading ? (
              <div className="p-10 text-center text-sm text-slate-500">Checking open pickups…</div>
            ) : available.length === 0 ? (
              <EmptyState
                icon={<Truck className="w-8 h-8" />}
                title="No unassigned pickups right now"
                description="When a donor and NGO finalize an allocation, pickup assignments appear here immediately."
              />
            ) : (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {available.map((del) => (
                  <div key={del.id} className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#1E293B]">{del.foodName}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {del.quantity} {del.unit} ({del.estimatedMeals} est. meals) · {del.category}
                        </p>
                      </div>
                      <span className="text-xs font-mono font-medium text-[#B45309] whitespace-nowrap">
                        {formatTimeRemaining(del.safeConsumptionDeadline)}
                      </span>
                    </div>

                    <div className="space-y-2 text-xs text-slate-600 pt-3 border-t border-slate-100">
                      <p className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#15803D] mt-0.5 shrink-0" />
                        <span>
                          <strong className="text-[#1E293B]">Pickup:</strong> {del.donorName} — {del.pickupAddress}
                        </span>
                      </p>
                      <p className="flex items-start gap-2">
                        <MapPin className="w-3.5 h-3.5 text-[#B45309] mt-0.5 shrink-0" />
                        <span>
                          <strong className="text-[#1E293B]">Drop-off:</strong> {del.recipientName} — {del.recipientAddress}
                        </span>
                      </p>
                      <p>
                        <strong className="text-[#1E293B]">Distance:</strong>{' '}
                        {del.distanceKm !== null ? `${del.distanceKm} km` : 'Coordinates unavailable'}
                      </p>
                      <p className="text-slate-500">{del.instructions}</p>
                    </div>

                    <div className="pt-2 flex justify-end">
                      <Button disabled={busyId === del.id} onClick={() => handleClaim(del.id)}>
                        {busyId === del.id ? 'Claiming…' : 'Accept Assignment'}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'active' && (
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Active Assignments</h1>
              <p className="text-sm text-slate-500 mt-1">
                Workflow: Available → Accepted → Picked Up → Delivered
              </p>
            </div>
            {active.length === 0 ? (
              <EmptyState
                icon={<Package className="w-8 h-8" />}
                title="No active assignments"
                description="Claim an open pickup from Available Pickups to begin coordination."
                action={<Button onClick={() => setActiveTab('available')}>View Available Pickups</Button>}
              />
            ) : (
              <div className="space-y-4">
                {active.map((del) => (
                  <div key={del.id} className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-base font-semibold text-[#1E293B]">{del.foodName}</h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {del.quantity} {del.unit} · {del.donorName} → {del.recipientName}
                        </p>
                      </div>
                      <DeliveryStatusLabel status={del.status} />
                    </div>

                    {/* Linear Progress Stepper */}
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                      {(['AVAILABLE', 'ACCEPTED', 'PICKED_UP', 'DELIVERED'] as const).map((step, i) => {
                        const order = ['AVAILABLE', 'ACCEPTED', 'PICKED_UP', 'DELIVERED', 'CONFIRMED'];
                        const reached = order.indexOf(del.status) >= i;
                        return (
                          <div key={step} className="flex flex-col gap-1.5">
                            <div className={`h-1.5 rounded-full ${reached ? 'bg-[#15803D]' : 'bg-slate-200'}`} />
                            <span className={reached ? 'font-semibold text-[#15803D]' : 'text-slate-400'}>
                              {step === 'AVAILABLE'
                                ? 'Available'
                                : step === 'ACCEPTED'
                                  ? 'Accepted'
                                  : step === 'PICKED_UP'
                                    ? 'Picked up'
                                    : 'Delivered'}
                            </span>
                          </div>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-3 border-t border-slate-100">
                      <div>
                        <p className="font-semibold text-[#1E293B]">Pickup Location</p>
                        <p className="mt-0.5">{del.pickupAddress}</p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#1E293B]">Recipient Location</p>
                        <p className="mt-0.5">{del.recipientAddress}</p>
                      </div>
                      <div className="sm:col-span-2">
                        <p className="font-semibold text-[#1E293B]">Delivery Instructions</p>
                        <p className="mt-0.5">{del.instructions}</p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-slate-100">
                      {del.status === 'ACCEPTED' && (
                        <Button
                          disabled={busyId === del.id}
                          onClick={() => handleStatusUpdate(del.id, 'PICKED_UP')}
                        >
                          {busyId === del.id ? 'Updating…' : 'Mark Picked Up'}
                        </Button>
                      )}
                      {del.status === 'PICKED_UP' && (
                        <Button
                          disabled={busyId === del.id}
                          onClick={() => handleStatusUpdate(del.id, 'DELIVERED')}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          {busyId === del.id ? 'Confirming…' : 'Confirm Delivery'}
                        </Button>
                      )}
                      {del.status === 'DELIVERED' && (
                        <span className="text-xs text-[#15803D] font-medium">
                          Delivered — awaiting recipient confirmation
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'completed' && (
          <div className="space-y-4">
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Completed Tasks</h1>
            {completed.length === 0 ? (
              <EmptyState
                icon={<ClipboardCheck className="w-8 h-8" />}
                title="No completed deliveries yet"
                description="Your finished pickups and verified receipts appear here."
              />
            ) : (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-5 py-3">Food Item</th>
                      <th className="px-5 py-3">Route</th>
                      <th className="px-5 py-3">Quantity</th>
                      <th className="px-5 py-3">Delivered</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {completed.map((del) => (
                      <tr key={del.id}>
                        <td className="px-5 py-3.5 font-semibold text-[#1E293B]">{del.foodName}</td>
                        <td className="px-5 py-3.5 text-xs text-slate-600">
                          {del.donorName} → {del.recipientName}
                        </td>
                        <td className="px-5 py-3.5 tabular-nums whitespace-nowrap">
                          {del.quantity} {del.unit}
                        </td>
                        <td className="px-5 py-3.5 text-xs text-slate-500 whitespace-nowrap">
                          {del.deliveredAt ? formatDateTime(del.deliveredAt) : '—'}
                        </td>
                        <td className="px-5 py-3.5">
                          <DeliveryStatusLabel status={del.status} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 rounded-2xl overflow-hidden border border-slate-200 bg-white">
              <SafeImage
                src={GENERATED_IMAGES.volunteer}
                alt="Volunteer loading sealed food delivery boxes"
                className="w-full h-full min-h-[240px] object-cover"
              />
            </div>
            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
              <div>
                <h2 className="text-xl font-bold text-[#1E293B]">{user.fullName}</h2>
                <p className="text-sm text-slate-500">{user.email}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-100 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Phone</span>
                  <span className="font-medium text-[#1E293B]">{user.phone}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Location</span>
                  <span className="font-medium text-[#1E293B]">{user.address}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Availability Window</span>
                  <span className="font-medium text-[#1E293B]">{user.availabilityWindow || 'Flexible'}</span>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Current Status</span>
                  <span className="font-semibold text-[#15803D]">{currentAvail}</span>
                </div>
              </div>
              <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2">
                {(['AVAILABLE', 'BUSY', 'OFFLINE'] as const).map((st) => (
                  <Button
                    key={st}
                    size="sm"
                    variant={currentAvail === st ? 'primary' : 'outline'}
                    disabled={updatingAvail}
                    onClick={() => handleAvailability(st)}
                  >
                    Set {st === 'AVAILABLE' ? 'Available' : st === 'BUSY' ? 'Busy' : 'Offline'}
                  </Button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </DashboardShell>
  );
}
