import type { FeedbackItem } from './types';

const ALL_DEMO_FEEDBACK: FeedbackItem[] = [
  { text: "Checkout is completely broken on mobile — can't complete any purchase", source: 'App Store', customer: 'user_1201', timestamp: '2026-04-10T09:15:00Z' },
  { text: 'Payment fails at the last step. Very frustrating, lost my cart twice.', source: 'Support Chat', customer: 'user_2344', timestamp: '2026-04-11T14:32:00Z' },
  { text: 'Payment button just spins forever on iOS 17. Android works fine.', source: 'App Store', customer: 'user_3012', timestamp: '2026-04-12T08:50:00Z' },
  { text: 'App crashes immediately when uploading a profile photo larger than 2MB.', source: 'Crash Report', customer: 'user_3982', timestamp: '2026-04-12T10:05:00Z' },
  { text: 'Dashboard takes 8+ seconds to load on first visit. I almost gave up.', source: 'User Survey', customer: 'user_5521', timestamp: '2026-04-13T16:44:00Z' },
  { text: 'Love the analytics feature! Makes it super easy to track my team progress.', source: 'In-App Feedback', customer: 'user_6712', timestamp: '2026-04-14T08:20:00Z' },
  { text: 'Export to CSV is broken — downloads an empty file every single time.', source: 'Support Chat', customer: 'user_7834', timestamp: '2026-04-14T11:55:00Z' },
  { text: 'Please add dark mode! My eyes hurt using this at night.', source: 'Feature Request', customer: 'user_8901', timestamp: '2026-04-15T20:30:00Z' },
  { text: 'Login with Google stops working intermittently. Have to clear cache to fix.', source: 'Support Chat', customer: 'user_9023', timestamp: '2026-04-15T14:15:00Z' },
  { text: 'Search results are very slow when I apply a date range filter.', source: 'Feedback Form', customer: 'user_1045', timestamp: '2026-04-16T09:00:00Z' },
  { text: 'Notification emails are going to spam even after marking as safe.', source: 'Support Chat', customer: 'user_2156', timestamp: '2026-04-16T15:40:00Z' },
  { text: 'Bulk import of contacts fails silently — no error, nothing imported.', source: 'Jira Ticket', customer: 'user_4401', timestamp: '2026-04-17T10:20:00Z' },
  { text: 'Charts in the reporting tab are not rendering on Safari 17.', source: 'Bug Report', customer: 'user_5509', timestamp: '2026-04-17T13:00:00Z' },
  { text: 'Billing page shows wrong currency when VPN is on. Shows EUR instead of USD.', source: 'Support Chat', customer: 'user_6634', timestamp: '2026-04-18T09:45:00Z' },
  { text: 'Would love a Slack integration to get daily digests. Game changer!', source: 'Feature Request', customer: 'user_7712', timestamp: '2026-04-18T11:30:00Z' },
];

export interface DemoScenario {
  name: string;
  description: string;
  feedback: FeedbackItem[];
}

const SCENARIOS: DemoScenario[] = [
  {
    name: 'E-commerce Pain Points',
    description: 'Critical checkout and payment issues hammering conversion rate',
    feedback: ALL_DEMO_FEEDBACK,
  },
  {
    name: 'Performance Crisis',
    description: 'Widespread slowness and crashes causing user churn',
    feedback: ALL_DEMO_FEEDBACK.filter(f =>
      /slow|loading|crash|broken|fail|spin/i.test(f.text)
    ),
  },
  {
    name: 'Feature Request Backlog',
    description: 'High-signal feature requests to inform roadmap planning',
    feedback: ALL_DEMO_FEEDBACK.filter(f =>
      f.source === 'Feature Request' || /love|please|would love|game changer/i.test(f.text)
    ),
  },
];

export function loadDemoScenario(scenarioName?: string): DemoScenario {
  if (scenarioName) {
    return SCENARIOS.find(s => s.name === scenarioName) ?? SCENARIOS[0];
  }
  return SCENARIOS[0];
}

export function getDemoScenarios(): DemoScenario[] {
  return SCENARIOS;
}
