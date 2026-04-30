export interface LearningEntry {
  issueId: string;
  issue: string;
  severity: string;
  predictedImpact: number;
  actualOutcome: number;
  timestamp: number;
}

export interface ModelParameters {
  severityWeights: Record<string, number>;
  dropRateAdjustments: Record<string, number>;
  confidenceScoreAdjustment: number;
}

interface LearningStore {
  entries: LearningEntry[];
  parameters: ModelParameters;
}

const STORE_KEY = 'prodai_learning_store';
const MAX_ENTRIES = 200;
const LEARNING_RATE = 0.05;

const DEFAULT_PARAMS: ModelParameters = {
  severityWeights:      { critical: 1.5, high: 1.2, medium: 1.0, low: 0.7 },
  dropRateAdjustments:  { critical: 0,   high: 0,   medium: 0,   low: 0   },
  confidenceScoreAdjustment: 0,
};

function loadStore(): LearningStore {
  if (typeof window === 'undefined') return { entries: [], parameters: { ...DEFAULT_PARAMS, severityWeights: { ...DEFAULT_PARAMS.severityWeights }, dropRateAdjustments: { ...DEFAULT_PARAMS.dropRateAdjustments } } };
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : { entries: [], parameters: { ...DEFAULT_PARAMS } };
  } catch {
    return { entries: [], parameters: { ...DEFAULT_PARAMS } };
  }
}

function saveStore(store: LearningStore): void {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch { /* quota exceeded */ }
}

export function recordOutcome(
  issueId: string,
  issue: string,
  severity: string,
  predictedImpact: number,
  actualOutcome: number
): void {
  const store = loadStore();
  store.entries.push({ issueId, issue, severity, predictedImpact, actualOutcome, timestamp: Date.now() });
  if (store.entries.length > MAX_ENTRIES) store.entries = store.entries.slice(-MAX_ENTRIES);

  const key = severity.toLowerCase();
  if (store.parameters.severityWeights[key] !== undefined) {
    const delta = actualOutcome - predictedImpact;
    store.parameters.severityWeights[key] = Math.max(0.1, Math.min(3.0,
      store.parameters.severityWeights[key] + delta * LEARNING_RATE
    ));
  }

  // Recalibrate global confidence offset using last 10 entries
  const recent = store.entries.slice(-10);
  if (recent.length >= 3) {
    const avgDelta = recent.reduce((s, e) => s + (e.actualOutcome - e.predictedImpact), 0) / recent.length;
    store.parameters.confidenceScoreAdjustment = Math.max(-20, Math.min(20, avgDelta * 2));
  }

  saveStore(store);
}

export function getModelParameters(): ModelParameters {
  return loadStore().parameters;
}

export function getLearningLogs(): LearningEntry[] {
  return loadStore().entries;
}

export function resetLearning(): void {
  saveStore({ entries: [], parameters: { ...DEFAULT_PARAMS } });
}
