'use client';

import { useState, useCallback, useRef, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useApp } from '@/contexts/AppContext';
import { usePlan } from '@/hooks/usePlan';
import UpgradeModal from '@/components/UpgradeModal';
import { analysesApi, shareApi, aiApi, jiraApi } from '@/lib/api';
import {
  feedbackContextStr, buildSpecPrompt, buildDevTicketsPrompt,
  buildPRDPrompt, buildAskSystemPrompt, extractJson,
  specToMarkdown,
} from '@/lib/prompts';
import LeftPanel from './LeftPanel';
import RightPanel from './RightPanel';
import RecommendationCard from './RecommendationCard';
import SectionDivider from './SectionDivider';
import FollowUpBar from './FollowUpBar';
import PRDCanvas from './PRDCanvas';
import { parseFollowUp } from '@/lib/canvas/parseFollowUp';
import { classifyIntent } from '@/lib/canvas/classifyIntent';
import type { ClassifyResult } from '@/lib/canvas/classifyIntent';
import { formatForCursor } from '@/lib/canvas/formatForCursor';
import { formatForClaudeCode } from '@/lib/canvas/formatForClaudeCode';
import { prdToMarkdown } from '@/lib/prompts';

type SectionKey = 'build-first' | 'then-build' | 'next-sprint' | 'later';
type RightTab = 'spec' | 'dev-tasks' | 'prd';

const SECTION_CONFIG: Array<{ key: SectionKey; label: string }> = [
  { key: 'build-first', label: 'BUILD FIRST' },
  { key: 'then-build',  label: 'THEN BUILD'  },
  { key: 'next-sprint', label: 'NEXT SPRINT' },
  { key: 'later',       label: 'LATER'       },
];

function defaultSection(idx: number): SectionKey {
  if (idx === 0)      return 'build-first';
  if (idx <= 2)       return 'then-build';
  if (idx <= 4)       return 'next-sprint';
  return 'later';
}

function computeMaxScore(recs: any[]): number {
  return Math.max(...recs.map(r => r.rice_score ?? r.ice_score ?? r.weighted_total ?? 0), 1);
}

/* Pending confirmation for medium-confidence classified intents */
interface PendingConfirmation {
  label: string;          // human-readable chip text
  onConfirm: () => void;
  onDismiss: () => void;
}

export default function CanvasView() {
  const { state, dispatch } = useApp();
  const router = useRouter();
  const { isPro } = usePlan();

  const recs = [...(state.recommendations as any[])].sort((a, b) => {
    const scoreA = a.rice_score ?? a.ice_score ?? a.weighted_total ?? 0;
    const scoreB = b.rice_score ?? b.ice_score ?? b.weighted_total ?? 0;
    return scoreB - scoreA;
  });
  const maxScore = computeMaxScore(recs);

  /* ── Per-card lifted state ── */
  const [cardSpecs,          setCardSpecs]          = useState<Record<number, any>>({});
  const [cardSpecLoading,    setCardSpecLoading]    = useState<Record<number, boolean>>({});
  const [cardSpecErrors,     setCardSpecErrors]     = useState<Record<number, string>>({});
  const [cardTickets,        setCardTickets]        = useState<Record<number, any[]>>({});
  const [cardTicketsLoading, setCardTicketsLoading] = useState<Record<number, boolean>>({});
  const [cardTicketsErrors,  setCardTicketsErrors]  = useState<Record<number, string>>({});
  const [cardPrds,           setCardPrds]           = useState<Record<number, any>>({});
  const [cardPrdLoading,     setCardPrdLoading]     = useState<Record<number, boolean>>({});
  const [cardJiraStatus,     setCardJiraStatus]     = useState<Record<number, 'idle'|'pushing'|'done'|'error'>>({});
  const [cardJiraPushed,     setCardJiraPushed]     = useState<Record<number, number>>({});
  const [expandedCards,      setExpandedCards]      = useState<Set<number>>(new Set([0]));
  const [prdExpandedCards,   setPrdExpandedCards]   = useState<Set<number>>(new Set());

  /* ── Panel / navigation state ── */
  const [rightPanelOpen,   setRightPanelOpen]   = useState(false);
  const [rightPanelRecIdx, setRightPanelRecIdx] = useState<number | null>(null);
  const [rightPanelTab,    setRightPanelTab]    = useState<RightTab>('spec');

  /* ── PRD canvas view ── */
  const [prdCanvasRecIdx, setPrdCanvasRecIdx] = useState<number | null>(null);
  const showPrdCanvas = prdCanvasRecIdx !== null && cardPrds[prdCanvasRecIdx] != null;

  /* ── Drag / section state ── */
  const [horizonOverrides, setHorizonOverrides] = useState<Record<number, SectionKey>>({});
  const [manuallyMoved,    setManuallyMoved]    = useState<Set<number>>(new Set());
  const [draggingIdx,      setDraggingIdx]      = useState<number | null>(null);
  const [laterExpanded,    setLaterExpanded]    = useState(false);

  /* ── Follow-up / AI / classifier state ── */
  const [aiLoading,           setAiLoading]           = useState(false);
  const [aiResponse,          setAiResponse]          = useState<{ text: string; type: 'info'|'ai' } | null>(null);
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);

  const [showUpgrade,    setShowUpgrade]    = useState(false);
  const [upgradeFeature, setUpgradeFeature] = useState('Pro feature');

  /* ── Save / share state ── */
  const [saveStatus,    setSaveStatus]    = useState<'idle'|'saving'|'saved'|'error'>('idle');
  const [showViewSaved, setShowViewSaved] = useState(false);
  const [shareStatus,   setShareStatus]   = useState<'idle'|'sharing'|'done'|'error'>('idle');

  /* ── Toast ── */
  const [toast, setToast] = useState<string | null>(null);
  function showToast(msg: string) {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  }

  /* Scroll refs for card navigation */
  const cardScrollRefs = useRef<Record<number, HTMLDivElement | null>>({});

  /* ── Derived ── */
  function getSection(idx: number): SectionKey {
    return horizonOverrides[idx] ?? defaultSection(idx);
  }

  const sectionItems: Record<SectionKey, Array<{ recIdx: number; rec: any }>> = {
    'build-first': [], 'then-build': [], 'next-sprint': [], 'later': [],
  };
  recs.forEach((rec, idx) => sectionItems[getSection(idx)].push({ recIdx: idx, rec }));

  const panelRec = rightPanelRecIdx !== null ? recs[rightPanelRecIdx] : null;
  const panelDisplayScore = panelRec && rightPanelRecIdx !== null
    ? ((() => {
        const raw = panelRec.rice_score ?? panelRec.ice_score ?? panelRec.weighted_total ?? null;
        return raw != null ? Math.round((raw / maxScore) * 1000) : null;
      })())
    : null;

  /* ── Spec generation ── */
  async function generateSpec(recIdx: number) {
    if (cardSpecs[recIdx] || cardSpecLoading[recIdx]) return;
    setCardSpecLoading(prev => ({ ...prev, [recIdx]: true }));
    setCardSpecErrors(prev => ({ ...prev, [recIdx]: '' }));
    try {
      const rec = recs[recIdx];
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const { system, user } = buildSpecPrompt(rec, ctx);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }], 0.0,
      );
      setCardSpecs(prev => ({ ...prev, [recIdx]: extractJson(content) }));
    } catch (e: any) {
      setCardSpecErrors(prev => ({ ...prev, [recIdx]: e.message || 'Failed to generate spec.' }));
    } finally {
      setCardSpecLoading(prev => ({ ...prev, [recIdx]: false }));
    }
  }

  /* ── Ticket generation ── */
  async function generateTickets(recIdx: number) {
    const spec = cardSpecs[recIdx];
    if (!spec || cardTicketsLoading[recIdx] || (cardTickets[recIdx]?.length ?? 0) > 0) return;
    setCardTicketsLoading(prev => ({ ...prev, [recIdx]: true }));
    setCardTicketsErrors(prev => ({ ...prev, [recIdx]: '' }));
    try {
      const md = specToMarkdown(spec);
      const { system, user } = buildDevTicketsPrompt(md, 'requirement');
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }], 0.0,
      );
      const raw = extractJson(content);
      const tickets: any[] = Array.isArray(raw) ? raw : (raw?.tickets ?? []);
      setCardTickets(prev => ({ ...prev, [recIdx]: tickets }));
    } catch (e: any) {
      setCardTicketsErrors(prev => ({ ...prev, [recIdx]: e.message || 'Failed to generate tickets.' }));
    } finally {
      setCardTicketsLoading(prev => ({ ...prev, [recIdx]: false }));
    }
  }

  /* ── PRD generation ── */
  async function generatePrd(recIdx: number) {
    const spec = cardSpecs[recIdx];
    if (!spec || cardPrdLoading[recIdx] || cardPrds[recIdx]) return;
    setCardPrdLoading(prev => ({ ...prev, [recIdx]: true }));
    try {
      const md = specToMarkdown(spec);
      const { system, user } = buildPRDPrompt(md);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: system }, { role: 'user', content: user }], 0.2,
      );
      setCardPrds(prev => ({ ...prev, [recIdx]: extractJson(content) }));
    } catch {} finally {
      setCardPrdLoading(prev => ({ ...prev, [recIdx]: false }));
    }
  }

  /* ── Full PRD generation pipeline: spec → prd → open canvas ── */
  async function generatePrdFull(recIdx: number) {
    setPrdCanvasRecIdx(recIdx);
    // Ensure spec exists first
    if (!cardSpecs[recIdx] && !cardSpecLoading[recIdx]) {
      await generateSpec(recIdx);
    }
    // Wait briefly for spec to settle (state update is async)
    await new Promise(r => setTimeout(r, 200));
    await generatePrd(recIdx);
  }

  /* ── Jira push per card ── */
  async function pushToJira(recIdx: number) {
    const tickets = cardTickets[recIdx] || [];
    if (!tickets.length || cardJiraStatus[recIdx] === 'pushing') return;
    setCardJiraStatus(prev => ({ ...prev, [recIdx]: 'pushing' }));
    setCardJiraPushed(prev => ({ ...prev, [recIdx]: 0 }));
    try {
      let pushed = 0;
      for (const ticket of tickets) {
        await jiraApi.create({
          title: ticket.title, description: ticket.description,
          priority: ticket.priority, acceptanceCriteria: ticket.acceptance_criteria,
          ticketType: ticket.type,
        });
        pushed++;
        setCardJiraPushed(prev => ({ ...prev, [recIdx]: pushed }));
      }
      setCardJiraStatus(prev => ({ ...prev, [recIdx]: 'done' }));
      showToast(`✓ ${pushed} tickets pushed to Jira`);
    } catch {
      setCardJiraStatus(prev => ({ ...prev, [recIdx]: 'error' }));
    }
  }

  /* ── Push all tickets ── */
  async function pushAll() {
    const all = Object.entries(cardTickets).filter(([, t]) => t?.length > 0);
    if (!all.length) {
      showToast('No tickets generated yet. Expand cards and generate tickets first.');
      return;
    }
    let total = 0;
    for (const [idxStr] of all) {
      const idx = Number(idxStr);
      if (cardJiraStatus[idx] !== 'done') {
        await pushToJira(idx);
        total += (cardTickets[idx] || []).length;
      }
    }
    showToast(`✓ ${total} tickets pushed to Jira`);
  }

  /* ── Copy formatters ── */
  async function copyForCursor(recIdx: number) {
    const text = formatForCursor(recs[recIdx], cardSpecs[recIdx], cardTickets[recIdx] || []);
    await navigator.clipboard.writeText(text).catch(() => {});
    showToast('Copied for Cursor ✓');
  }

  async function copyForClaude(recIdx: number) {
    const text = formatForClaudeCode(recs[recIdx], cardSpecs[recIdx], cardTickets[recIdx] || []);
    await navigator.clipboard.writeText(text).catch(() => {});
    showToast('Copied for Claude Code ✓');
  }

  /* ── Panel open ── */
  function openPanel(recIdx: number, tab: RightTab = 'spec') {
    setRightPanelRecIdx(recIdx);
    setRightPanelTab(tab);
    setRightPanelOpen(true);
    if (!cardSpecs[recIdx] && !cardSpecLoading[recIdx]) {
      void generateSpec(recIdx);
    }
  }

  /* Open panel to PRD tab — triggers spec+PRD generation if needed */
  function openPanelPrd(recIdx: number) {
    openPanel(recIdx, 'prd');
    if (cardSpecs[recIdx] && !cardPrds[recIdx] && !cardPrdLoading[recIdx]) {
      void generatePrd(recIdx);
    }
  }

  /* ── Nav click from left panel ── */
  function handleNavClick(recIdx: number) {
    openPanel(recIdx);
    const el = cardScrollRefs.current[recIdx];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  /* ── Drag and drop ── */
  function handleDragStart(e: React.DragEvent, recIdx: number) {
    setDraggingIdx(recIdx);
    e.dataTransfer.setData('text/plain', String(recIdx));
    e.dataTransfer.effectAllowed = 'move';
  }

  function handleDropOnSection(e: React.DragEvent, section: SectionKey) {
    e.preventDefault();
    const idx = Number(e.dataTransfer.getData('text/plain'));
    if (!isNaN(idx)) {
      setHorizonOverrides(prev => ({ ...prev, [idx]: section }));
      setManuallyMoved(prev => new Set([...prev, idx]));
      showToast(`Moved "${recs[idx]?.feature}" to ${section.replace('-', ' ')}`);
    }
    setDraggingIdx(null);
  }

  function handleDragOver(e: React.DragEvent) { e.preventDefault(); }

  /* ── Save ── */
  async function handleSave() {
    if (saveStatus === 'saving') return;
    setSaveStatus('saving');
    try {
      const saved = await analysesApi.save({
        name: state.currentAnalysisName || `Analysis ${new Date().toLocaleDateString()}`,
        feedback: state.feedbackItems, tickets: state.jiraTickets,
        analysisType: (state.analysisResult as any)?.analysis_type || 'comprehensive',
        result: state.analysisResult!, recommendations: state.recommendations, roadmap: [],
      });
      if (saved?.analysis?.id) dispatch({ type: 'SET_CURRENT_SESSION', id: saved.analysis.id });
      setSaveStatus('saved');
      setShowViewSaved(true);
      showToast('Session saved ✓');
      setTimeout(() => setSaveStatus('idle'), 2500);
    } catch {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    }
  }

  /* ── Share ── */
  async function handleShare() {
    if (!state.currentSessionId || shareStatus === 'sharing') return;
    setShareStatus('sharing');
    try {
      const { shareLink } = await shareApi.create(state.currentSessionId);
      const url = shareLink?.url || shareLink?.shareUrl || '';
      if (url) {
        await navigator.clipboard.writeText(url).catch(() => {});
        showToast('Share link copied ✓');
      }
      setShareStatus('done');
      setTimeout(() => setShareStatus('idle'), 2500);
    } catch {
      setShareStatus('error');
      setTimeout(() => setShareStatus('idle'), 3000);
    }
  }

  /* ── Execute a classified intent ── */
  async function executeIntent(result: ClassifyResult, originalText: string) {
    const targetIdx = (() => {
      if (result.fragment) {
        const i = recs.findIndex(r =>
          r.feature?.toLowerCase().includes(result.fragment!.toLowerCase()),
        );
        if (i !== -1) return i;
      }
      // Fall back to the card currently open in the panel, or the top card
      return rightPanelRecIdx ?? 0;
    })();

    if (result.intent === 'generate_prd') {
      showToast(`Generating PRD for "${recs[targetIdx]?.feature}"…`);
      openPanel(targetIdx, 'prd');
      cardScrollRefs.current[targetIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      if (!cardSpecs[targetIdx] && !cardSpecLoading[targetIdx]) await generateSpec(targetIdx);
      await generatePrd(targetIdx);
      return;
    }

    if (result.intent === 'generate_user_stories') {
      openPanel(targetIdx, 'dev-tasks');
      if (!cardSpecs[targetIdx] && !cardSpecLoading[targetIdx]) await generateSpec(targetIdx);
      showToast('Opening user stories…');
      return;
    }

    if (result.intent === 'push_to_jira') {
      if (!isPro) { setUpgradeFeature('Push all to Jira'); setShowUpgrade(true); return; }
      await pushAll();
      return;
    }

    // general_question / refine_priority / low confidence → answer conversationally
    setAiLoading(true);
    setAiResponse(null);
    try {
      const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
      const systemPrompt = buildAskSystemPrompt(ctx);
      const { content } = await aiApi.chat(
        [{ role: 'system', content: systemPrompt }, { role: 'user', content: originalText }], 0.3,
      );
      setAiResponse({ text: content, type: 'ai' });
    } catch {
      setAiResponse({ text: 'Could not get a response. Try again.', type: 'info' });
    } finally {
      setAiLoading(false);
    }
  }

  /* ── Main follow-up handler ── */
  const handleFollowUp = useCallback(async (text: string) => {
    // Clear any pending confirmation on new submission
    setPendingConfirmation(null);

    const cmd = parseFollowUp(text);

    /* Deterministic slash commands */
    if (cmd.type === 'slash-prd') {
      const idx = rightPanelRecIdx ?? 0;
      showToast(`Generating PRD for "${recs[idx]?.feature}"…`);
      openPanel(idx, 'prd');
      if (!cardSpecs[idx] && !cardSpecLoading[idx]) await generateSpec(idx);
      await generatePrd(idx);
      return;
    }

    if (cmd.type === 'slash-stories') {
      const idx = rightPanelRecIdx ?? 0;
      openPanel(idx, 'dev-tasks');
      if (!cardSpecs[idx] && !cardSpecLoading[idx]) await generateSpec(idx);
      showToast('Opening user stories…');
      return;
    }

    if (cmd.type === 'slash-jira') {
      if (!isPro) { setUpgradeFeature('Push all to Jira'); setShowUpgrade(true); return; }
      await pushAll();
      return;
    }

    /* Regex-parsed commands */
    if (cmd.type === 'move') {
      const idx = recs.findIndex(r => r.feature?.toLowerCase().includes(cmd.fragment.toLowerCase()));
      if (idx !== -1) {
        setHorizonOverrides(prev => ({ ...prev, [idx]: cmd.section }));
        setManuallyMoved(prev => new Set([...prev, idx]));
        showToast(`Moved "${recs[idx].feature}" to ${cmd.section.replace('-', ' ')}`);
      } else {
        showToast(`No recommendation matched "${cmd.fragment}"`);
      }
      return;
    }

    if (cmd.type === 'delay') {
      const idx = recs.findIndex(r => r.feature?.toLowerCase().includes(cmd.fragment.toLowerCase()));
      if (idx !== -1) {
        setHorizonOverrides(prev => ({ ...prev, [idx]: 'later' }));
        setManuallyMoved(prev => new Set([...prev, idx]));
        showToast(`Moved "${recs[idx].feature}" to later`);
      }
      return;
    }

    if (cmd.type === 'push-all') {
      if (!isPro) { setUpgradeFeature('Push all to Jira'); setShowUpgrade(true); return; }
      await pushAll();
      return;
    }

    if (cmd.type === 'generate-prd') {
      const idx = cmd.fragment
        ? recs.findIndex(r => r.feature?.toLowerCase().includes(cmd.fragment.toLowerCase()))
        : (rightPanelRecIdx ?? 0);
      const targetIdx = idx !== -1 ? idx : (rightPanelRecIdx ?? 0);
      openPanel(targetIdx, 'prd');
      cardScrollRefs.current[targetIdx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      showToast(`Generating PRD for "${recs[targetIdx]?.feature}"…`);
      if (!cardSpecs[targetIdx] && !cardSpecLoading[targetIdx]) await generateSpec(targetIdx);
      await generatePrd(targetIdx);
      return;
    }

    if (cmd.type === 'show-all') {
      setLaterExpanded(true);
      showToast('Showing all priorities');
      return;
    }

    if (cmd.type === 'explain') {
      const idx = recs.findIndex(r => r.feature?.toLowerCase().includes(cmd.fragment.toLowerCase()));
      if (idx !== -1) {
        openPanel(idx, 'spec');
        cardScrollRefs.current[idx]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
    }

    /* LLM classification for everything else */
    if (cmd.type === 'needs-classify') {
      setAiLoading(true);
      let result: ClassifyResult;
      try {
        result = await classifyIntent(cmd.text);
      } catch {
        result = { intent: 'general_question', confidence: 'low' };
      } finally {
        setAiLoading(false);
      }

      // High confidence → act immediately
      if (result.confidence === 'high') {
        await executeIntent(result, cmd.text);
        return;
      }

      // Medium confidence → show confirmation chip
      if (result.confidence === 'medium' && result.intent !== 'general_question') {
        const featureName = result.fragment
          ?? recs[rightPanelRecIdx ?? 0]?.feature
          ?? 'this feature';
        const actionLabel: Record<string, string> = {
          generate_prd:          `Generate a PRD for "${featureName}"?`,
          generate_user_stories: `Generate user stories for "${featureName}"?`,
          push_to_jira:          'Push all tickets to Jira?',
          refine_priority:       'Adjust priority ordering?',
        };
        const label = actionLabel[result.intent] ?? `Run "${result.intent}"?`;
        setPendingConfirmation({
          label,
          onConfirm: async () => {
            setPendingConfirmation(null);
            await executeIntent(result, cmd.text);
          },
          onDismiss: async () => {
            setPendingConfirmation(null);
            // Answer conversationally instead
            setAiLoading(true);
            try {
              const ctx = feedbackContextStr(state.feedbackItems, state.jiraTickets);
              const { content } = await aiApi.chat(
                [
                  { role: 'system', content: buildAskSystemPrompt(ctx) },
                  { role: 'user',   content: cmd.text },
                ], 0.3,
              );
              setAiResponse({ text: content, type: 'ai' });
            } catch {
              setAiResponse({ text: 'Could not get a response. Try again.', type: 'info' });
            } finally {
              setAiLoading(false);
            }
          },
        });
        return;
      }

      // Low confidence or general_question → answer conversationally
      await executeIntent(result, cmd.text);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recs, cardSpecs, cardSpecLoading, cardTickets, state.feedbackItems, state.jiraTickets, isPro, rightPanelRecIdx]);

  /* Session summary for top bar */
  const analysisResult = state.analysisResult as any;
  const topTheme = (() => {
    const themes = analysisResult?.key_themes || [];
    if (Array.isArray(themes) && themes.length > 0) {
      const t = themes[0];
      return typeof t === 'string' ? t : (t?.name || t?.theme || '');
    }
    return '';
  })();
  const sessionTitle = topTheme
    ? `${topTheme} · ${recs.length} priorit${recs.length === 1 ? 'y' : 'ies'} identified`
    : `${recs.length} priorit${recs.length === 1 ? 'y' : 'ies'} identified`;

  const RIGHT_PANEL_WIDTH = 320;
  const LEFT_PANEL_WIDTH  = 280;
  const rightOffset = rightPanelOpen ? RIGHT_PANEL_WIDTH : 0;

  /* Build nav items for left panel */
  const navItems = recs.map((rec: any, idx: number) => {
    const raw = rec.rice_score ?? rec.ice_score ?? rec.weighted_total ?? null;
    const ds = raw != null ? Math.round((raw / maxScore) * 1000) : null;
    return { recIdx: idx, feature: rec.feature || '', section: getSection(idx), displayScore: ds };
  });

  /* First-card spec generation on mount */
  useEffect(() => {
    if (recs.length > 0 && !cardSpecs[0] && !cardSpecLoading[0]) {
      void generateSpec(0);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /* ── Any PRD generated? Show the PRD canvas tab in top bar ── */
  const anyPrd = Object.keys(cardPrds).length > 0;

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#FAFAFA', overflow: 'hidden', position: 'relative' }}>
      {showUpgrade && <UpgradeModal feature={upgradeFeature} onClose={() => setShowUpgrade(false)} />}

      {/* ── Toast ── */}
      {toast && (
        <div style={{
          position: 'fixed', bottom: 80, left: '50%', transform: 'translateX(-50%)',
          background: '#111827', color: '#fff', borderRadius: 6, padding: '8px 16px',
          fontSize: 12, fontWeight: 600, zIndex: 9999, whiteSpace: 'nowrap',
          pointerEvents: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        }}>
          {toast}
        </div>
      )}

      {/* ── LEFT PANEL ── */}
      <LeftPanel
        feedbackCount={state.feedbackItems.length}
        ticketCount={state.jiraTickets.length}
        analysisResult={analysisResult}
        navItems={navItems}
        activeRecIdx={rightPanelRecIdx}
        onNavClick={handleNavClick}
      />

      {/* ── CENTER + RIGHT wrapper ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', marginLeft: LEFT_PANEL_WIDTH, overflow: 'hidden' }}>

        {/* ── TOP BAR ── */}
        <div style={{
          height: 48, flexShrink: 0,
          background: '#fff',
          borderBottom: '0.5px solid #E5E7EB',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          padding: '0 24px', zIndex: 100,
        }}>
          {/* Left: breadcrumb + PRD tab */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ fontSize: 12, color: '#9CA3AF' }}>ProdAI / Session</div>
            {anyPrd && (
              <>
                <span style={{ color: '#E5E7EB' }}>·</span>
                <button
                  onClick={() => {
                    const firstPrdIdx = Number(Object.keys(cardPrds)[0]);
                    setPrdCanvasRecIdx(firstPrdIdx);
                  }}
                  style={{
                    fontSize: 12, fontWeight: 600,
                    color: showPrdCanvas ? '#6C63FF' : '#9CA3AF',
                    background: showPrdCanvas ? 'rgba(108,99,255,0.08)' : 'none',
                    border: showPrdCanvas ? '0.5px solid rgba(108,99,255,0.3)' : 'none',
                    borderRadius: 5, padding: showPrdCanvas ? '2px 8px' : '2px 0',
                    cursor: 'pointer', fontFamily: 'var(--font-body)',
                    transition: 'all 0.12s',
                  }}
                >
                  PRD
                </button>
              </>
            )}
          </div>

          {/* Center: session title */}
          <div style={{
            fontSize: 13, fontWeight: 500, color: '#374151',
            textAlign: 'center', flex: 1, padding: '0 24px',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}>
            {showPrdCanvas && prdCanvasRecIdx !== null
              ? `${recs[prdCanvasRecIdx]?.feature} · PRD`
              : sessionTitle}
          </div>

          {/* Right: actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
            <TopBarBtn
              label="↺ New session"
              onClick={() => { dispatch({ type: 'RESET_ALL' }); router.push('/dashboard'); }}
            />
            <TopBarBtn
              label={saveStatus === 'saving' ? 'Saving…' : saveStatus === 'saved' ? '✓ Saved' : 'Save'}
              onClick={handleSave}
              disabled={saveStatus === 'saving'}
            />
            {showViewSaved && (
              <button
                onClick={() => { dispatch({ type: 'SET_TAB', tab: 8 }); router.push('/dashboard'); }}
                style={{
                  fontSize: 12, fontWeight: 600, color: '#00D4AA',
                  background: 'rgba(0,212,170,0.08)', border: '0.5px solid rgba(0,212,170,0.35)',
                  borderRadius: 6, padding: '5px 12px', cursor: 'pointer',
                  fontFamily: 'var(--font-body)', transition: 'opacity 0.15s',
                  whiteSpace: 'nowrap',
                }}
              >
                View saved →
              </button>
            )}
            <TopBarBtn
              label={shareStatus === 'sharing' ? 'Sharing…' : shareStatus === 'done' ? '✓ Copied' : 'Share →'}
              onClick={handleShare}
              disabled={!state.currentSessionId}
            />
            <button
              onClick={() => { if (!isPro) { setUpgradeFeature('Push all to Jira'); setShowUpgrade(true); return; } void pushAll(); }}
              style={{
                fontSize: 12, fontWeight: 700,
                background: '#6C63FF', color: '#fff', border: 'none',
                borderRadius: 6, padding: '6px 14px', cursor: 'pointer',
                fontFamily: 'var(--font-body)', transition: 'opacity 0.15s',
              }}
            >
              Push all to Jira →
            </button>
            <button
              onClick={() => {
                if (!isPro) { setUpgradeFeature('Outcome Tracking'); setShowUpgrade(true); return; }
                dispatch({ type: 'SET_TAB', tab: 13 });
                router.push('/dashboard');
              }}
              style={{
                fontSize: 12, color: '#6C63FF', background: 'none', border: 'none',
                cursor: 'pointer', fontFamily: 'var(--font-body)',
              }}
            >
              Track outcomes →
            </button>
          </div>
        </div>

        {/* ── SCROLLABLE CENTER CANVAS ── */}
        <div
          style={{
            flex: 1, overflowY: 'auto', overflowX: 'hidden',
            marginRight: rightOffset,
            transition: 'margin-right 0.25s cubic-bezier(0.4,0,0.2,1)',
          }}
        >

          {/* ── PRD CANVAS VIEW ── */}
          {showPrdCanvas && prdCanvasRecIdx !== null ? (
            <PRDCanvas
              prd={cardPrds[prdCanvasRecIdx]}
              recFeature={recs[prdCanvasRecIdx]?.feature ?? ''}
              onBack={() => setPrdCanvasRecIdx(null)}
              isPro={isPro}
              onShowUpgrade={() => { setUpgradeFeature('Generate Dev Tickets'); setShowUpgrade(true); }}
              onUpdate={updatedPrd => setCardPrds(prev => ({ ...prev, [prdCanvasRecIdx]: updatedPrd }))}
              onExportMarkdown={async () => {
                const md = prdToMarkdown(cardPrds[prdCanvasRecIdx]);
                await navigator.clipboard.writeText(md).catch(() => {});
                showToast('PRD markdown copied ✓');
              }}
            />
          ) : (
            <div style={{ padding: '40px 48px 120px' }}>

              {/* Canvas header */}
              <div style={{ marginBottom: 32 }}>
                <div style={{
                  fontSize: 11, fontWeight: 600, letterSpacing: '0.1em',
                  textTransform: 'uppercase', color: '#9CA3AF', marginBottom: 8,
                }}>
                  WHAT TO BUILD NEXT
                </div>
                <p style={{ fontSize: 14, color: '#6B7280', margin: 0 }}>
                  Based on {state.feedbackItems.length} customer signal{state.feedbackItems.length !== 1 ? 's' : ''},
                  here are your top priorit{recs.length !== 1 ? 'ies' : 'y'} for this sprint.
                </p>
              </div>

              {/* Section cards */}
              {SECTION_CONFIG.map(({ key, label }, sectionIdx) => {
                const items = sectionItems[key];
                if (items.length === 0) return null;

                return (
                  <div key={key}>
                    {sectionIdx > 0 && (
                      <SectionDivider
                        sectionKey={key}
                        label={label}
                        isDropTarget={draggingIdx !== null}
                        onDragOver={handleDragOver}
                        onDrop={e => handleDropOnSection(e, key)}
                      />
                    )}

                    {sectionIdx === 0 && (
                      <div style={{ marginBottom: 16 }}>
                        <SectionDivider
                          sectionKey={key}
                          label={label}
                          isDropTarget={draggingIdx !== null}
                          onDragOver={handleDragOver}
                          onDrop={e => handleDropOnSection(e, key)}
                        />
                      </div>
                    )}

                    {/* Later section: collapsed by default */}
                    {key === 'later' && !laterExpanded ? (
                      <button
                        onClick={() => setLaterExpanded(true)}
                        style={{
                          width: '100%', textAlign: 'left',
                          background: '#fff', border: '0.5px solid #E5E7EB',
                          borderRadius: 8, padding: '14px 20px',
                          cursor: 'pointer', fontFamily: 'var(--font-body)',
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                          transition: 'border-color 0.15s',
                          marginBottom: 12,
                        }}
                        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = '#D1D5DB'; }}
                        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}
                      >
                        <span style={{ fontSize: 13, color: '#6B7280' }}>
                          <span style={{ color: '#374151', fontWeight: 600 }}>⚪ {items.length} more</span>
                          {' — '}
                          <span style={{ fontSize: 12.5 }}>
                            {items.slice(0, 3).map(({ rec }) => rec.feature).join(' · ')}
                            {items.length > 3 ? ` · +${items.length - 3} more` : ''}
                          </span>
                        </span>
                        <span style={{ fontSize: 12, color: '#9CA3AF', flexShrink: 0, marginLeft: 12 }}>
                          Show all ↓
                        </span>
                      </button>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
                        {items.map(({ recIdx, rec }) => (
                          <div
                            key={recIdx}
                            ref={el => { cardScrollRefs.current[recIdx] = el; }}
                          >
                            <RecommendationCard
                              rec={rec}
                              recIdx={recIdx}
                              maxScore={maxScore}
                              section={getSection(recIdx)}
                              spec={cardSpecs[recIdx] ?? null}
                              specLoading={!!cardSpecLoading[recIdx]}
                              specError={cardSpecErrors[recIdx] ?? ''}
                              tickets={cardTickets[recIdx] ?? []}
                              ticketsLoading={!!cardTicketsLoading[recIdx]}
                              ticketsError={cardTicketsErrors[recIdx] ?? ''}
                              prd={cardPrds[recIdx] ?? null}
                              prdLoading={!!cardPrdLoading[recIdx]}
                              jiraStatus={cardJiraStatus[recIdx] ?? 'idle'}
                              jiraPushed={cardJiraPushed[recIdx] ?? 0}
                              isExpanded={expandedCards.has(recIdx)}
                              isPrdExpanded={prdExpandedCards.has(recIdx)}
                              isActivePanel={rightPanelRecIdx === recIdx && rightPanelOpen}
                              isManuallyMoved={manuallyMoved.has(recIdx)}
                              onToggleExpand={() => setExpandedCards(prev => {
                                const next = new Set(prev);
                                next.has(recIdx) ? next.delete(recIdx) : next.add(recIdx);
                                return next;
                              })}
                              onOpenPanel={() => openPanel(recIdx)}
                              onOpenPanelPrd={() => { void generatePrdFull(recIdx); }}
                              onGenerateSpec={() => void generateSpec(recIdx)}
                              onRetrySpec={() => {
                                setCardSpecErrors(prev => ({ ...prev, [recIdx]: '' }));
                                setCardSpecs(prev => { const n = { ...prev }; delete n[recIdx]; return n; });
                                void generateSpec(recIdx);
                              }}
                              onGenerateTickets={() => void generateTickets(recIdx)}
                              onGeneratePrd={() => void generatePrd(recIdx)}
                              onTogglePrd={() => setPrdExpandedCards(prev => {
                                const next = new Set(prev);
                                next.has(recIdx) ? next.delete(recIdx) : next.add(recIdx);
                                return next;
                              })}
                              onPushToJira={() => void pushToJira(recIdx)}
                              onCopyForCursor={() => void copyForCursor(recIdx)}
                              onCopyForClaude={() => void copyForClaude(recIdx)}
                              onMoveToSection={section => {
                                setHorizonOverrides(prev => ({ ...prev, [recIdx]: section }));
                                setManuallyMoved(prev => new Set([...prev, recIdx]));
                                showToast(`Moved to ${section.replace('-', ' ')}`);
                              }}
                              onResetSection={() => {
                                setHorizonOverrides(prev => {
                                  const next = { ...prev }; delete next[recIdx]; return next;
                                });
                                setManuallyMoved(prev => {
                                  const next = new Set(prev); next.delete(recIdx); return next;
                                });
                              }}
                              onDragStart={e => handleDragStart(e, recIdx)}
                            />
                          </div>
                        ))}
                        {key === 'later' && laterExpanded && (
                          <button
                            onClick={() => setLaterExpanded(false)}
                            style={{
                              fontSize: 12, color: '#9CA3AF', background: 'none', border: 'none',
                              cursor: 'pointer', fontFamily: 'var(--font-body)', padding: '4px 0',
                              textAlign: 'left',
                            }}
                          >
                            ↑ Collapse later
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}

              {/* AI response card */}
              {(aiResponse || aiLoading) && (
                <div
                  className="animate-fade-in"
                  style={{
                    marginTop: 16,
                    background: '#fff', border: '0.5px solid #E5E7EB',
                    borderRadius: 12, padding: '16px 20px',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.06)',
                  }}
                >
                  <div style={{
                    fontSize: 10, fontWeight: 700, letterSpacing: '0.08em',
                    textTransform: 'uppercase', color: '#6C63FF', marginBottom: 8,
                  }}>
                    🤖 ProdAI says
                  </div>
                  {aiLoading ? (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#9CA3AF', fontSize: 13 }}>
                      <span className="spinner" style={{ width: 12, height: 12 }} />
                      Thinking…
                    </div>
                  ) : (
                    <>
                      <div style={{ fontSize: 13.5, color: '#374151', lineHeight: 1.65, whiteSpace: 'pre-wrap' }}>
                        {aiResponse?.text}
                      </div>
                      <button
                        onClick={() => setAiResponse(null)}
                        style={{ marginTop: 10, fontSize: 11, color: '#9CA3AF', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'var(--font-body)', padding: 0 }}
                      >
                        Dismiss
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ── RIGHT PANEL ── */}
      <RightPanel
        open={rightPanelOpen}
        rec={panelRec}
        recIdx={rightPanelRecIdx}
        displayScore={panelDisplayScore}
        activeTab={rightPanelTab}
        spec={rightPanelRecIdx !== null ? (cardSpecs[rightPanelRecIdx] ?? null) : null}
        specLoading={rightPanelRecIdx !== null ? !!cardSpecLoading[rightPanelRecIdx] : false}
        specError={rightPanelRecIdx !== null ? (cardSpecErrors[rightPanelRecIdx] ?? '') : ''}
        tickets={rightPanelRecIdx !== null ? (cardTickets[rightPanelRecIdx] ?? []) : []}
        ticketsLoading={rightPanelRecIdx !== null ? !!cardTicketsLoading[rightPanelRecIdx] : false}
        prd={rightPanelRecIdx !== null ? (cardPrds[rightPanelRecIdx] ?? null) : null}
        prdLoading={rightPanelRecIdx !== null ? !!cardPrdLoading[rightPanelRecIdx] : false}
        jiraStatus={rightPanelRecIdx !== null ? (cardJiraStatus[rightPanelRecIdx] ?? 'idle') : 'idle'}
        jiraPushed={rightPanelRecIdx !== null ? (cardJiraPushed[rightPanelRecIdx] ?? 0) : 0}
        onTabChange={tab => {
          setRightPanelTab(tab);
          if (rightPanelRecIdx !== null) {
            if (tab === 'dev-tasks' && !(cardTickets[rightPanelRecIdx]?.length) && !cardTicketsLoading[rightPanelRecIdx] && cardSpecs[rightPanelRecIdx]) {
              void generateTickets(rightPanelRecIdx);
            }
            if (tab === 'prd' && !cardPrds[rightPanelRecIdx] && !cardPrdLoading[rightPanelRecIdx] && cardSpecs[rightPanelRecIdx]) {
              void generatePrd(rightPanelRecIdx);
            }
          }
        }}
        onClose={() => setRightPanelOpen(false)}
        onGenerateSpec={() => rightPanelRecIdx !== null && void generateSpec(rightPanelRecIdx)}
        onGenerateTickets={() => rightPanelRecIdx !== null && void generateTickets(rightPanelRecIdx)}
        onGeneratePrd={() => rightPanelRecIdx !== null && void generatePrd(rightPanelRecIdx)}
        onPushToJira={() => rightPanelRecIdx !== null && void pushToJira(rightPanelRecIdx)}
        onCopyForCursor={() => rightPanelRecIdx !== null && void copyForCursor(rightPanelRecIdx)}
        onCopyForClaude={() => rightPanelRecIdx !== null && void copyForClaude(rightPanelRecIdx)}
      />

      {/* ── FOLLOW-UP BAR (with optional confirmation chip) ── */}
      <FollowUpBar
        leftOffset={LEFT_PANEL_WIDTH}
        rightOffset={rightOffset}
        loading={aiLoading}
        confirmation={pendingConfirmation}
        onSubmit={text => void handleFollowUp(text)}
      />
    </div>
  );
}

/* ── Top bar button ── */
function TopBarBtn({ label, onClick, disabled }: { label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      style={{
        fontSize: 12, fontWeight: 500,
        color: '#374151', background: '#fff',
        border: '0.5px solid #E5E7EB', borderRadius: 6,
        padding: '6px 12px', cursor: disabled ? 'default' : 'pointer',
        fontFamily: 'var(--font-body)', opacity: disabled ? 0.5 : 1,
        transition: 'border-color 0.12s',
      }}
      onMouseEnter={e => { if (!disabled) (e.currentTarget as HTMLButtonElement).style.borderColor = '#D1D5DB'; }}
      onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}
    >
      {label}
    </button>
  );
}
