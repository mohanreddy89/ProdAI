export interface JiraConfig {
  baseUrl: string;
  apiToken: string;
  userEmail: string;
  projectKey: string;
}

export interface JiraTicketData {
  title: string;
  description: string;
  priority: 'Critical' | 'High' | 'Medium' | 'Low';
  labels?: string[];
  storyPoints?: number;
  acceptanceCriteria?: string[];
}

export interface JiraTicketResponse {
  id: string;
  key: string;
  url: string;
  status: 'created' | 'error';
  message?: string;
}

const PRIORITY_MAP: Record<string, string> = {
  Critical: 'Highest',
  High:     'High',
  Medium:   'Medium',
  Low:      'Low',
};

function buildAdfDescription(data: JiraTicketData): object {
  const content: object[] = [
    { type: 'paragraph', content: [{ type: 'text', text: data.description }] },
  ];
  if (data.acceptanceCriteria?.length) {
    content.push({ type: 'paragraph', content: [{ type: 'text', text: 'Acceptance Criteria:', marks: [{ type: 'strong' }] }] });
    content.push({
      type: 'bulletList',
      content: data.acceptanceCriteria.map(c => ({
        type: 'listItem',
        content: [{ type: 'paragraph', content: [{ type: 'text', text: c }] }],
      })),
    });
  }
  return { type: 'doc', version: 1, content };
}

function mockTicket(projectKey: string, baseUrl?: string): JiraTicketResponse {
  const key = `${projectKey}-${Date.now().toString().slice(-4)}`;
  return {
    id:      key,
    key,
    url:     `${baseUrl ?? 'https://your-org.atlassian.net'}/browse/${key}`,
    status:  'created',
    message: 'Mock ticket (Jira not configured — set NEXT_PUBLIC_JIRA_BASE_URL, NEXT_PUBLIC_JIRA_API_TOKEN, NEXT_PUBLIC_JIRA_USER_EMAIL)',
  };
}

export async function createTicket(
  data: JiraTicketData,
  config?: Partial<JiraConfig>
): Promise<JiraTicketResponse> {
  const baseUrl    = config?.baseUrl    ?? process.env.NEXT_PUBLIC_JIRA_BASE_URL;
  const apiToken   = config?.apiToken   ?? process.env.NEXT_PUBLIC_JIRA_API_TOKEN;
  const userEmail  = config?.userEmail  ?? process.env.NEXT_PUBLIC_JIRA_USER_EMAIL;
  const projectKey = config?.projectKey ?? process.env.NEXT_PUBLIC_JIRA_PROJECT_KEY ?? 'PROD';

  if (!baseUrl || !apiToken || !userEmail) {
    console.warn('[Jira] Not configured — returning mock ticket');
    return mockTicket(projectKey, baseUrl);
  }

  try {
    const payload = {
      fields: {
        project:     { key: projectKey },
        summary:     data.title,
        description: buildAdfDescription(data),
        issuetype:   { name: 'Story' },
        priority:    { name: PRIORITY_MAP[data.priority] ?? 'Medium' },
        labels:      data.labels ?? [],
        ...(data.storyPoints != null && { story_points: data.storyPoints }),
      },
    };

    const res = await fetch(`${baseUrl}/rest/api/3/issue`, {
      method:  'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization:  `Basic ${btoa(`${userEmail}:${apiToken}`)}`,
      },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Jira API ${res.status}: ${errText}`);
    }

    const created = await res.json();
    return { id: created.id, key: created.key, url: `${baseUrl}/browse/${created.key}`, status: 'created' };
  } catch (err) {
    console.error('[Jira] createTicket error:', err);
    return { id: '', key: '', url: '', status: 'error', message: err instanceof Error ? err.message : 'Unknown error' };
  }
}
