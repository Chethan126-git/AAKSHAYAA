import type {
  AdminAnalytics,
  AdminStatus,
  Allocation,
  AppNotification,
  AwsStatusReport,
  Complaint,
  Delivery,
  Donation,
  ImpactStats,
  MatchResult,
  RecipientRequest,
  UserProfile,
  UserRole,
  VolunteerAvailability,
} from '../types';

/**
 * In-memory Bearer session token storage.
 * Kept strictly in JS memory rather than localStorage/sessionStorage for security.
 */
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  let res: Response;
  try {
    res = await fetch(`/api${path}`, { ...options, headers });
  } catch {
    throw new Error('Network error. Verify your connection and try again.');
  }

  let payload: unknown = null;
  try {
    payload = await res.json();
  } catch {
    // non-JSON response
  }

  if (!res.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload && typeof (payload as { error: unknown }).error === 'string'
        ? (payload as { error: string }).error
        : `Request failed (${res.status}).`;
    throw new Error(message);
  }
  return payload as T;
}

export const api = {
  getImpact: () => apiRequest<ImpactStats>('/impact'),
  getAwsStatus: () => apiRequest<AwsStatusReport>('/aws/status'),
  getAdminStatus: () => apiRequest<AdminStatus>('/auth/admin-status'),

  register: (body: Record<string, unknown>) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  login: (email: string, password: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  demoSignIn: (role: Exclude<UserRole, 'ADMIN'>) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/demo-session', {
      method: 'POST',
      body: JSON.stringify({ role }),
    }),

  setupAdmin: (email: string, password: string) =>
    apiRequest<{ token: string; user: UserProfile }>('/auth/admin-setup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  logout: () => apiRequest<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
  getProfile: () => apiRequest<{ user: UserProfile }>('/users/profile'),
  updateProfile: (body: Partial<UserProfile>) =>
    apiRequest<{ user: UserProfile }>('/users/profile', { method: 'PUT', body: JSON.stringify(body) }),

  // Uploads (S3 presign or local fallback)
  presignUpload: (fileName: string, contentType: string) =>
    apiRequest<{ mode: 's3' | 'local_demo'; uploadUrl?: string; publicUrl?: string; key: string }>('/uploads/presign', {
      method: 'POST',
      body: JSON.stringify({ fileName, contentType }),
    }),
  uploadLocalImage: (contentType: string, dataBase64: string) =>
    apiRequest<{ url: string; mode: string }>('/uploads/local', {
      method: 'POST',
      body: JSON.stringify({ contentType, dataBase64 }),
    }),

  // Donations
  listDonations: (params?: { status?: string; category?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status) qs.set('status', params.status);
    if (params?.category) qs.set('category', params.category);
    if (params?.search) qs.set('search', params.search);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<{ donations: Donation[] }>(`/donations${suffix}`);
  },
  createDonation: (body: Record<string, unknown>) =>
    apiRequest<{ donation: Donation }>('/donations', { method: 'POST', body: JSON.stringify(body) }),
  updateDonation: (id: string, body: Record<string, unknown>) =>
    apiRequest<{ donation: Donation }>(`/donations/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  cancelDonation: (id: string) =>
    apiRequest<{ donation: Donation }>(`/donations/${id}`, { method: 'DELETE' }),

  // Requests
  listRequests: () => apiRequest<{ requests: RecipientRequest[] }>('/requests'),
  createRequest: (body: Record<string, unknown>) =>
    apiRequest<{ request: RecipientRequest }>('/requests', { method: 'POST', body: JSON.stringify(body) }),
  cancelRequest: (id: string) =>
    apiRequest<{ request: RecipientRequest }>(`/requests/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status: 'CANCELLED' }),
    }),

  // Matching Engine
  matchForDonation: (donationId: string) =>
    apiRequest<{ donation: Donation; matches: MatchResult[] }>(`/matching/${donationId}`),
  matchForRequest: (requestId: string) =>
    apiRequest<{ request: RecipientRequest; matches: MatchResult[] }>(`/matching/requests/${requestId}`),

  // Allocations
  listAllocations: () => apiRequest<{ allocations: Allocation[] }>('/allocations'),
  createAllocation: (donationId: string, requestId: string, allocatedQuantity: number) =>
    apiRequest<{ allocation: Allocation }>('/allocations', {
      method: 'POST',
      body: JSON.stringify({ donationId, requestId, allocatedQuantity }),
    }),
  updateAllocation: (id: string, status: 'ACCEPTED' | 'REJECTED' | 'CANCELLED') =>
    apiRequest<{ allocation: Allocation; delivery?: Delivery }>(`/allocations/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),

  // Volunteers
  getVolunteerTasks: () =>
    apiRequest<{ available: Delivery[]; active: Delivery[]; completed: Delivery[] }>('/volunteers/tasks'),
  claimAssignment: (deliveryId: string) =>
    apiRequest<{ delivery: Delivery }>('/volunteers/assignments', {
      method: 'POST',
      body: JSON.stringify({ deliveryId }),
    }),
  updateAssignmentStatus: (id: string, status: 'PICKED_UP' | 'DELIVERED') =>
    apiRequest<{ delivery: Delivery }>(`/volunteers/assignments/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    }),
  updateAvailability: (availability: VolunteerAvailability) =>
    apiRequest<{ user: UserProfile }>('/volunteers/availability', {
      method: 'PUT',
      body: JSON.stringify({ availability }),
    }),

  // Deliveries
  listDeliveries: () => apiRequest<{ deliveries: Delivery[] }>('/deliveries'),
  confirmDelivery: (id: string) =>
    apiRequest<{ delivery: Delivery }>(`/deliveries/${id}/confirm`, { method: 'POST' }),

  // Notifications & Complaints
  listNotifications: () => apiRequest<{ notifications: AppNotification[] }>('/notifications'),
  markNotificationRead: (id: string) =>
    apiRequest<{ ok: boolean }>(`/notifications/${id}/read`, { method: 'PUT' }),
  createComplaint: (subject: string, description: string, relatedDonationId?: string) =>
    apiRequest<{ complaint: Complaint }>('/complaints', {
      method: 'POST',
      body: JSON.stringify({ subject, description, relatedDonationId }),
    }),

  // Admin
  getAdminAnalytics: () => apiRequest<AdminAnalytics>('/admin/analytics'),
  listUsers: () => apiRequest<{ users: UserProfile[] }>('/admin/users'),
  verifyUser: (id: string, verified: boolean) =>
    apiRequest<{ user: UserProfile }>(`/admin/users/${id}/verify`, {
      method: 'PUT',
      body: JSON.stringify({ verified }),
    }),
  suspendUser: (id: string, suspended: boolean) =>
    apiRequest<{ user: UserProfile }>(`/admin/users/${id}/suspend`, {
      method: 'PUT',
      body: JSON.stringify({ suspended }),
    }),
  listComplaints: () => apiRequest<{ complaints: Complaint[] }>('/admin/complaints'),
  resolveComplaint: (id: string, status: 'IN_REVIEW' | 'RESOLVED', resolutionNote: string) =>
    apiRequest<{ complaint: Complaint }>(`/admin/complaints/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, resolutionNote }),
    }),
  runSafetyScan: () =>
    apiRequest<{
      scan: {
        scannedAt: string;
        checkedCount: number;
        newlyExpiredCount: number;
        approachingDeadlineCount: number;
        criticalCount: number;
      };
    }>('/admin/safety-scan', { method: 'POST' }),
  resetDemoData: () => apiRequest<{ ok: boolean }>('/admin/reset-demo', { method: 'POST' }),
};
