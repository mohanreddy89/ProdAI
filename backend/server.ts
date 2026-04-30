import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import rateLimit from 'express-rate-limit';
import authRouter from './auth';
import analysesRouter from './analyses';
import shareRouter from './share';
import aiRouter from './ai';
import pipelineRunsRouter from './pipelineRuns';
import outcomesRouter from './outcomes';
import jiraRouter from './jira';
import { supabase } from './supabase';
import { log } from './logger';

// Load environment variables
dotenv.config({ path: '.env.local' });

const app = express();
app.set('trust proxy', 1);
const PORT = process.env.PORT || 3001;

// Allowed origins: dev + any NEXT_PUBLIC_FRONTEND_URL set in env
const ALLOWED_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:8501',
  process.env.FRONTEND_URL,
].filter(Boolean) as string[];

// ── Request timing middleware ─────────────────────────────────────────────────
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on('finish', () => {
    const ms = Date.now() - start;
    if (ms > 5000 || res.statusCode >= 500) {
      log(res.statusCode >= 500 ? 'ERROR' : 'WARN', 'slow_or_error_request', {
        method: req.method,
        path: req.path,
        status: res.statusCode,
        duration_ms: ms,
      });
    }
  });
  next();
});

// Middleware — CORS only applies to /api and /auth (not admin pages which are same-origin browser navigation)
const corsMiddleware = cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true);
    if (ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
    callback(new Error(`CORS blocked: ${origin}`));
  },
  credentials: true,
});
app.use('/api', corsMiddleware);
app.use('/auth', corsMiddleware);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// ── Rate limiters ─────────────────────────────────────────────────────────────
// Auth endpoints: stricter limit to slow brute-force / credential stuffing
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  message: { error: 'Too many requests. Please wait 15 minutes and try again.' },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path.startsWith('/google') || req.path.startsWith('/github'), // skip OAuth redirects
});

// Save/create limiter: prevent abuse of write endpoints
const saveLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 200,
  message: { error: 'Save limit reached. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Routes
app.use('/auth', authLimiter, authRouter);
app.use('/api/analyses',     saveLimiter, analysesRouter);
app.use('/api/share',        saveLimiter, shareRouter);
app.use('/api/ai',           aiRouter); // AI router manages its own per-user rate limit
app.use('/api/pipeline-runs', saveLimiter, pipelineRunsRouter);
app.use('/api/outcomes',      saveLimiter, outcomesRouter);
app.use('/api/jira',          jiraRouter); // OAuth start/callback + issue creation

// Health check — includes uptime + memory for basic observability
app.get('/health', (_req, res) => {
  const mem = process.memoryUsage();
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime_s: Math.floor(process.uptime()),
    memory: {
      rss_mb: Math.round(mem.rss / 1024 / 1024),
      heap_used_mb: Math.round(mem.heapUsed / 1024 / 1024),
      heap_total_mb: Math.round(mem.heapTotal / 1024 / 1024),
    },
    version: process.env.npm_package_version || 'unknown',
  });
});

// ── SSR helpers ─────────────────────────────────────────────────────────────
function esc(s: any): string {
  if (s == null) return '';
  return String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function fmtDate(d: string): string {
  return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}
function barColor(rank: number): string {
  if (rank === 1) return '#5B4CF5';
  if (rank === 2) return '#059669';
  if (rank === 3) return '#D97706';
  return '#9898B8';
}
function priorityCls(p: string): string {
  const m: Record<string, string> = { critical: 'b-critical', high: 'b-high', medium: 'b-medium', low: 'b-low' };
  return m[(p || '').toLowerCase()] || 'b-medium';
}
function buildSharePage(analysis: any, viewCount: number, expiresAt: string, token: string): string {
  const recs: any[]    = analysis.recommendations || [];
  const result: any    = analysis.result || {};
  const roadmap: any   = analysis.roadmap || null;
  const maxScore       = recs.length ? Math.max(...recs.map((r: any) => r.rice_score || 0)) : 0;
  const analysisType   = (analysis.analysisType || '').replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());

  // Stats row
  const statItems: { l: string; v: string | number; s: string }[] = [];
  if (recs.length)        statItems.push({ l: 'Recommendations', v: recs.length, s: 'RICE-scored features' });
  if (result.total_items) statItems.push({ l: 'Feedback Items',  v: result.total_items, s: 'data points analysed' });
  if (maxScore)           statItems.push({ l: 'Top RICE Score',  v: maxScore, s: 'highest priority signal' });
  statItems.push({ l: 'Views', v: viewCount, s: 'times this was opened' });
  const statsHtml = statItems.map(s =>
    `<div class="stat-cell"><div class="stat-label">${esc(s.l)}</div><div class="stat-val">${esc(String(s.v))}</div><div class="stat-sub">${esc(s.s)}</div></div>`
  ).join('');

  // Summary
  const summaryHtml = result.summary
    ? `<div class="section-head fade-up d1">
        <div class="section-icon si-purple"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div>
        <div><div class="section-title">Analysis Summary</div><div class="section-desc">AI-synthesised overview of all customer signals</div></div>
       </div>
       <div class="summary-card fade-up d1">${esc(result.summary)}</div>` : '';

  // Themes
  const themes: any[] = result.themes || result.top_themes || [];
  const themesHtml = themes.length
    ? `<div class="section-head fade-up d2">
        <div class="section-icon si-accent"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg></div>
        <div><div class="section-title">Key Themes</div><div class="section-desc">Top patterns identified across all feedback</div></div>
       </div>
       <div class="themes-grid fade-up d2">${themes.map((t: any) => `<div class="theme-pill"><div class="theme-pill-dot"></div>${esc(t)}</div>`).join('')}</div>` : '';

  // Pain points
  const pains: any[] = result.pain_points || result.top_pain_points || [];
  const painsHtml = pains.length
    ? `<div class="section-head fade-up d2">
        <div class="section-icon si-amber"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg></div>
        <div><div class="section-title">Top Pain Points</div><div class="section-desc">Most impactful friction areas surfaced by customers</div></div>
       </div>
       <div class="pain-grid fade-up d2">${pains.map((p: any) => {
          const title = typeof p === 'string' ? p : (p.title || p.name || p.issue || 'Pain point');
          const desc  = typeof p === 'object' ? (p.description || p.summary || '') : '';
          return `<div class="pain-card"><div class="pain-title">${esc(title)}</div>${desc ? `<div class="pain-desc">${esc(desc)}</div>` : ''}</div>`;
        }).join('')}</div>` : '';

  // Leaderboard
  const lbRowsHtml = recs.map((rec: any, i: number) => {
    const rank = rec.rank || i + 1;
    const score = rec.rice_score || 0;
    const w = maxScore > 0 ? Math.min(Math.round(score / maxScore * 100), 100) : 0;
    const col = barColor(rank);
    return `<div class="lb-row">
      <div class="lb-row-top"><span class="lb-name">${esc(rec.feature)}</span><span class="lb-score" style="color:${col}">${score}</span></div>
      <div class="bar-track"><div class="bar-fill" style="width:${w}%;background:${col}"></div></div>
    </div>`;
  }).join('');

  // Rec cards
  const recCardsHtml = recs.map((rec: any, i: number) => {
    const rank    = rec.rank || i + 1;
    const rankCls = rank <= 3 ? `rank-${rank}` : 'rank-n';
    const pCls    = priorityCls(rec.priority);
    const score   = rec.rice_score || 0;
    const w       = maxScore > 0 ? Math.min(Math.round(score / maxScore * 100), 100) : 0;
    const col     = barColor(rank);
    const riceBoxes = ['Reach', 'Impact', 'Confidence', 'Effort'].map((label, li) => {
      const keys = ['reach', 'impact', 'confidence', 'effort'];
      let val: any = rec[keys[li]] !== undefined ? rec[keys[li]] : '—';
      if (label === 'Confidence' && typeof val === 'number') val = `${val}%`;
      return `<div class="rice-box"><div class="rice-val">${esc(String(val))}</div><div class="rice-lbl">${label}</div></div>`;
    }).join('');
    return `<div class="rec-card" id="rec-card-${i}" onclick="toggleRec(${i})">
      <div class="rec-card-head">
        <div class="rec-card-top">
          <div class="rec-card-left">
            <div class="rank-badge ${rankCls}">${rank}</div>
            <span class="rec-feature">${esc(rec.feature)}</span>
            ${rec.priority ? `<span class="badge ${pCls}">${esc(rec.priority)}</span>` : ''}
          </div>
          <div class="rec-right">
            <span class="rice-chip">${score} RICE</span>
            <span class="chevron" id="rec-chev-${i}">▼</span>
          </div>
        </div>
        ${rec.description ? `<div class="rec-desc">${esc(rec.description)}</div>` : ''}
        ${rec.reasoning   ? `<div class="rec-meta">${esc(rec.reasoning)}${rec.estimated_time ? ' · ' + esc(rec.estimated_time) : ''}</div>` : ''}
        <div class="bar-track"><div class="bar-fill" style="width:${w}%;background:${col}"></div></div>
      </div>
      <div class="rec-body" id="rec-body-${i}">
        <div class="rice-metrics">${riceBoxes}</div>
        ${rec.success_metrics?.length ? `<div class="rec-detail-row"><strong>Success metrics:</strong> ${esc(rec.success_metrics.join(' · '))}</div>` : ''}
        ${rec.team_needed?.length     ? `<div class="rec-detail-row"><strong>Team needed:</strong> ${esc(rec.team_needed.join(', '))}</div>` : ''}
      </div>
    </div>`;
  }).join('');

  const recsHtml = recs.length
    ? `<div class="section-head fade-up d3">
        <div class="section-icon si-accent"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div>
        <div><div class="section-title">Top Recommendations</div><div class="section-desc">RICE-scored feature prioritisation grounded in customer data</div></div>
       </div>
       <div class="leaderboard fade-up d3">
         <div class="leaderboard-head">
           <div class="leaderboard-label">RICE Leaderboard</div>
           <div style="font-size:12px;color:#9898B8">${recs.length} features ranked · top score ${maxScore}</div>
         </div>
         <div class="leaderboard-body">${lbRowsHtml}</div>
       </div>
       <div class="rec-cards fade-up d4">${recCardsHtml}</div>` : '';

  // Roadmap
  let roadmapHtml = '';
  if (roadmap) {
    const lanes = [
      { cls: 'lane-now',   label: 'Now',  items: roadmap.now   || roadmap.immediate  || [] },
      { cls: 'lane-next',  label: 'Next', items: roadmap.next  || roadmap.short_term || [] },
      { cls: 'lane-later', label: 'Later',items: roadmap.later || roadmap.long_term  || [] },
    ].filter(l => l.items.length > 0);
    if (lanes.length) {
      const lanesHtml = lanes.map(lane => {
        const itemsHtml = lane.items.map((item: any) => {
          const title = typeof item === 'string' ? item : (item.feature || item.title || item.name || '');
          const sub   = typeof item === 'object'  ? (item.description || item.rationale || '') : '';
          return `<div class="lane-item"><div class="lane-bullet"></div>
            <div><div class="lane-item-title">${esc(title)}</div>${sub ? `<div class="lane-item-sub">${esc(sub)}</div>` : ''}</div>
          </div>`;
        }).join('');
        return `<div class="lane-card ${lane.cls}"><div class="lane-head">${lane.label}</div><div class="lane-body">${itemsHtml}</div></div>`;
      }).join('');
      roadmapHtml = `<div class="section-head fade-up d5">
        <div class="section-icon si-green"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg></div>
        <div><div class="section-title">Product Roadmap</div><div class="section-desc">Phased execution plan across Now / Next / Later</div></div>
       </div>
       <div class="roadmap-lanes fade-up d5">${lanesHtml}</div>`;
    }
  }

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${esc(analysis.name)} · ProdAI</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" media="print" onload="this.media='all'">
  <noscript><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap"></noscript>
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    :root{
      --bg:#F4F5F9;--surface:#FFFFFF;--raised:#F0F1F6;
      --accent:#5B4CF5;--accent-d:rgba(91,76,245,0.10);--accent-b:rgba(91,76,245,0.22);
      --green:#059669;--green-d:rgba(5,150,105,0.10);
      --amber:#D97706;--amber-d:rgba(217,119,6,0.10);
      --red:#DC2626;--cyan:#0891B2;--purple:#7C3AED;
      --t1:#1C1C3C;--t2:#525270;--t3:#9898B8;
      --border:rgba(30,30,80,0.09);--border-s:rgba(30,30,80,0.14);
      --shadow-sm:0 1px 4px rgba(0,0,0,0.07),0 0 0 1px rgba(0,0,0,0.04);
      --shadow-md:0 4px 16px rgba(0,0,0,0.09),0 0 0 1px rgba(0,0,0,0.04);
      --r-sm:6px;--r-md:10px;--r-lg:14px;--r-xl:18px;
    }
    html{font-family:'Inter',system-ui,sans-serif;background:var(--bg);color:var(--t1);-webkit-font-smoothing:antialiased}
    body{min-height:100vh}
    .nav{position:sticky;top:0;z-index:100;background:rgba(255,255,255,0.88);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border-bottom:1px solid var(--border);padding:0 32px;height:56px;display:flex;align-items:center;justify-content:space-between}
    .nav-brand{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700;color:var(--t1);text-decoration:none}
    .nav-logo{width:28px;height:28px;border-radius:8px;background:linear-gradient(135deg,var(--accent) 0%,#7C70F7 100%);display:flex;align-items:center;justify-content:center;color:#fff}
    .nav-right{display:flex;align-items:center;gap:10px}
    .chip{display:inline-flex;align-items:center;gap:5px;padding:4px 12px;border-radius:100px;font-size:12px;font-weight:600;border:1px solid}
    .chip-accent{color:var(--accent);background:var(--accent-d);border-color:var(--accent-b)}
    .chip-green{color:var(--green);background:var(--green-d);border-color:rgba(5,150,105,0.22)}
    .chip-dot{width:6px;height:6px;border-radius:50%;background:currentColor}
    .btn-copy{display:inline-flex;align-items:center;gap:7px;padding:7px 16px;border-radius:8px;font-size:13px;font-weight:600;background:var(--accent);color:#fff;border:none;cursor:pointer;transition:background 0.18s,transform 0.12s;outline:none}
    .btn-copy:hover{background:#4A3CE5;transform:translateY(-1px)}.btn-copy:active{transform:translateY(0)}.btn-copy.copied{background:var(--green)}
    .hero{background:linear-gradient(135deg,#1C1C3C 0%,#2D2B6E 50%,#3D2B8F 100%);padding:72px 32px 56px;text-align:center;position:relative;overflow:hidden}
    .hero::before{content:'';position:absolute;inset:0;background:radial-gradient(ellipse 70% 60% at 50% 120%,rgba(91,76,245,0.35) 0%,transparent 70%);pointer-events:none}
    .hero-eyebrow{display:inline-flex;align-items:center;gap:8px;background:rgba(255,255,255,0.10);border:1px solid rgba(255,255,255,0.16);border-radius:100px;padding:5px 14px;margin-bottom:22px;font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:rgba(255,255,255,0.75)}
    .hero-eyebrow-dot{width:6px;height:6px;border-radius:50%;background:#7C70F7}
    .hero-title{font-size:clamp(26px,4vw,40px);font-weight:800;color:#fff;letter-spacing:-0.03em;line-height:1.15;margin-bottom:14px;position:relative}
    .hero-sub{font-size:15px;color:rgba(255,255,255,0.58);margin-bottom:36px;line-height:1.6}
    .hero-meta{display:inline-flex;align-items:center;gap:24px;flex-wrap:wrap;justify-content:center}
    .hero-meta-item{display:flex;align-items:center;gap:7px;font-size:13px;color:rgba(255,255,255,0.65)}
    .hero-meta-item svg{opacity:0.7}
    .hero-meta-val{font-weight:700;color:rgba(255,255,255,0.92)}
    .stats-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:1px;background:var(--border);border-bottom:1px solid var(--border)}
    .stat-cell{background:var(--surface);padding:24px 28px;display:flex;flex-direction:column;gap:4px}
    .stat-label{font-size:11px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;color:var(--t3)}
    .stat-val{font-size:28px;font-weight:800;color:var(--t1);letter-spacing:-0.04em;line-height:1}
    .stat-sub{font-size:12px;color:var(--t2);margin-top:2px}
    .content{max-width:900px;margin:0 auto;padding:48px 32px 96px}
    .section-head{display:flex;align-items:center;gap:12px;margin-bottom:20px;margin-top:48px}
    .section-head:first-child{margin-top:0}
    .section-icon{width:36px;height:36px;border-radius:10px;flex-shrink:0;display:flex;align-items:center;justify-content:center}
    .si-purple{background:rgba(124,58,237,0.10);color:var(--purple)}.si-accent{background:var(--accent-d);color:var(--accent)}
    .si-green{background:var(--green-d);color:var(--green)}.si-amber{background:var(--amber-d);color:var(--amber)}.si-cyan{background:rgba(8,145,178,0.10);color:var(--cyan)}
    .section-title{font-size:17px;font-weight:700;color:var(--t1)}.section-desc{font-size:13px;color:var(--t2);margin-top:2px}
    .summary-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-xl);padding:28px 32px;box-shadow:var(--shadow-sm);line-height:1.75;font-size:14.5px;color:var(--t2);position:relative;overflow:hidden}
    .summary-card::before{content:'';position:absolute;left:0;top:0;bottom:0;width:4px;background:linear-gradient(to bottom,var(--accent),var(--purple));border-radius:4px 0 0 4px}
    .themes-grid{display:flex;flex-wrap:wrap;gap:8px;margin-top:4px}
    .theme-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:100px;font-size:12.5px;font-weight:600;background:var(--accent-d);color:var(--accent);border:1px solid var(--accent-b)}
    .theme-pill-dot{width:7px;height:7px;border-radius:50%;background:var(--accent)}
    .leaderboard{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-xl);overflow:hidden;box-shadow:var(--shadow-sm);margin-bottom:16px}
    .leaderboard-head{padding:16px 22px;border-bottom:1px solid var(--border);background:var(--raised);display:flex;align-items:center;justify-content:space-between}
    .leaderboard-label{font-size:11px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--accent)}
    .leaderboard-body{padding:18px 22px;display:flex;flex-direction:column;gap:14px}
    .lb-row{display:flex;flex-direction:column;gap:6px}
    .lb-row-top{display:flex;align-items:center;justify-content:space-between}
    .lb-name{font-size:13px;font-weight:600;color:var(--t2)}.lb-score{font-size:13px;font-weight:700}
    .bar-track{height:6px;background:var(--raised);border-radius:100px;overflow:hidden}
    .bar-fill{height:100%;border-radius:100px;animation:growBar 0.8s cubic-bezier(0.22,1,0.36,1) forwards;transform-origin:left}
    @keyframes growBar{from{width:0 !important}}
    .rec-cards{display:flex;flex-direction:column;gap:10px}
    .rec-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);overflow:hidden;box-shadow:var(--shadow-sm);cursor:pointer;transition:box-shadow 0.18s,border-color 0.18s}
    .rec-card:hover{box-shadow:var(--shadow-md);border-color:var(--accent-b)}
    .rec-card-head{padding:18px 22px}
    .rec-card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px;margin-bottom:10px}
    .rec-card-left{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
    .rank-badge{width:30px;height:30px;border-radius:9px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800}
    .rank-1{background:linear-gradient(135deg,#5B4CF5,#7C70F7);color:#fff}
    .rank-2{background:linear-gradient(135deg,#059669,#34D399);color:#fff}
    .rank-3{background:linear-gradient(135deg,#D97706,#FBBF24);color:#fff}
    .rank-n{background:var(--raised);color:var(--t3)}
    .rec-feature{font-size:15px;font-weight:700;color:var(--t1)}
    .rec-right{display:flex;align-items:center;gap:8px;flex-shrink:0}
    .rice-chip{font-size:11.5px;font-weight:700;background:var(--accent-d);color:var(--accent);border:1px solid var(--accent-b);padding:3px 11px;border-radius:100px}
    .chevron{font-size:10px;color:var(--t3);transition:transform 0.22s;display:inline-block}.chevron.open{transform:rotate(180deg)}
    .badge{display:inline-flex;align-items:center;padding:3px 9px;border-radius:100px;font-size:11px;font-weight:700;border:1px solid}
    .b-critical{background:rgba(220,38,38,0.10);color:var(--red);border-color:rgba(220,38,38,0.22)}
    .b-high{background:rgba(217,119,6,0.10);color:var(--amber);border-color:rgba(217,119,6,0.22)}
    .b-medium{background:rgba(8,145,178,0.10);color:var(--cyan);border-color:rgba(8,145,178,0.22)}
    .b-low{background:rgba(5,150,105,0.10);color:var(--green);border-color:rgba(5,150,105,0.22)}
    .rec-desc{font-size:13.5px;color:var(--t2);line-height:1.65;margin-bottom:12px}
    .rec-meta{font-size:12px;color:var(--t3);margin-bottom:10px}
    .rec-body{display:none;border-top:1px solid var(--border);padding:18px 22px;background:var(--raised)}
    .rec-body.open{display:block}
    .rice-metrics{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-bottom:16px}
    .rice-box{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);padding:12px;text-align:center}
    .rice-val{font-size:22px;font-weight:800;color:var(--accent);letter-spacing:-0.04em}
    .rice-lbl{font-size:10px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:var(--t3);margin-top:4px}
    .rec-detail-row{font-size:12.5px;color:var(--t2);margin-top:8px;line-height:1.6}
    .rec-detail-row strong{color:var(--t1)}
    .roadmap-lanes{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:16px}
    .lane-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);overflow:hidden;box-shadow:var(--shadow-sm)}
    .lane-head{padding:14px 18px;font-size:12px;font-weight:700;letter-spacing:0.07em;text-transform:uppercase;border-bottom:1px solid var(--border)}
    .lane-now  .lane-head{background:rgba(91,76,245,0.07);color:var(--accent)}
    .lane-next .lane-head{background:rgba(8,145,178,0.07);color:var(--cyan)}
    .lane-later .lane-head{background:rgba(5,150,105,0.07);color:var(--green)}
    .lane-body{padding:14px 18px;display:flex;flex-direction:column;gap:10px}
    .lane-item{display:flex;align-items:flex-start;gap:10px}
    .lane-bullet{width:8px;height:8px;border-radius:50%;margin-top:5px;flex-shrink:0}
    .lane-now  .lane-bullet{background:var(--accent)}.lane-next .lane-bullet{background:var(--cyan)}.lane-later .lane-bullet{background:var(--green)}
    .lane-item-title{font-size:13px;font-weight:600;color:var(--t1);margin-bottom:2px}
    .lane-item-sub{font-size:11.5px;color:var(--t3);line-height:1.45}
    .pain-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
    .pain-card{background:var(--surface);border:1px solid var(--border);border-radius:var(--r-lg);padding:18px 20px;box-shadow:var(--shadow-sm);border-left:3px solid}
    .pain-card:nth-child(3n+1){border-left-color:var(--accent)}.pain-card:nth-child(3n+2){border-left-color:var(--green)}.pain-card:nth-child(3n){border-left-color:var(--amber)}
    .pain-title{font-size:13.5px;font-weight:700;color:var(--t1);margin-bottom:6px}
    .pain-desc{font-size:12.5px;color:var(--t2);line-height:1.6}
    .footer{border-top:1px solid var(--border);background:var(--surface);padding:28px 32px;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px}
    .footer-brand{font-size:13px;font-weight:700;color:var(--t3)}.footer-brand span{color:var(--accent)}
    .footer-meta{font-size:12px;color:var(--t3)}
    .fade-up{opacity:0;transform:translateY(16px);animation:fadeUp 0.5s cubic-bezier(0.22,1,0.36,1) forwards}
    @keyframes fadeUp{to{opacity:1;transform:translateY(0)}}
    .d1{animation-delay:.05s}.d2{animation-delay:.12s}.d3{animation-delay:.19s}.d4{animation-delay:.26s}.d5{animation-delay:.33s}
    @media(max-width:600px){
      .nav{padding:0 16px}.hero{padding:48px 16px 40px}.content{padding:32px 16px 64px}
      .rice-metrics{grid-template-columns:repeat(2,1fr)}.nav-right .btn-copy span{display:none}.stat-val{font-size:22px}
    }
  </style>
</head>
<body>
  <nav class="nav">
    <div class="nav-brand">
      <div class="nav-logo">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg>
      </div>
      ProdAI
    </div>
    <div class="nav-right">
      <div class="chip chip-accent"><div class="chip-dot"></div>${viewCount} view${viewCount !== 1 ? 's' : ''}</div>
      <div class="chip chip-green">Expires ${fmtDate(expiresAt)}</div>
      <button class="btn-copy" id="copy-btn" onclick="copyLink()">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
        <span>Copy link</span>
      </button>
    </div>
  </nav>

  <div class="hero">
    <div class="hero-eyebrow"><div class="hero-eyebrow-dot"></div>Shared Analysis Report</div>
    <h1 class="hero-title">${esc(analysis.name || 'Untitled Analysis')}</h1>
    <p class="hero-sub">${analysisType ? esc(analysisType) + ' Analysis' : 'Product Analysis'}</p>
    <div class="hero-meta">
      <div class="hero-meta-item">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
        Analysed <span class="hero-meta-val">${fmtDate(analysis.createdAt)}</span>
      </div>
      <div class="hero-meta-item">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>
        <span class="hero-meta-val">${viewCount}</span> view${viewCount !== 1 ? 's' : ''}
      </div>
      <div class="hero-meta-item">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>
        Expires <span class="hero-meta-val">${fmtDate(expiresAt)}</span>
      </div>
    </div>
  </div>

  <div class="stats-row">${statsHtml}</div>

  <div class="content">
    ${summaryHtml}
    ${themesHtml}
    ${painsHtml}
    ${recsHtml}
    ${roadmapHtml}
  </div>

  <footer class="footer">
    <div class="footer-brand">Powered by <span>ProdAI</span></div>
    <div class="footer-meta">Report ID: ${esc(token.slice(0, 8))}… · Generated ${fmtDate(analysis.createdAt)}</div>
  </footer>

  <script>
    window.toggleRec = function(i) {
      var body = document.getElementById('rec-body-' + i);
      var chev = document.getElementById('rec-chev-' + i);
      var card = document.getElementById('rec-card-' + i);
      if (!body) return;
      var open = body.classList.contains('open');
      body.classList.toggle('open', !open);
      if (chev) chev.classList.toggle('open', !open);
      if (card) card.style.borderColor = !open ? 'rgba(91,76,245,0.30)' : '';
    };
    window.copyLink = function() {
      navigator.clipboard.writeText(window.location.href).then(function() {
        var btn = document.getElementById('copy-btn');
        if (!btn) return;
        btn.classList.add('copied');
        btn.querySelector('span').textContent = 'Copied!';
        setTimeout(function() { btn.classList.remove('copied'); btn.querySelector('span').textContent = 'Copy link'; }, 2200);
      });
    };
  </script>
</body>
</html>`;
}

function buildErrorPage(title: string, message: string): string {
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)} · ProdAI</title>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" media="print" onload="this.media='all'">
<style>*{box-sizing:border-box;margin:0;padding:0}html{font-family:'Inter',system-ui,sans-serif;background:#F4F5F9;color:#1C1C3C;-webkit-font-smoothing:antialiased}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:32px;text-align:center}
.card{background:#fff;border:1px solid rgba(30,30,80,0.09);border-radius:18px;padding:48px 40px;max-width:420px;box-shadow:0 4px 16px rgba(0,0,0,0.08)}
.icon{font-size:48px;margin-bottom:20px}.title{font-size:22px;font-weight:700;margin-bottom:10px}
.msg{font-size:14px;color:#525270;line-height:1.65}
.brand{margin-top:28px;font-size:12px;color:#9898B8;font-weight:600}.brand span{color:#5B4CF5}
</style></head><body>
<div class="card"><div class="icon">🔒</div><div class="title">${esc(title)}</div><div class="msg">${esc(message)}</div>
<div class="brand">Powered by <span>ProdAI</span></div></div>
</body></html>`;
}

// Public share page — server-side rendered, zero client fetch
app.get('/share/:token', async (req, res) => {
  const token = req.params.token.replace(/[^a-zA-Z0-9]/g, '');
  try {
    const { data: shareLink, error } = await supabase
      .from('share_links')
      .select(`id, token, expires_at, view_count,
        analyses:analysis_id (id, name, analysis_type, result, recommendations, roadmap, created_at)`)
      .eq('token', token)
      .single();

    if (error || !shareLink) {
      return res.status(404).send(buildErrorPage('Analysis not found', 'This share link is invalid or has been deleted.'));
    }
    if (new Date() > new Date(shareLink.expires_at)) {
      return res.status(410).send(buildErrorPage('This link has expired', 'This shared analysis link has expired. Ask the owner to create a new one.'));
    }

    // Increment view count in background — don't await so it doesn't delay the response
    supabase.from('share_links').update({ view_count: shareLink.view_count + 1 }).eq('id', shareLink.id).then(() => {});

    const a = shareLink.analyses as Record<string, any>;
    const analysis = {
      id: a.id,
      name: a.name,
      analysisType: a.analysis_type,
      result:          typeof a.result          === 'string' ? JSON.parse(a.result)          : (a.result          || {}),
      recommendations: typeof a.recommendations === 'string' ? JSON.parse(a.recommendations) : (a.recommendations || []),
      roadmap:         typeof a.roadmap         === 'string' ? JSON.parse(a.roadmap)         : (a.roadmap         || null),
      createdAt: a.created_at,
    };

    return res.send(buildSharePage(analysis, shareLink.view_count + 1, shareLink.expires_at, token));
  } catch (err) {
    console.error('Share page error:', err);
    return res.status(500).send(buildErrorPage('Something went wrong', 'An unexpected error occurred. Please try again later.'));
  }
});


// ── Admin dashboard helpers ───────────────────────────────────────────────────

function getAdminCookie(req: Request): string | undefined {
  for (const part of (req.headers.cookie ?? '').split(';')) {
    const eq = part.trim().indexOf('=');
    if (eq < 0) continue;
    const k = part.trim().slice(0, eq);
    const v = part.trim().slice(eq + 1);
    if (k === 'admin_session') return decodeURIComponent(v);
  }
  return undefined;
}

function isAdminAuthed(req: Request): boolean {
  const secret = process.env.ADMIN_SECRET;
  return !!secret && getAdminCookie(req) === secret;
}

function buildAdminLogin(error?: string): string {
  return `<!DOCTYPE html><html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>ProdAI Admin</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&display=swap" media="print" onload="this.media='all'">
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    html{font-family:'Inter',system-ui,sans-serif;background:#F4F5F9;color:#1C1C3C;-webkit-font-smoothing:antialiased}
    body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px}
    .card{background:#fff;border:1px solid rgba(30,30,80,0.09);border-radius:20px;padding:48px 40px;width:100%;max-width:400px;box-shadow:0 8px 32px rgba(0,0,0,0.08)}
    .logo{width:48px;height:48px;border-radius:14px;background:linear-gradient(135deg,#5B4CF5,#7C70F7);display:flex;align-items:center;justify-content:center;margin:0 auto 20px}
    h1{font-size:22px;font-weight:800;text-align:center;margin-bottom:6px}
    .sub{font-size:13px;color:#9898B8;text-align:center;margin-bottom:32px}
    label{display:block;font-size:11px;font-weight:700;color:#525270;margin-bottom:6px;letter-spacing:0.05em;text-transform:uppercase}
    input[type=password]{width:100%;padding:12px 14px;border:1.5px solid rgba(30,30,80,0.14);border-radius:10px;font-size:14px;font-family:inherit;outline:none;transition:border-color 0.15s;background:#fff}
    input[type=password]:focus{border-color:#5B4CF5}
    .btn{width:100%;margin-top:20px;padding:13px;border:none;border-radius:10px;background:#5B4CF5;color:#fff;font-size:14px;font-weight:700;font-family:inherit;cursor:pointer;transition:background 0.15s}
    .btn:hover{background:#4A3CE5}
    .err{margin-top:14px;padding:10px 14px;background:rgba(220,38,38,0.08);border:1px solid rgba(220,38,38,0.18);border-radius:8px;font-size:13px;color:#DC2626;text-align:center}
  </style>
</head>
<body>
  <div class="card">
    <div class="logo"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></div>
    <h1>ProdAI Admin</h1>
    <p class="sub">Founder-only access. Enter your password.</p>
    <form method="POST" action="/admin/login">
      <label for="pw">Password</label>
      <input type="password" id="pw" name="password" placeholder="••••••••" autofocus autocomplete="current-password">
      <button type="submit" class="btn">Enter Dashboard →</button>
      ${error ? `<div class="err">${esc(error)}</div>` : ''}
    </form>
  </div>
</body></html>`;
}

interface AdminMetrics {
  totalUsers: number;
  totalAnalyses: number;
  analysesByType: Record<string, number>;
  jiraConnectedUsers: number;
  repeatUsers: number;
  totalShareViews: number;
  generatedAt: string;
}

function buildAdminDashboard(m: AdminMetrics): string {
  function fmtType(t: string): string {
    return t.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  }
  const typeEntries = Object.entries(m.analysesByType).sort((a, b) => b[1] - a[1]);
  const maxCount = typeEntries.length ? typeEntries[0][1] : 1;
  const typeRowsHtml = typeEntries.map(([type, count]) => {
    const w = Math.round((count / maxCount) * 100);
    return `<div class="type-row">
      <div class="type-lbl">${esc(fmtType(type))}</div>
      <div class="type-bar-wrap"><div class="type-bar" style="width:${w}%"></div></div>
      <div class="type-cnt">${count}</div>
    </div>`;
  }).join('');

  const stats = [
    { label: 'Total Users',   value: m.totalUsers,          sub: 'signed up',      color: '#5B4CF5', icon: '👥' },
    { label: 'Analyses Run',  value: m.totalAnalyses,        sub: 'total saved',    color: '#059669', icon: '🔍' },
    { label: 'Repeat Users',  value: m.repeatUsers,          sub: '> 1 analysis',   color: '#D97706', icon: '🔁' },
    { label: 'Jira Users',    value: m.jiraConnectedUsers,   sub: 'connected',      color: '#0891B2', icon: '🎫' },
    { label: 'Share Views',   value: m.totalShareViews,      sub: 'total opens',    color: '#7C3AED', icon: '👁️' },
  ];

  const cardsHtml = stats.map(s => `
    <div class="stat-card">
      <div class="stat-icon" style="background:${s.color}1a">${s.icon}</div>
      <div class="stat-val">${s.value}</div>
      <div class="stat-label">${s.label}</div>
      <div class="stat-sub">${s.sub}</div>
    </div>`).join('');

  const refreshedAt = new Date(m.generatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return `<!DOCTYPE html><html lang="en">
<head>
  <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <meta http-equiv="refresh" content="60">
  <title>ProdAI Admin Dashboard</title>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&display=swap" media="print" onload="this.media='all'">
  <style>
    *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
    :root{--accent:#5B4CF5;--bg:#F4F5F9;--surface:#fff;--t1:#1C1C3C;--t2:#525270;--t3:#9898B8;--border:rgba(30,30,80,0.09)}
    html{font-family:'Inter',system-ui,sans-serif;background:var(--bg);color:var(--t1);-webkit-font-smoothing:antialiased}
    .nav{position:sticky;top:0;z-index:10;background:rgba(255,255,255,0.92);backdrop-filter:blur(12px);border-bottom:1px solid var(--border);height:56px;padding:0 32px;display:flex;align-items:center;justify-content:space-between}
    .nav-l{display:flex;align-items:center;gap:10px}
    .nav-logo{width:30px;height:30px;border-radius:9px;background:linear-gradient(135deg,#5B4CF5,#7C70F7);display:flex;align-items:center;justify-content:center}
    .nav-title{font-size:15px;font-weight:800}
    .nav-badge{font-size:11px;font-weight:700;background:rgba(91,76,245,0.10);color:var(--accent);border:1px solid rgba(91,76,245,0.20);padding:3px 10px;border-radius:100px}
    .nav-r{display:flex;align-items:center;gap:12px}
    .refresh-txt{font-size:12px;color:var(--t3)}
    .logout-btn{padding:7px 16px;border-radius:8px;border:1.5px solid var(--border);background:var(--surface);font-size:13px;font-weight:600;color:var(--t2);cursor:pointer;font-family:inherit;transition:border-color 0.15s,color 0.15s}
    .logout-btn:hover{border-color:#DC2626;color:#DC2626}
    .page{max-width:960px;margin:0 auto;padding:40px 32px 80px}
    .sec-title{font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:var(--t3);margin-bottom:16px;margin-top:36px}
    .sec-title:first-child{margin-top:0}
    .stats-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:14px}
    .stat-card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:22px 20px;display:flex;flex-direction:column;gap:5px;box-shadow:0 1px 4px rgba(0,0,0,0.05)}
    .stat-icon{width:38px;height:38px;border-radius:10px;display:flex;align-items:center;justify-content:center;font-size:18px;margin-bottom:4px}
    .stat-val{font-size:34px;font-weight:800;letter-spacing:-0.04em;color:var(--t1);line-height:1}
    .stat-label{font-size:13px;font-weight:600;color:var(--t2)}
    .stat-sub{font-size:11px;color:var(--t3)}
    .card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:24px 28px;box-shadow:0 1px 4px rgba(0,0,0,0.05)}
    .type-row{display:grid;grid-template-columns:180px 1fr 44px;align-items:center;gap:16px;padding:10px 0;border-bottom:1px solid var(--border)}
    .type-row:last-child{border-bottom:none}
    .type-lbl{font-size:13px;font-weight:600;color:var(--t2)}
    .type-bar-wrap{height:8px;background:var(--bg);border-radius:100px;overflow:hidden}
    .type-bar{height:100%;background:var(--accent);border-radius:100px}
    .type-cnt{font-size:14px;font-weight:700;color:var(--t1);text-align:right}
    .empty{font-size:13px;color:var(--t3);padding:8px 0}
    @media(max-width:600px){.page{padding:24px 16px 48px}.nav{padding:0 16px}.stats-grid{grid-template-columns:repeat(2,1fr)}.type-row{grid-template-columns:120px 1fr 36px}.refresh-txt{display:none}}
  </style>
</head>
<body>
  <nav class="nav">
    <div class="nav-l">
      <div class="nav-logo"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg></div>
      <span class="nav-title">ProdAI Admin</span>
      <span class="nav-badge">Founder Only</span>
    </div>
    <div class="nav-r">
      <span class="refresh-txt">Updated ${refreshedAt} · auto-refreshes every 60s</span>
      <form method="POST" action="/admin/logout" style="margin:0">
        <button type="submit" class="logout-btn">Log out</button>
      </form>
    </div>
  </nav>

  <div class="page">
    <div class="sec-title">Overview</div>
    <div class="stats-grid">${cardsHtml}</div>

    <div class="sec-title">Analyses by Type</div>
    <div class="card">
      ${typeRowsHtml || '<div class="empty">No analyses saved yet.</div>'}
    </div>
  </div>
</body></html>`;
}

async function fetchAdminMetrics(): Promise<AdminMetrics> {
  const [usersRes, analysesCountRes, jiraRes, analysesRes, sharesRes] = await Promise.all([
    supabase.from('users').select('*', { count: 'exact', head: true }),
    supabase.from('analyses').select('*', { count: 'exact', head: true }),
    supabase.from('jira_connections').select('*', { count: 'exact', head: true }),
    supabase.from('analyses').select('user_id, analysis_type'),
    supabase.from('share_links').select('view_count'),
  ]);

  const analyses = analysesRes.data ?? [];

  const userIdCounts = analyses.reduce<Record<string, number>>((acc, a) => {
    acc[a.user_id] = (acc[a.user_id] ?? 0) + 1;
    return acc;
  }, {});
  const repeatUsers = Object.values(userIdCounts).filter(c => c > 1).length;

  const analysesByType = analyses.reduce<Record<string, number>>((acc, a) => {
    const t = a.analysis_type ?? 'unknown';
    acc[t] = (acc[t] ?? 0) + 1;
    return acc;
  }, {});

  const totalShareViews = (sharesRes.data ?? []).reduce((sum, s) => sum + (s.view_count ?? 0), 0);

  return {
    totalUsers: usersRes.count ?? 0,
    totalAnalyses: analysesCountRes.count ?? 0,
    analysesByType,
    jiraConnectedUsers: jiraRes.count ?? 0,
    repeatUsers,
    totalShareViews,
    generatedAt: new Date().toISOString(),
  };
}

// ── Admin routes ──────────────────────────────────────────────────────────────

app.get('/admin', (req: Request, res: Response) => {
  return res.redirect(isAdminAuthed(req) ? '/admin/dashboard' : '/admin/login');
});

app.get('/admin/login', (req: Request, res: Response) => {
  if (isAdminAuthed(req)) return res.redirect('/admin/dashboard');
  return res.send(buildAdminLogin());
});

app.post('/admin/login', express.urlencoded({ extended: false }), (req: Request, res: Response) => {
  const { password } = req.body as { password: string };
  const secret = process.env.ADMIN_SECRET;
  if (!secret || password !== secret) {
    return res.status(401).send(buildAdminLogin('Wrong password. Try again.'));
  }
  res.setHeader('Set-Cookie', `admin_session=${encodeURIComponent(secret)}; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=86400`);
  return res.redirect('/admin/dashboard');
});

app.post('/admin/logout', (_req: Request, res: Response) => {
  res.setHeader('Set-Cookie', 'admin_session=; HttpOnly; Path=/admin; SameSite=Strict; Max-Age=0');
  return res.redirect('/admin/login');
});

app.get('/admin/dashboard', async (req: Request, res: Response) => {
  if (!isAdminAuthed(req)) return res.redirect('/admin/login');
  try {
    const metrics = await fetchAdminMetrics();
    return res.send(buildAdminDashboard(metrics));
  } catch (err) {
    log('ERROR', 'admin_dashboard_error', { err: String(err) });
    return res.status(500).send('Failed to load metrics. Check server logs.');
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
  console.log(`Health check: http://localhost:${PORT}/health`);
});

export default app;
