export type IssueType = 'backend' | 'frontend' | 'infra';
export type TaskPriority = 'P0' | 'P1' | 'P2';

export interface TaskGeneratorInput {
  issueType: IssueType;
  severity: 'critical' | 'high' | 'medium' | 'low';
  rootCause: string;
}

export interface GeneratedTask {
  id: string;
  title: string;
  description: string;
  priority: TaskPriority;
  impactStatement: string;
  dependencies: string[];
}

function severityToPriority(severity: TaskGeneratorInput['severity']): TaskPriority {
  if (severity === 'critical') return 'P0';
  if (severity === 'high')     return 'P1';
  return 'P2';
}

const BACKEND_TEMPLATES = (rootCause: string, priority: TaskPriority): GeneratedTask[] => [
  {
    id: 'BE-1',
    title: 'Diagnose and resolve root cause in service layer',
    description: `Root cause identified: "${rootCause}". Investigate the relevant service, add targeted logging, and apply the fix.`,
    priority,
    impactStatement: 'Eliminates the primary failure path affecting users.',
    dependencies: [],
  },
  {
    id: 'BE-2',
    title: 'Add database query optimisation and connection pooling check',
    description: 'Review slow queries, add missing indexes, and verify connection pool is not exhausted under load.',
    priority: priority === 'P0' ? 'P1' : 'P2',
    impactStatement: 'Reduces backend latency and prevents cascading DB timeouts.',
    dependencies: ['BE-1'],
  },
  {
    id: 'BE-3',
    title: 'Implement retry logic with exponential back-off on external API calls',
    description: 'Wrap all third-party API calls in a retry wrapper (max 3 attempts, jitter back-off).',
    priority: 'P1',
    impactStatement: 'Reduces hard failures caused by transient network issues.',
    dependencies: ['BE-1'],
  },
  {
    id: 'BE-4',
    title: 'Add structured logging and error tracking',
    description: 'Emit structured JSON logs at ERROR and WARN levels. Integrate with existing error tracker.',
    priority: 'P2',
    impactStatement: 'Improves observability and speeds up future incident resolution.',
    dependencies: ['BE-1'],
  },
];

const FRONTEND_TEMPLATES = (rootCause: string, priority: TaskPriority): GeneratedTask[] => [
  {
    id: 'FE-1',
    title: 'Fix UI regression caused by root cause',
    description: `Root cause: "${rootCause}". Reproduce in the affected component, apply fix, and add a regression test.`,
    priority,
    impactStatement: 'Restores expected behaviour for impacted users.',
    dependencies: [],
  },
  {
    id: 'FE-2',
    title: 'Add loading, error, and empty states to affected component',
    description: 'Ensure all async data paths have proper loading spinners, user-friendly error messages, and empty state copy.',
    priority: 'P1',
    impactStatement: 'Prevents blank screens and confusing UI during failures.',
    dependencies: ['FE-1'],
  },
  {
    id: 'FE-3',
    title: 'Add client-side form validation and input sanitisation',
    description: 'Validate all user inputs before submission. Sanitise to prevent XSS. Surface inline error messages.',
    priority: 'P1',
    impactStatement: 'Reduces invalid server requests and improves perceived reliability.',
    dependencies: ['FE-1'],
  },
];

const INFRA_TEMPLATES = (rootCause: string, priority: TaskPriority): GeneratedTask[] => [
  {
    id: 'INFRA-1',
    title: 'Resolve infrastructure bottleneck',
    description: `Root cause: "${rootCause}". Identify the constrained resource (queue depth, CPU, memory) and apply the fix.`,
    priority,
    impactStatement: 'Removes the infrastructure constraint causing degraded performance.',
    dependencies: [],
  },
  {
    id: 'INFRA-2',
    title: 'Add job queue with dead-letter queue for async processing',
    description: 'Move long-running operations off the request path. Add a DLQ and alerting on queue depth.',
    priority: 'P1',
    impactStatement: 'Decouples heavy processing from user-facing requests, improving response times.',
    dependencies: ['INFRA-1'],
  },
  {
    id: 'INFRA-3',
    title: 'Implement caching layer for high-read, low-write data',
    description: 'Add Redis (or equivalent) cache for frequently read data. Set appropriate TTLs and cache-invalidation strategy.',
    priority: 'P1',
    impactStatement: 'Reduces DB read load and improves response times for common queries.',
    dependencies: ['INFRA-1'],
  },
  {
    id: 'INFRA-4',
    title: 'Configure horizontal auto-scaling policy',
    description: 'Define CPU/memory thresholds to trigger horizontal pod/container scaling. Load-test to validate.',
    priority: 'P2',
    impactStatement: 'Ensures the system handles traffic spikes without degradation.',
    dependencies: ['INFRA-2'],
  },
];

export function generateTasks(input: TaskGeneratorInput): GeneratedTask[] {
  const priority = severityToPriority(input.severity);
  switch (input.issueType) {
    case 'backend':  return BACKEND_TEMPLATES(input.rootCause, priority);
    case 'frontend': return FRONTEND_TEMPLATES(input.rootCause, priority);
    case 'infra':    return INFRA_TEMPLATES(input.rootCause, priority);
  }
}
