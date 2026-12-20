import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Cloud, Server } from 'lucide-react';
import { api } from '../services/api';
import type { AwsStatusReport } from '../types';
import { Button } from './ui/Primitives';

interface AwsArchitectureViewProps {
  standalone?: boolean;
  onBack?: () => void;
}

const API_GROUPS = [
  { group: 'Authentication', routes: ['POST /api/auth/register', 'POST /api/auth/login', 'GET /api/users/profile'] },
  { group: 'Donations', routes: ['POST /api/donations', 'GET /api/donations', 'GET /api/donations/:id', 'PUT /api/donations/:id', 'DELETE /api/donations/:id'] },
  { group: 'Matching & Requests', routes: ['GET /api/matching/:donationId', 'GET /api/matching/requests/:requestId', 'POST /api/requests', 'GET /api/requests', 'PUT /api/requests/:id'] },
  { group: 'Allocations', routes: ['POST /api/allocations', 'GET /api/allocations', 'PUT /api/allocations/:id'] },
  { group: 'Volunteers & Deliveries', routes: ['GET /api/volunteers/tasks', 'POST /api/volunteers/assignments', 'PUT /api/volunteers/assignments/:id', 'GET /api/deliveries', 'PUT /api/deliveries/:id/status', 'POST /api/deliveries/:id/confirm'] },
  { group: 'Admin & Safety', routes: ['GET /api/admin/analytics', 'GET /api/admin/users', 'PUT /api/admin/users/:id/verify', 'POST /api/admin/safety-scan', 'GET /api/impact'] },
];

const DYNAMO_TABLES = [
  { table: 'aakshayaa-users', pk: 'pk (userId)', gsi: 'EmailIndex, RoleIndex', purpose: 'Donors, NGOs, volunteers, admin' },
  { table: 'aakshayaa-donations', pk: 'pk (donationId)', gsi: 'StatusDeadlineIndex, DonorIndex', purpose: 'Food inventory & safety deadlines' },
  { table: 'aakshayaa-requests', pk: 'pk (requestId)', gsi: 'RecipientIndex', purpose: 'NGO requirements & urgency' },
  { table: 'aakshayaa-allocations', pk: 'pk (allocationId)', gsi: 'DonationIndex, RecipientIndex', purpose: 'Atomic inventory reservations' },
  { table: 'aakshayaa-deliveries', pk: 'pk (deliveryId)', gsi: 'StatusIndex, VolunteerIndex', purpose: 'Conditional volunteer claiming' },
  { table: 'aakshayaa-notifications', pk: 'pk + createdAt (SK)', gsi: '—', purpose: 'SNS & EventBridge alert history' },
];

export function AwsArchitectureView({ standalone, onBack }: AwsArchitectureViewProps) {
  const [status, setStatus] = useState<AwsStatusReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .getAwsStatus()
      .then(setStatus)
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to check AWS status.'));
  }, []);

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
          <Button variant="outline" size="sm" onClick={onBack}>
            Done
          </Button>
        </header>
      )}

      <div className={`${standalone ? 'max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8' : ''} space-y-6`}>
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1E293B]">AWS Architecture & Runtime Status</h1>
          <p className="text-sm text-slate-500 mt-1">
            Transparent report showing which AWS SDK v3 integrations are live versus operating in Local Demonstration Mode. No service is marked connected unless environment credentials are active.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <Cloud className="w-5 h-5 text-[#15803D]" />
              <h2 className="text-base font-semibold text-[#1E293B]">AWS Service Integrations</h2>
            </div>
            <span className="text-xs font-medium text-slate-600">
              Current runtime:{' '}
              <strong className={status?.overallMode === 'live_aws' ? 'text-[#15803D]' : 'text-[#B45309]'}>
                {status?.overallMode === 'live_aws'
                  ? 'Live AWS'
                  : status?.overallMode === 'hybrid'
                    ? 'Hybrid (Partial AWS)'
                    : 'Local Demonstration Mode'}
              </strong>
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#F8FAFC] text-xs font-semibold text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Service</th>
                  <th className="px-6 py-3">Responsibility</th>
                  <th className="px-6 py-3">Connection Mode</th>
                  <th className="px-6 py-3">Missing Config / Resource</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {status?.services.map((s) => (
                  <tr key={s.service} className="hover:bg-[#F8FAFC]/60">
                    <td className="px-6 py-3.5 font-medium text-[#1E293B] whitespace-nowrap">{s.service}</td>
                    <td className="px-6 py-3.5 text-slate-600 max-w-md">{s.role}</td>
                    <td className="px-6 py-3.5 whitespace-nowrap">
                      {s.mode === 'configured' ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#15803D]">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Connected
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#B45309]">
                          <Server className="w-3.5 h-3.5" /> Local Demo Mode
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs font-mono text-slate-500">
                      {s.mode === 'configured' ? s.resource || 'Configured' : s.missingEnv.join(', ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1E293B] mb-1">DynamoDB Schema (aws/template.yaml)</h2>
            <p className="text-xs text-slate-500 mb-4">On-demand billing with partition keys, GSIs, and conditional writes.</p>
            <div className="divide-y divide-slate-100">
              {DYNAMO_TABLES.map((t) => (
                <div key={t.table} className="py-2.5 flex flex-col gap-0.5">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm font-mono font-medium text-[#1E293B]">{t.table}</span>
                    <span className="text-xs text-slate-500">{t.pk}</span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {t.purpose} · GSI: {t.gsi}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-base font-semibold text-[#1E293B] mb-1">REST API Contract</h2>
            <p className="text-xs text-slate-500 mb-4">Served locally by Express and defined for API Gateway + Lambda.</p>
            <div className="space-y-4">
              {API_GROUPS.map((g) => (
                <div key={g.group}>
                  <p className="text-xs font-semibold text-[#15803D] mb-1">{g.group}</p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-mono text-slate-600">
                    {g.routes.map((r) => (
                      <span key={r}>{r}</span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
