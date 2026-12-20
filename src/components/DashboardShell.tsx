import React, { useState } from 'react';
import {
  Bell,
  Cloud,
  LogOut,
  Menu,
  MessageSquareWarning,
  X,
} from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime, type AppNotification, type UserProfile } from '../types';
import { Button, Modal } from './ui/Primitives';

export interface NavItem {
  id: string;
  label: string;
  Icon: React.ComponentType<{ className?: string }>;
}

interface DashboardShellProps {
  user: UserProfile;
  navItems: NavItem[];
  activeTab: string;
  onSelectTab: (id: string) => void;
  notifications: AppNotification[];
  onRefreshNotifications: () => void;
  onLogout: () => void;
  onNotify: (type: 'success' | 'error' | 'info', msg: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}

export function DashboardShell({
  user,
  navItems,
  activeTab,
  onSelectTab,
  notifications,
  onRefreshNotifications,
  onLogout,
  onNotify,
  headerAction,
  children,
}: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [complaintOpen, setComplaintOpen] = useState(false);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;
  const activeItem = navItems.find((n) => n.id === activeTab);

  const roleLabel =
    user.role === 'DONOR'
      ? 'Food Donor'
      : user.role === 'RECIPIENT'
        ? 'Recipient / NGO'
        : user.role === 'VOLUNTEER'
          ? 'Volunteer'
          : 'Administrator';

  const markRead = async (id: string) => {
    try {
      await api.markNotificationRead(id);
      onRefreshNotifications();
    } catch {
      // ignore transient mark-read failure
    }
  };

  const submitComplaint = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.createComplaint(subject, description);
      setComplaintOpen(false);
      setSubject('');
      setDescription('');
      onNotify('success', 'Issue submitted to AAKSHAYAA Admin review queue.');
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to submit issue.');
    } finally {
      setSubmitting(false);
    }
  };

  const sidebarContent = (
    <div className="h-full flex flex-col bg-white border-r border-slate-200 w-[248px]">
      <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
        <span className="text-lg font-bold tracking-tight text-[#15803D] font-display">AAKSHAYAA</span>
        <button
          type="button"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="px-5 py-4 border-b border-slate-100">
        <p className="text-sm font-semibold text-[#1E293B] truncate">{user.organizationName || user.fullName}</p>
        <p className="text-xs text-slate-500 mt-0.5 truncate">
          {roleLabel} · {user.verified ? 'Verified' : 'Pending verification'}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 flex flex-col gap-1">
        {navItems.map((item) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectTab(item.id);
                setSidebarOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors text-left cursor-pointer ${
                active
                  ? 'bg-[#F0FDF4] text-[#15803D]'
                  : 'text-slate-600 hover:bg-[#F8FAFC] hover:text-[#1E293B]'
              }`}
            >
              <item.Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="p-3 border-t border-slate-200 flex flex-col gap-1 shrink-0">
        {user.role !== 'ADMIN' && (
          <button
            type="button"
            onClick={() => setComplaintOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 text-xs font-medium text-slate-600 rounded-lg hover:bg-[#F8FAFC] hover:text-[#1E293B] cursor-pointer"
          >
            <MessageSquareWarning className="w-4 h-4 shrink-0" />
            <span>Report Issue</span>
          </button>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2 text-xs font-medium text-slate-600 rounded-lg hover:bg-red-50 hover:text-red-700 cursor-pointer"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block sticky top-0 h-screen shrink-0">{sidebarContent}</aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setSidebarOpen(false)} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline whitespace-nowrap">{roleLabel}</span>
              <span className="text-slate-300 hidden sm:inline">/</span>
              <span className="font-semibold text-[#1E293B] truncate">{activeItem?.label || 'Overview'}</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {headerAction}
            <div className="relative">
              <button
                type="button"
                onClick={() => setNotifOpen((v) => !v)}
                aria-label="Open notifications"
                className="relative p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-[#F8FAFC] hover:text-[#1E293B] cursor-pointer"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#F59E0B] text-[10px] font-bold text-[#1E293B] flex items-center justify-center tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white border border-slate-200 rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#1E293B]">Notifications</span>
                    <span className="text-[11px] text-slate-500 flex items-center gap-1">
                      <Cloud className="w-3 h-3" /> SNS / Safety log
                    </span>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-100">
                    {notifications.length === 0 ? (
                      <p className="px-4 py-6 text-xs text-slate-500 text-center">No notifications yet.</p>
                    ) : (
                      notifications.map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => markRead(n.id)}
                          className={`w-full text-left px-4 py-3 hover:bg-[#F8FAFC] transition-colors cursor-pointer ${
                            n.read ? 'opacity-70' : 'bg-[#F0FDF4]/40'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <span className="text-xs font-semibold text-[#1E293B]">{n.title}</span>
                            <span className="text-[10px] text-slate-400 whitespace-nowrap">
                              {formatDateTime(n.createdAt)}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">{n.message}</p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">{children}</main>
      </div>

      <Modal
        open={complaintOpen}
        title="Report an Issue or Safety Concern"
        subtitle="Submitted directly to the AAKSHAYAA Admin Control Centre."
        onClose={() => setComplaintOpen(false)}
        maxWidth="max-w-lg"
      >
        <form onSubmit={submitComplaint} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Subject</label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g., Delayed pickup or packaging concern"
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1.5">Description</label>
            <textarea
              rows={4}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Include relevant details, donation name, or timing."
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#15803D] focus:outline-none"
            />
          </div>
          <div className="flex items-center justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setComplaintOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? 'Submitting…' : 'Submit Report'}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
