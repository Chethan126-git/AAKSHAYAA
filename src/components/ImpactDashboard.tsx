import React from 'react';
import { ArrowLeft, Info, RefreshCw } from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateTime, type ImpactStats } from '../types';
import { Button, StatCard } from './ui/Primitives';

interface ImpactDashboardProps {
  impact: ImpactStats | null;
  loading?: boolean;
  onRefresh: () => void;
  onBack?: () => void;
  standalone?: boolean;
}

export function ImpactDashboard({ impact, loading, onRefresh, onBack, standalone }: ImpactDashboardProps) {
  return (
    <div className={standalone ? 'min-h-screen bg-[#F8FAFC]' : ''}>
      {standalone && (
        <header className="bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-[#15803D] cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <span className="text-lg font-bold tracking-tight text-[#15803D] font-display">AAKSHAYAA</span>
          <Button variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
        </header>
      )}

      <div className={`${standalone ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8' : ''} space-y-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">Community Impact Dashboard</h1>
            <p className="text-sm text-slate-500 mt-1">
              Tracking verified delivered meals separately from estimated surplus registered on the platform.
            </p>
          </div>
          {!standalone && (
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={loading}>
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          )}
        </div>

        {impact?.containsDemoData && (
          <div className="border border-amber-200 bg-[#FFFBEB] rounded-xl px-4 py-3 flex items-start gap-2.5 text-sm text-[#92400E]">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            <span>
              <strong>Demonstration dataset active:</strong> Metrics combine clearly labeled sample records with any new donations, allocations, and verified deliveries you create.
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Verified meals delivered"
            value={(impact?.verifiedMealsDelivered ?? 0).toLocaleString()}
            subtext="Formally confirmed by NGOs"
            accent="green"
          />
          <StatCard
            label="Total meals registered"
            value={(impact?.totalMealsRegistered ?? 0).toLocaleString()}
            subtext="Estimated equivalent from donations"
          />
          <StatCard
            label="Successful donations"
            value={(impact?.successfulDonations ?? 0).toLocaleString()}
            subtext={`${impact?.availableDonations ?? 0} currently active`}
          />
          <StatCard
            label="Completed deliveries"
            value={(impact?.completedDeliveries ?? 0).toLocaleString()}
            subtext={`${impact?.expiredDonations ?? 0} expired & locked`}
            accent="amber"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <StatCard label="Active donors" value={impact?.activeDonors ?? 0} subtext="Restaurants, bakeries & supermarkets" />
          <StatCard
            label="Participating organisations"
            value={impact?.participatingOrganizations ?? 0}
            subtext="NGOs, shelters & orphanages"
          />
          <StatCard
            label="Active volunteers"
            value={impact?.activeVolunteers ?? 0}
            subtext="Registered delivery coordinators"
          />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1E293B]">5-Day Redistribution Trend</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Registered meal estimates compared against recipient-verified deliveries.
            </p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={impact?.trendSeries || []}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Area
                    type="monotone"
                    dataKey="registeredMeals"
                    name="Registered meals (est.)"
                    stroke="#64748B"
                    fill="#F1F5F9"
                    strokeWidth={2}
                  />
                  <Area
                    type="monotone"
                    dataKey="verifiedMeals"
                    name="Verified delivered meals"
                    stroke="#15803D"
                    fill="#DCFCE7"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1E293B]">Breakdown by Food Category</h2>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              Quantity registered vs. verified delivered across food categories.
            </p>
            <div className="h-[260px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={impact?.categoryBreakdown || []} barGap={6}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 12, fill: '#475569' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{ borderRadius: '8px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="registeredMeals" name="Estimated registered" fill="#CBD5E1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="deliveredMeals" name="Verified delivered" fill="#15803D" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-500 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <span>
            Estimated meals in transit or awaiting recipient confirmation:{' '}
            <strong className="text-[#1E293B] tabular-nums">
              {Math.max(0, (impact?.estimatedMealsInTransitOrDelivered ?? 0) - (impact?.verifiedMealsDelivered ?? 0))}
            </strong>
          </span>
          <span>
            Last food safety scan:{' '}
            <strong className="text-[#1E293B]">
              {impact?.lastSafetyScanAt ? formatDateTime(impact.lastSafetyScanAt) : 'Not run yet'}
            </strong>
          </span>
        </div>
      </div>
    </div>
  );
}
