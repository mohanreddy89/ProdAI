export interface GraphIssue {
  id: string;
  title: string;
  category?: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  reason: string;
}

export interface DependencyGraph {
  nodes: GraphIssue[];
  edges: GraphEdge[];
}

// Keyword groups that imply shared domain — issues in the same group are co-dependent
const DOMAIN_GROUPS: Array<{ keywords: string[]; label: string }> = [
  { keywords: ['payment', 'checkout', 'cart', 'order', 'billing', 'purchase'], label: 'Payment/Checkout' },
  { keywords: ['otp', 'login', 'auth', 'password', 'sign in', 'sign up', 'session', 'token'], label: 'Authentication' },
  { keywords: ['upload', 'file', 'image', 'photo', 'attachment', 'media'], label: 'File/Media' },
  { keywords: ['search', 'filter', 'sort', 'query', 'find'], label: 'Search/Filter' },
  { keywords: ['notification', 'alert', 'email', 'push', 'sms'], label: 'Notifications' },
  { keywords: ['profile', 'user', 'account', 'settings', 'preferences'], label: 'User/Profile' },
  { keywords: ['dashboard', 'analytics', 'report', 'metrics', 'chart'], label: 'Analytics/Dashboard' },
];

function dominant_group(title: string): string | null {
  const lower = title.toLowerCase();
  for (const group of DOMAIN_GROUPS) {
    if (group.keywords.some((kw) => lower.includes(kw))) return group.label;
  }
  return null;
}

export function buildDependencyGraph(issues: GraphIssue[]): DependencyGraph {
  const edges: GraphEdge[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < issues.length; i++) {
    const groupA = dominant_group(issues[i].title);
    if (!groupA) continue;

    for (let j = i + 1; j < issues.length; j++) {
      const groupB = dominant_group(issues[j].title);
      if (groupA !== groupB) continue;

      const key = [issues[i].id, issues[j].id].sort().join('::');
      if (seen.has(key)) continue;
      seen.add(key);

      edges.push({
        from: issues[i].id,
        to:   issues[j].id,
        reason: `Both issues affect the "${groupA}" domain — fixing one may require co-ordinated changes on the other.`,
      });
    }
  }

  return { nodes: issues, edges };
}
