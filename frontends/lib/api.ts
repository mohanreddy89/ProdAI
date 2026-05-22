const BACKEND = process.env.NEXT_PUBLIC_BACKEND_URL || 'http://localhost:3001';

function getToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('cpm_token');
}

function authHeaders(): HeadersInit {
  const token = getToken();
  return {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// ── Silent token refresh ──────────────────────────────────────────────────────
let _refreshing: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (_refreshing) return _refreshing;
  _refreshing = (async () => {
    try {
      const refreshToken = localStorage.getItem('cpm_refresh_token');
      if (!refreshToken) return false;
      const res = await fetch(`${BACKEND}/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken }),
      });
      if (!res.ok) return false;
      const data = await res.json();
      if (!data.token) return false;
      localStorage.setItem('cpm_token', data.token);
      if (data.refreshToken) localStorage.setItem('cpm_refresh_token', data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      _refreshing = null;
    }
  })();
  return _refreshing;
}

function clearSession() {
  localStorage.removeItem('cpm_token');
  localStorage.removeItem('cpm_refresh_token');
  localStorage.removeItem('cpm_user');
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BACKEND}${path}`, {
      ...options,
      headers: { ...authHeaders(), ...(options.headers || {}) },
    });
  } catch {
    throw new Error('Cannot reach the server. Make sure the backend is running on port 3001.');
  }

  // On 401, silently refresh the access token and retry once
  if (res.status === 401 && typeof window !== 'undefined') {
    const refreshed = await tryRefresh();
    if (refreshed) {
      try {
        res = await fetch(`${BACKEND}${path}`, {
          ...options,
          headers: { ...authHeaders(), ...(options.headers || {}) },
        });
      } catch {
        throw new Error('Cannot reach the server. Make sure the backend is running on port 3001.');
      }
    }

    if (res.status === 401) {
      clearSession();
      const currentPath = window.location.pathname;
      if (currentPath !== '/login' && currentPath !== '/signup') {
        window.location.href = '/login?reason=session_expired';
      }
    }
  }

  const contentType = res.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    throw new Error(`Server error (${res.status}). Backend may be down or restarting — please try again.`);
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed: ${res.status}`);
  }
  return data as T;
}

// ── Auth ────────────────────────────────────────────────────────────
export const authApi = {
  login: (email: string, password: string) =>
    request<{ token: string; refreshToken: string; user: { id: string; email: string } }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  signup: (email: string, password: string) =>
    request<{ token: string; refreshToken: string; user: { id: string; email: string } }>('/auth/signup', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  forgotPassword: (email: string) =>
    request<{ message: string }>('/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (token: string, password: string) =>
    request<{ message: string }>('/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ token, password }),
    }),
};

// ── Analyses ────────────────────────────────────────────────────────
export const analysesApi = {
  list: () => request<{ analyses: any[] }>('/api/analyses'),
  save: (payload: {
    name: string;
    feedback: any;
    tickets?: any;
    analysisType: string;
    result: any;
    recommendations: any;
    roadmap: any;
  }) => request<{ analysis: any }>('/api/analyses', { method: 'POST', body: JSON.stringify(payload) }),
  get: (id: string) => request<{ analysis: any }>(`/api/analyses/${id}`),
  delete: (id: string) => request<{ message: string }>(`/api/analyses/${id}`, { method: 'DELETE' }),
};

// ── Share Links ─────────────────────────────────────────────────────
export const shareApi = {
  create: (analysisId: string) =>
    request<{ shareLink: any }>('/api/share', { method: 'POST', body: JSON.stringify({ analysisId }) }),
  list: () => request<{ shareLinks: any[] }>('/api/share'),
  delete: (id: string) => request<{ message: string }>(`/api/share/${id}`, { method: 'DELETE' }),
};

// ── User Profile ────────────────────────────────────────────────────
export const userApi = {
  getProfile: () =>
    request<{ user: { id: string; email: string; createdAt: string } }>('/auth/me'),
  changePassword: (currentPassword: string, newPassword: string) =>
    request<{ message: string }>('/auth/me/password', {
      method: 'PUT',
      body: JSON.stringify({ currentPassword, newPassword }),
    }),
  deleteAccount: () =>
    request<{ message: string }>('/auth/me', { method: 'DELETE' }),
};

// ── Jira OAuth + Issue Creation ─────────────────────────────────────
export const jiraApi = {
  /** Returns Atlassian auth URL; frontend should redirect to it */
  getAuthUrl: () =>
    request<{ authUrl: string }>('/api/jira/oauth/start', { method: 'POST' }),

  status: () =>
    request<{ connected: boolean; baseUrl?: string; preferredProjectKey?: string }>('/api/jira/status'),

  disconnect: () =>
    request<{ message: string }>('/api/jira/disconnect', { method: 'DELETE' }),

  projects: () =>
    request<{ projects: Array<{ id: string; key: string; name: string }> }>('/api/jira/projects'),

  saveSettings: (preferredProjectKey: string) =>
    request<{ message: string; preferredProjectKey: string }>('/api/jira/settings', {
      method: 'PUT',
      body: JSON.stringify({ preferredProjectKey }),
    }),

  create: (payload: {
    title: string;
    description?: string;
    priority?: string;
    acceptanceCriteria?: string[];
    projectKey?: string;
    ticketType?: string;
  }) =>
    request<{ issueKey: string; issueUrl: string; id: string }>('/api/jira/create', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

// ── Payments (Razorpay) ──────────────────────────────────────────────
export const paymentsApi = {
  createSubscription: () =>
    request<{ subscriptionId: string; keyId: string }>('/api/payments/subscription', { method: 'POST' }),
  verifyPayment: (data: { razorpay_payment_id: string; razorpay_subscription_id: string; razorpay_signature: string }) =>
    request<{ success: boolean }>('/api/payments/verify', { method: 'POST', body: JSON.stringify(data) }),
  cancelSubscription: () =>
    request<{ message: string }>('/api/payments/cancel', { method: 'POST' }),
  createOrder: () =>
    request<{ orderId: string; keyId: string }>('/api/payments/order', { method: 'POST' }),
  verifyOrder: (data: { razorpay_payment_id: string; razorpay_order_id: string; razorpay_signature: string }) =>
    request<{ success: boolean }>('/api/payments/verify-order', { method: 'POST', body: JSON.stringify(data) }),
};

// ── AI Proxy (calls go through backend, not directly to Cerebras) ───
export const aiApi = {
  chat: (messages: Array<{ role: string; content: string }>, temperature = 0.0) =>
    request<{ content: string }>('/api/ai/chat', {
      method: 'POST',
      body: JSON.stringify({ messages, temperature }),
    }),
};

// ── Workflow ─────────────────────────────────────────────────────────
export interface WorkflowSession {
  sessionId: string;
  mode: 'strategic' | 'quick';
  currentStage: string;
  status: 'active' | 'completed' | 'failed';
  createdAt?: string;
}

export interface StageResult {
  stageId: string;
  stageName: string;
  output: Record<string, unknown>;
  aiSummary: string;
}

export interface WorkflowContextEntry {
  id: string;
  sessionId: string;
  stageName: string;
  inputData: Record<string, unknown> | null;
  outputData: Record<string, unknown> | null;
  aiSummary: string | null;
  createdAt: string;
}

export interface FullSession {
  session: WorkflowSession;
  stages: WorkflowContextEntry[];
}

export const workflowApi = {
  start: (mode: 'strategic' | 'quick') =>
    request<WorkflowSession>('/api/workflow/start', {
      method: 'POST',
      body: JSON.stringify({ mode }),
    }),

  executeStage: (sessionId: string, stageName: string, input: Record<string, unknown>) =>
    request<StageResult>(`/api/workflow/${sessionId}/stage/${stageName}`, {
      method: 'POST',
      body: JSON.stringify({ input }),
    }),

  getSession: (sessionId: string) =>
    request<FullSession>(`/api/workflow/${sessionId}`),

  getStage: (sessionId: string, stageName: string) =>
    request<WorkflowContextEntry>(`/api/workflow/${sessionId}/stage/${stageName}`),
};
