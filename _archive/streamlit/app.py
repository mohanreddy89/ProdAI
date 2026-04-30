import streamlit as st
import requests
import json
import os
from datetime import datetime
from typing import Optional, List, Dict, Any

# ─────────────────────────────────────────────
#  CONFIG & CONSTANTS
# ─────────────────────────────────────────────
BACKEND_URL = os.getenv("BACKEND_URL", "http://localhost:3001")
CEREBRAS_API_URL = "https://api.cerebras.ai/v1/chat/completions"

COLORS = {
    "primary":   "#6366f1",   # indigo-500
    "primary_d": "#4f46e5",   # indigo-600
    "secondary": "#8b5cf6",   # violet-500
    "accent":    "#06b6d4",   # cyan-500
    "success":   "#10b981",   # emerald-500
    "warning":   "#f59e0b",   # amber-500
    "danger":    "#ef4444",   # red-500
    "dark":      "#0f172a",   # slate-900
    "dark2":     "#1e293b",   # slate-800
    "surface":   "#f8fafc",   # slate-50
    "card":      "#ffffff",
    "border":    "#e2e8f0",   # slate-200
    "border2":   "#cbd5e1",   # slate-300
    "text":      "#0f172a",   # slate-900
    "text2":     "#475569",   # slate-600
    "text3":     "#94a3b8",   # slate-400
}

ANALYSIS_TYPES = {
    "feature_requests": "Feature Requests Analysis",
    "pain_points": "Pain Points Analysis",
    "comprehensive": "Comprehensive Analysis",
}

# ─────────────────────────────────────────────
#  PAGE CONFIG
# ─────────────────────────────────────────────
st.set_page_config(
    page_title="Cursor for PM",
    page_icon="🚀",
    layout="wide",
    initial_sidebar_state="expanded",
)

# ─────────────────────────────────────────────
#  CUSTOM CSS  — World-class UI
# ─────────────────────────────────────────────
st.markdown(f"""
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">

<style>
/* ══════════════════════════════════════════════
   GLOBAL RESET & FONT
══════════════════════════════════════════════ */
*, *::before, *::after {{ box-sizing: border-box; }}

html, body, .stApp, [class*="css"] {{
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif !important;
}}

.stApp {{
  background: {COLORS['surface']};
  background-image:
    radial-gradient(ellipse 80% 50% at 50% -20%, rgba(99,102,241,0.08) 0%, transparent 60%);
  min-height: 100vh;
}}

/* Hide Streamlit default chrome */
#MainMenu, footer, header {{ visibility: hidden; }}
.block-container {{
  padding: 1.5rem 2.5rem 3rem !important;
  max-width: 1400px !important;
}}

/* ══════════════════════════════════════════════
   SIDEBAR
══════════════════════════════════════════════ */
div[data-testid="stSidebarContent"] {{
  background: {COLORS['dark']} !important;
  border-right: 1px solid rgba(255,255,255,0.06);
}}
div[data-testid="stSidebarContent"] *,
div[data-testid="stSidebarContent"] label,
div[data-testid="stSidebarContent"] p,
div[data-testid="stSidebarContent"] span,
div[data-testid="stSidebarContent"] div,
div[data-testid="stSidebarContent"] small {{
  color: #cbd5e1 !important;
  font-family: 'Inter', sans-serif !important;
}}
div[data-testid="stSidebarContent"] strong,
div[data-testid="stSidebarContent"] b {{
  color: #f1f5f9 !important;
}}
div[data-testid="stSidebarContent"] hr {{
  border: none;
  border-top: 1px solid rgba(255,255,255,0.08) !important;
  margin: 0.75rem 0 !important;
}}
div[data-testid="stSidebarContent"] input,
div[data-testid="stSidebarContent"] textarea {{
  background: rgba(255,255,255,0.07) !important;
  color: #f1f5f9 !important;
  border: 1px solid rgba(255,255,255,0.12) !important;
  border-radius: 8px !important;
}}
div[data-testid="stSidebarContent"] input:focus {{
  border-color: {COLORS['primary']} !important;
  box-shadow: 0 0 0 3px rgba(99,102,241,0.2) !important;
}}
div[data-testid="stSidebarContent"] .stButton > button {{
  background: rgba(99,102,241,0.15) !important;
  color: #a5b4fc !important;
  border: 1px solid rgba(99,102,241,0.3) !important;
  border-radius: 8px !important;
  font-weight: 500 !important;
  transition: all 0.15s ease !important;
}}
div[data-testid="stSidebarContent"] .stButton > button:hover {{
  background: rgba(99,102,241,0.25) !important;
  border-color: rgba(99,102,241,0.5) !important;
  transform: none !important;
}}

/* ══════════════════════════════════════════════
   TABS
══════════════════════════════════════════════ */
div[data-testid="stTabs"] > div:first-child {{
  background: white;
  border-radius: 12px 12px 0 0;
  border-bottom: 2px solid {COLORS['border']};
  padding: 0 0.5rem;
  gap: 0;
}}
button[data-baseweb="tab"] {{
  font-family: 'Inter', sans-serif !important;
  font-weight: 500 !important;
  font-size: 0.85rem !important;
  color: {COLORS['text2']} !important;
  padding: 0.75rem 1rem !important;
  border-radius: 0 !important;
  border-bottom: 2px solid transparent !important;
  margin-bottom: -2px !important;
  transition: all 0.15s ease !important;
}}
button[data-baseweb="tab"]:hover {{
  color: {COLORS['primary']} !important;
  background: rgba(99,102,241,0.04) !important;
}}
button[aria-selected="true"][data-baseweb="tab"] {{
  color: {COLORS['primary']} !important;
  border-bottom-color: {COLORS['primary']} !important;
  background: transparent !important;
  font-weight: 600 !important;
}}
div[data-testid="stTabsContent"] {{
  background: white;
  border-radius: 0 0 12px 12px;
  border: 1px solid {COLORS['border']};
  border-top: none;
  padding: 1.75rem !important;
}}

/* ══════════════════════════════════════════════
   BUTTONS
══════════════════════════════════════════════ */
.stButton > button {{
  font-family: 'Inter', sans-serif !important;
  font-weight: 600 !important;
  font-size: 0.875rem !important;
  border-radius: 9px !important;
  border: none !important;
  padding: 0.55rem 1.25rem !important;
  background: linear-gradient(135deg, {COLORS['primary']}, {COLORS['secondary']}) !important;
  color: white !important;
  box-shadow: 0 1px 3px rgba(99,102,241,0.3), 0 1px 2px rgba(0,0,0,0.06) !important;
  transition: all 0.15s ease !important;
  letter-spacing: -0.01em !important;
}}
.stButton > button:hover {{
  transform: translateY(-1px) !important;
  box-shadow: 0 4px 12px rgba(99,102,241,0.4), 0 2px 4px rgba(0,0,0,0.08) !important;
  opacity: 1 !important;
}}
.stButton > button:active {{
  transform: translateY(0) !important;
  box-shadow: 0 1px 3px rgba(99,102,241,0.3) !important;
}}
/* Secondary/danger buttons */
.stButton > button[kind="secondary"],
button[data-testid*="secondary"] {{
  background: white !important;
  color: {COLORS['text2']} !important;
  border: 1.5px solid {COLORS['border2']} !important;
  box-shadow: 0 1px 2px rgba(0,0,0,0.05) !important;
}}
.stButton > button[kind="secondary"]:hover {{
  border-color: {COLORS['primary']} !important;
  color: {COLORS['primary']} !important;
  box-shadow: 0 2px 6px rgba(99,102,241,0.15) !important;
}}

/* ══════════════════════════════════════════════
   FORM INPUTS
══════════════════════════════════════════════ */
.stTextInput > div > div > input,
.stTextArea > div > div > textarea,
.stSelectbox > div > div > div,
.stNumberInput > div > div > input {{
  font-family: 'Inter', sans-serif !important;
  font-size: 0.9rem !important;
  border: 1.5px solid {COLORS['border']} !important;
  border-radius: 9px !important;
  background: white !important;
  color: {COLORS['text']} !important;
  transition: border-color 0.15s ease, box-shadow 0.15s ease !important;
}}
.stTextInput > div > div > input:focus,
.stTextArea > div > div > textarea:focus {{
  border-color: {COLORS['primary']} !important;
  box-shadow: 0 0 0 3px rgba(99,102,241,0.12) !important;
}}
.stTextInput label, .stTextArea label, .stSelectbox label,
.stNumberInput label, .stSlider label, .stRadio label {{
  font-family: 'Inter', sans-serif !important;
  font-weight: 500 !important;
  font-size: 0.82rem !important;
  color: {COLORS['text2']} !important;
  text-transform: uppercase !important;
  letter-spacing: 0.05em !important;
}}
.stSelectbox > div > div > div {{
  border: 1.5px solid {COLORS['border']} !important;
  border-radius: 9px !important;
}}

/* ══════════════════════════════════════════════
   EXPANDERS
══════════════════════════════════════════════ */
details[data-testid="stExpander"] {{
  border: 1.5px solid {COLORS['border']} !important;
  border-radius: 10px !important;
  overflow: hidden !important;
  margin-bottom: 0.75rem !important;
  background: white !important;
}}
details[data-testid="stExpander"] summary {{
  font-family: 'Inter', sans-serif !important;
  font-weight: 600 !important;
  font-size: 0.88rem !important;
  color: {COLORS['text']} !important;
  padding: 0.9rem 1.1rem !important;
  background: white !important;
  border-radius: 10px !important;
}}
details[data-testid="stExpander"] summary:hover {{
  background: {COLORS['surface']} !important;
}}
details[data-testid="stExpander"][open] summary {{
  border-bottom: 1px solid {COLORS['border']} !important;
  border-radius: 10px 10px 0 0 !important;
}}

/* ══════════════════════════════════════════════
   METRICS
══════════════════════════════════════════════ */
div[data-testid="stMetric"] {{
  background: white !important;
  border: 1.5px solid {COLORS['border']} !important;
  border-radius: 10px !important;
  padding: 1rem 1.2rem !important;
}}
div[data-testid="stMetric"] label {{
  font-size: 0.75rem !important;
  font-weight: 600 !important;
  color: {COLORS['text3']} !important;
  text-transform: uppercase !important;
  letter-spacing: 0.06em !important;
}}
div[data-testid="stMetric"] [data-testid="stMetricValue"] {{
  font-size: 1.75rem !important;
  font-weight: 700 !important;
  color: {COLORS['text']} !important;
  letter-spacing: -0.03em !important;
}}

/* ══════════════════════════════════════════════
   ALERTS / INFO BOXES
══════════════════════════════════════════════ */
div[data-testid="stAlert"] {{
  border-radius: 10px !important;
  border-left-width: 3px !important;
  font-family: 'Inter', sans-serif !important;
  font-size: 0.88rem !important;
}}

/* ══════════════════════════════════════════════
   DOWNLOAD BUTTON
══════════════════════════════════════════════ */
.stDownloadButton > button {{
  background: white !important;
  color: {COLORS['primary']} !important;
  border: 1.5px solid {COLORS['primary']} !important;
  box-shadow: none !important;
  font-weight: 600 !important;
}}
.stDownloadButton > button:hover {{
  background: rgba(99,102,241,0.05) !important;
  box-shadow: 0 2px 8px rgba(99,102,241,0.2) !important;
}}

/* ══════════════════════════════════════════════
   CUSTOM COMPONENTS
══════════════════════════════════════════════ */

/* Page header */
.pm-header {{
  background: linear-gradient(135deg, {COLORS['primary']} 0%, {COLORS['secondary']} 100%);
  padding: 2.25rem 2.5rem;
  border-radius: 16px;
  margin-bottom: 0.25rem;
  position: relative;
  overflow: hidden;
}}
.pm-header::before {{
  content: '';
  position: absolute;
  top: -50%; right: -10%;
  width: 400px; height: 400px;
  background: rgba(255,255,255,0.06);
  border-radius: 50%;
}}
.pm-header::after {{
  content: '';
  position: absolute;
  bottom: -60%; left: 5%;
  width: 300px; height: 300px;
  background: rgba(255,255,255,0.04);
  border-radius: 50%;
}}
.pm-header h1 {{
  color: white !important;
  font-size: 2rem !important;
  font-weight: 800 !important;
  letter-spacing: -0.04em !important;
  margin: 0 !important;
  position: relative; z-index: 1;
}}
.pm-header p {{
  color: rgba(255,255,255,0.8) !important;
  font-size: 0.95rem !important;
  margin: 0.4rem 0 0 !important;
  font-weight: 400 !important;
  position: relative; z-index: 1;
}}

/* Workflow progress */
.workflow-bar {{
  display: flex; align-items: center;
  background: white;
  border: 1.5px solid {COLORS['border']};
  border-radius: 12px;
  padding: 0.85rem 1.5rem;
  margin-bottom: 1.5rem;
  gap: 0.25rem;
  overflow: hidden;
}}
.wf-step {{
  display: flex; align-items: center; gap: 0.4rem;
  font-size: 0.78rem; font-weight: 500;
  color: {COLORS['text3']};
  white-space: nowrap;
  transition: color 0.2s;
}}
.wf-step.done {{ color: {COLORS['success']}; }}
.wf-step.active {{ color: {COLORS['primary']}; font-weight: 700; }}
.wf-dot {{
  width: 7px; height: 7px; border-radius: 50%;
  background: {COLORS['border2']};
  flex-shrink: 0;
}}
.wf-step.done .wf-dot {{ background: {COLORS['success']}; }}
.wf-step.active .wf-dot {{
  background: {COLORS['primary']};
  box-shadow: 0 0 0 3px rgba(99,102,241,0.2);
}}
.wf-arrow {{
  color: {COLORS['border2']}; font-size: 0.75rem; margin: 0 0.1rem;
  flex-shrink: 0;
}}

/* Stat card (sidebar) */
.stat-row {{
  display: flex; align-items: center; justify-content: space-between;
  padding: 0.35rem 0;
}}
.stat-label {{ font-size: 0.82rem; color: #94a3b8; }}
.stat-val {{
  font-size: 0.82rem; font-weight: 700; color: #e2e8f0;
  background: rgba(99,102,241,0.2);
  padding: 1px 8px; border-radius: 20px;
  min-width: 28px; text-align: center;
}}

/* KPI metric card */
.kpi-card {{
  background: white;
  border: 1.5px solid {COLORS['border']};
  border-radius: 12px;
  padding: 1.25rem 1.5rem;
  text-align: center;
  position: relative; overflow: hidden;
}}
.kpi-card::after {{
  content: ''; position: absolute;
  top: 0; left: 0; right: 0; height: 3px;
  background: linear-gradient(90deg, {COLORS['primary']}, {COLORS['secondary']});
}}
.kpi-card .kpi-val {{
  font-size: 2.25rem; font-weight: 800;
  color: {COLORS['text']}; letter-spacing: -0.04em;
  line-height: 1;
}}
.kpi-card .kpi-label {{
  font-size: 0.75rem; font-weight: 600;
  color: {COLORS['text3']}; text-transform: uppercase;
  letter-spacing: 0.07em; margin-top: 0.4rem;
}}

/* Recommendation card */
.rec-card {{
  background: white;
  border: 1.5px solid {COLORS['border']};
  border-radius: 12px;
  padding: 1.25rem 1.4rem;
  margin: 0.65rem 0;
  transition: box-shadow 0.2s, border-color 0.2s;
  position: relative;
}}
.rec-card:hover {{
  box-shadow: 0 4px 16px rgba(99,102,241,0.1);
  border-color: {COLORS['primary']};
}}
.rec-rank {{
  display: inline-flex; align-items: center; justify-content: center;
  width: 28px; height: 28px; border-radius: 8px;
  background: linear-gradient(135deg, {COLORS['primary']}, {COLORS['secondary']});
  color: white; font-weight: 700; font-size: 0.8rem;
  flex-shrink: 0;
}}
.rec-rice {{
  font-size: 0.75rem; font-weight: 700;
  color: {COLORS['primary']};
  background: rgba(99,102,241,0.08);
  padding: 3px 10px; border-radius: 20px;
}}

/* Spec section card */
.spec-section {{
  background: white;
  border: 1.5px solid {COLORS['border']};
  border-radius: 12px;
  padding: 1.4rem;
  margin: 0.75rem 0;
}}
.spec-section-header {{
  font-size: 0.7rem; font-weight: 700; letter-spacing: 0.08em;
  text-transform: uppercase; color: {COLORS['text3']};
  margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.4rem;
}}

/* AC (acceptance criteria) */
.ac-item {{
  background: {COLORS['surface']};
  border: 1.5px solid {COLORS['border']};
  border-radius: 10px;
  padding: 0.9rem 1.1rem;
  margin: 0.5rem 0;
}}
.ac-id {{
  font-size: 0.72rem; font-weight: 700;
  color: {COLORS['success']};
  background: rgba(16,185,129,0.1);
  padding: 2px 8px; border-radius: 20px;
  margin-right: 0.5rem;
  font-family: 'JetBrains Mono', monospace;
}}

/* Handoff task */
.task-card {{
  background: {COLORS['dark2']};
  border: 1px solid rgba(255,255,255,0.08);
  border-radius: 12px;
  padding: 1.25rem 1.4rem;
  margin: 0.65rem 0;
}}
.task-id {{
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.75rem; font-weight: 500;
  color: {COLORS['warning']};
  background: rgba(245,158,11,0.15);
  padding: 2px 8px; border-radius: 6px;
}}
.task-cat {{
  font-size: 0.72rem; font-weight: 600; letter-spacing: 0.06em;
  text-transform: uppercase; padding: 2px 8px; border-radius: 6px;
}}
.task-file {{
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.78rem; color: {COLORS['accent']};
  background: rgba(6,182,212,0.1);
  padding: 2px 8px; border-radius: 6px;
}}
.task-label {{
  font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em;
  text-transform: uppercase; color: #64748b; margin: 0.75rem 0 0.25rem;
}}
.task-body {{ font-size: 0.88rem; color: #cbd5e1; line-height: 1.6; }}

/* Chat */
.chat-wrap {{ display: flex; flex-direction: column; gap: 0.75rem; padding: 0.5rem 0; }}
.chat-user-wrap {{ display: flex; justify-content: flex-end; }}
.chat-ai-wrap {{ display: flex; justify-content: flex-start; gap: 0.6rem; align-items: flex-start; }}
.chat-user {{
  background: linear-gradient(135deg, {COLORS['primary']}, {COLORS['secondary']});
  color: white; padding: 0.8rem 1.15rem;
  border-radius: 16px 16px 4px 16px;
  max-width: 72%; font-size: 0.9rem; line-height: 1.55;
  box-shadow: 0 2px 8px rgba(99,102,241,0.25);
}}
.chat-avatar {{
  width: 32px; height: 32px; border-radius: 50%;
  background: linear-gradient(135deg, {COLORS['primary']}, {COLORS['secondary']});
  display: flex; align-items: center; justify-content: center;
  font-size: 0.85rem; flex-shrink: 0; margin-top: 2px;
}}
.chat-ai {{
  background: white; color: {COLORS['text']};
  padding: 0.8rem 1.15rem;
  border-radius: 16px 16px 16px 4px;
  max-width: 82%; font-size: 0.9rem; line-height: 1.6;
  border: 1.5px solid {COLORS['border']};
  box-shadow: 0 2px 6px rgba(0,0,0,0.06);
}}
.chat-citation {{
  background: rgba(99,102,241,0.05);
  border-left: 3px solid {COLORS['primary']};
  padding: 0.45rem 0.75rem;
  margin: 0.5rem 0;
  border-radius: 0 8px 8px 0;
  font-size: 0.82rem;
  color: {COLORS['text2']};
  font-style: italic;
}}

/* Badges */
.badge {{
  display: inline-flex; align-items: center;
  padding: 3px 10px; border-radius: 20px;
  font-size: 0.72rem; font-weight: 700;
  letter-spacing: 0.03em; text-transform: uppercase;
}}
.badge-high    {{ background: #fef3c7; color: #92400e; }}
.badge-medium  {{ background: #d1fae5; color: #065f46; }}
.badge-low     {{ background: #e0e7ff; color: #3730a3; }}
.badge-critical {{ background: #fee2e2; color: #991b1b; }}

/* Roadmap */
.roadmap-item {{
  background: white; border: 1.5px solid {COLORS['border']};
  border-radius: 12px; padding: 1rem 1.25rem;
  margin: 0.5rem 0; display: flex; align-items: center; gap: 1rem;
  transition: box-shadow 0.2s;
}}
.roadmap-item:hover {{ box-shadow: 0 4px 12px rgba(0,0,0,0.06); }}
.roadmap-dot {{
  width: 12px; height: 12px; border-radius: 50%; flex-shrink: 0;
}}

/* Empty state */
.empty-state {{
  text-align: center; padding: 3rem 2rem;
  color: {COLORS['text3']};
}}
.empty-state .empty-icon {{ font-size: 2.5rem; margin-bottom: 0.75rem; }}
.empty-state h3 {{ color: {COLORS['text2']}; font-weight: 600; margin: 0 0 0.4rem; font-size: 1rem; }}
.empty-state p {{ font-size: 0.88rem; margin: 0; }}

/* Divider */
.pm-divider {{
  border: none; border-top: 1.5px solid {COLORS['border']};
  margin: 1.5rem 0;
}}

/* Section label */
.section-label {{
  font-size: 0.7rem; font-weight: 700; letter-spacing: 0.09em;
  text-transform: uppercase; color: {COLORS['text3']};
  margin-bottom: 0.75rem; display: flex; align-items: center; gap: 0.5rem;
}}
.section-label::after {{
  content: ''; flex: 1;
  border-top: 1px solid {COLORS['border']};
}}

/* Summary card */
.summary-card {{
  background: linear-gradient(135deg, rgba(99,102,241,0.04), rgba(139,92,246,0.04));
  border: 1.5px solid rgba(99,102,241,0.15);
  border-radius: 12px; padding: 1.25rem 1.5rem;
  margin-bottom: 1rem;
}}
.summary-card p {{ color: {COLORS['text']}; font-size: 0.95rem; line-height: 1.65; margin: 0; }}

/* Code blocks */
code {{
  font-family: 'JetBrains Mono', monospace !important;
  font-size: 0.82rem !important;
  background: {COLORS['surface']} !important;
  border: 1px solid {COLORS['border']} !important;
  border-radius: 6px !important;
  padding: 2px 6px !important;
  color: {COLORS['primary']} !important;
}}

/* Feedback item row */
.fb-row {{
  display: flex; align-items: center; gap: 0.75rem;
  padding: 0.65rem 0.9rem;
  background: white; border: 1.5px solid {COLORS['border']};
  border-radius: 10px; margin: 0.35rem 0;
  transition: border-color 0.15s;
}}
.fb-row:hover {{ border-color: {COLORS['primary']}; }}
.fb-source {{
  font-size: 0.7rem; font-weight: 600; letter-spacing: 0.04em;
  text-transform: uppercase; color: {COLORS['primary']};
  background: rgba(99,102,241,0.08);
  padding: 2px 8px; border-radius: 20px; flex-shrink: 0;
}}
.fb-text {{ font-size: 0.88rem; color: {COLORS['text2']}; flex: 1; }}

/* Jira row */
.jira-row {{
  display: flex; align-items: center; gap: 0.75rem;
  padding: 0.65rem 0.9rem;
  background: white; border: 1.5px solid {COLORS['border']};
  border-radius: 10px; margin: 0.35rem 0;
  transition: border-color 0.15s;
}}
.jira-row:hover {{ border-color: {COLORS['warning']}; }}
.jira-id {{
  font-family: 'JetBrains Mono', monospace;
  font-size: 0.78rem; font-weight: 600;
  color: {COLORS['warning']};
  background: rgba(245,158,11,0.1);
  padding: 2px 8px; border-radius: 6px; flex-shrink: 0;
}}

/* Auth page */
.auth-card {{
  background: white; border: 1.5px solid {COLORS['border']};
  border-radius: 16px; padding: 2.5rem;
  box-shadow: 0 8px 32px rgba(0,0,0,0.08);
}}

/* Scrollable chat container */
.chat-scroll {{
  max-height: 520px; overflow-y: auto;
  padding: 0.5rem; scroll-behavior: smooth;
}}
.chat-scroll::-webkit-scrollbar {{ width: 4px; }}
.chat-scroll::-webkit-scrollbar-track {{ background: transparent; }}
.chat-scroll::-webkit-scrollbar-thumb {{ background: {COLORS['border2']}; border-radius: 4px; }}

/* Quick-ask button */
.quick-q > button {{
  background: white !important;
  color: {COLORS['text2']} !important;
  border: 1.5px solid {COLORS['border']} !important;
  font-size: 0.8rem !important;
  font-weight: 500 !important;
  padding: 0.4rem 0.75rem !important;
  box-shadow: none !important;
  border-radius: 20px !important;
}}
.quick-q > button:hover {{
  border-color: {COLORS['primary']} !important;
  color: {COLORS['primary']} !important;
  background: rgba(99,102,241,0.04) !important;
}}

</style>
""", unsafe_allow_html=True)

# ─────────────────────────────────────────────
#  SESSION STATE
# ─────────────────────────────────────────────
def init_session():
    defaults = {
        "token": None,
        "user": None,
        "api_key": "",
        "feedback_items": [],
        "jira_tickets": [],
        "analysis_result": None,
        "recommendations": [],
        "roadmap": [],
        "current_analysis_name": "",
        "active_tab": 0,
        # New state for Spec / Handoff / Ask
        "product_spec": None,
        "spec_feature": None,
        "handoff_prompt": None,
        "chat_history": [],      # list of {"role": "user"|"ai", "content": str}
    }
    for key, val in defaults.items():
        if key not in st.session_state:
            st.session_state[key] = val

init_session()

# ─────────────────────────────────────────────
#  HELPERS
# ─────────────────────────────────────────────
def auth_headers() -> Dict:
    return {"Authorization": f"Bearer {st.session_state.token}", "Content-Type": "application/json"}


def backend_post(path: str, payload: Dict, auth: bool = True) -> Optional[Dict]:
    try:
        headers = auth_headers() if auth else {"Content-Type": "application/json"}
        r = requests.post(f"{BACKEND_URL}{path}", json=payload, headers=headers, timeout=15)
        return r.json()
    except Exception as e:
        st.error(f"Backend error: {e}")
        return None


def backend_get(path: str, auth: bool = True) -> Optional[Dict]:
    try:
        headers = auth_headers() if auth else {}
        r = requests.get(f"{BACKEND_URL}{path}", headers=headers, timeout=15)
        return r.json()
    except Exception as e:
        st.error(f"Backend error: {e}")
        return None


def backend_delete(path: str) -> Optional[Dict]:
    try:
        r = requests.delete(f"{BACKEND_URL}{path}", headers=auth_headers(), timeout=15)
        return r.json()
    except Exception as e:
        st.error(f"Backend error: {e}")
        return None


def call_cerebras(prompt: str, system: str = "", temperature: float = 0.0) -> Optional[str]:
    """Core Cerebras API call. temperature=0.0 for deterministic, 0.3 for chat."""
    if not st.session_state.api_key:
        st.warning("Enter your Cerebras API key in the sidebar.")
        return None
    try:
        messages = []
        if system:
            messages.append({"role": "system", "content": system})
        messages.append({"role": "user", "content": prompt})

        r = requests.post(
            CEREBRAS_API_URL,
            headers={"Authorization": f"Bearer {st.session_state.api_key}", "Content-Type": "application/json"},
            json={"model": "llama-3.1-8b", "messages": messages, "temperature": temperature, "max_tokens": 4096},
            timeout=90,
        )
        data = r.json()
        if "choices" in data:
            return data["choices"][0]["message"]["content"]
        st.error(f"Cerebras error: {data.get('error', data)}")
        return None
    except Exception as e:
        st.error(f"Cerebras request failed: {e}")
        return None


def call_cerebras_with_history(messages: List[Dict], temperature: float = 0.3) -> Optional[str]:
    """Cerebras call with full message history (for Ask tab)."""
    if not st.session_state.api_key:
        st.warning("Enter your Cerebras API key in the sidebar.")
        return None
    try:
        r = requests.post(
            CEREBRAS_API_URL,
            headers={"Authorization": f"Bearer {st.session_state.api_key}", "Content-Type": "application/json"},
            json={"model": "llama-3.1-8b", "messages": messages, "temperature": temperature, "max_tokens": 2048},
            timeout=90,
        )
        data = r.json()
        if "choices" in data:
            return data["choices"][0]["message"]["content"]
        st.error(f"Cerebras error: {data.get('error', data)}")
        return None
    except Exception as e:
        st.error(f"Cerebras request failed: {e}")
        return None


def extract_json(text: str) -> Any:
    text = text.strip()
    if text.startswith("```"):
        lines = text.split("\n")
        text = "\n".join(lines[1:-1] if lines[-1] == "```" else lines[1:])
    try:
        return json.loads(text)
    except Exception:
        start = text.find("{")
        end = text.rfind("}") + 1
        if start != -1 and end > start:
            return json.loads(text[start:end])
        start = text.find("[")
        end = text.rfind("]") + 1
        if start != -1 and end > start:
            return json.loads(text[start:end])
        raise ValueError("No valid JSON found in response")


def feedback_context_str() -> str:
    """Build a numbered feedback context string for prompts."""
    lines = []
    for i, fb in enumerate(st.session_state.feedback_items, 1):
        customer = f" [{fb.get('customer', '')}]" if fb.get('customer') else ""
        lines.append(f"{i}. [{fb['source']}]{customer}: {fb['text']}")
    if st.session_state.jira_tickets:
        lines.append("\nJIRA TICKETS:")
        for t in st.session_state.jira_tickets:
            lines.append(f"- {t['id']}: {t['title']} (Priority: {t['priority']}) — {t.get('description', '')}")
    return "\n".join(lines) if lines else "No customer feedback provided."

# ─────────────────────────────────────────────
#  AUTH VIEWS
# ─────────────────────────────────────────────
def show_auth():
    st.markdown("""
    <div style='text-align:center; padding: 2rem 0 1rem;'>
      <h1 style='background: linear-gradient(135deg, #667eea, #764ba2);
                 -webkit-background-clip: text; -webkit-text-fill-color: transparent;
                 font-size: 3rem;'>🚀 Cursor for PM</h1>
      <p style='color: #718096; font-size: 1.1rem;'>AI-powered product management tool</p>
    </div>
    """, unsafe_allow_html=True)

    col1, col2, col3 = st.columns([1, 2, 1])
    with col2:
        tab_login, tab_signup = st.tabs(["🔑 Login", "✨ Sign Up"])

        with tab_login:
            with st.form("login_form"):
                email = st.text_input("Email", placeholder="you@example.com")
                password = st.text_input("Password", type="password", placeholder="••••••••")
                submitted = st.form_submit_button("Login", use_container_width=True)
                if submitted:
                    resp = backend_post("/auth/login", {"email": email, "password": password}, auth=False)
                    if resp and "token" in resp:
                        st.session_state.token = resp["token"]
                        st.session_state.user = resp["user"]
                        st.success("Welcome back!")
                        st.rerun()
                    elif resp:
                        st.error(resp.get("error", "Login failed"))

        with tab_signup:
            with st.form("signup_form"):
                email = st.text_input("Email", placeholder="you@example.com", key="su_email")
                password = st.text_input("Password", type="password", placeholder="Min 6 characters", key="su_pass")
                confirm = st.text_input("Confirm Password", type="password", key="su_confirm")
                submitted = st.form_submit_button("Create Account", use_container_width=True)
                if submitted:
                    if password != confirm:
                        st.error("Passwords don't match")
                    else:
                        resp = backend_post("/auth/signup", {"email": email, "password": password}, auth=False)
                        if resp and "token" in resp:
                            st.session_state.token = resp["token"]
                            st.session_state.user = resp["user"]
                            st.success("Account created!")
                            st.rerun()
                        elif resp:
                            st.error(resp.get("error", "Signup failed"))

# ─────────────────────────────────────────────
#  SIDEBAR
# ─────────────────────────────────────────────
def show_sidebar():
    with st.sidebar:
        # Logo / brand
        st.markdown(f"""
        <div style="padding: 1.25rem 0.25rem 0.5rem;">
          <div style="display:flex; align-items:center; gap:0.6rem; margin-bottom:0.25rem;">
            <div style="width:32px;height:32px;border-radius:9px;
                        background:linear-gradient(135deg,{COLORS['primary']},{COLORS['secondary']});
                        display:flex;align-items:center;justify-content:center;font-size:1rem;">🚀</div>
            <div>
              <div style="color:#f1f5f9;font-weight:800;font-size:1rem;letter-spacing:-0.02em;">Cursor for PM</div>
              <div style="color:#64748b;font-size:0.72rem;font-weight:500;letter-spacing:0.03em;text-transform:uppercase;">AI Product Workspace</div>
            </div>
          </div>
        </div>
        """, unsafe_allow_html=True)

        st.divider()

        # User info
        if st.session_state.user:
            email = st.session_state.user["email"]
            initials = email[0].upper()
            st.markdown(f"""
            <div style="display:flex;align-items:center;gap:0.6rem;padding:0.25rem 0 0.5rem;">
              <div style="width:30px;height:30px;border-radius:50%;
                          background:linear-gradient(135deg,{COLORS['primary']},{COLORS['secondary']});
                          display:flex;align-items:center;justify-content:center;
                          color:white;font-weight:700;font-size:0.8rem;flex-shrink:0;">{initials}</div>
              <div style="overflow:hidden;">
                <div style="color:#e2e8f0;font-size:0.82rem;font-weight:600;
                            white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">{email}</div>
                <div style="color:#475569;font-size:0.7rem;">Active session</div>
              </div>
            </div>
            """, unsafe_allow_html=True)
            if st.button("Sign out", use_container_width=True):
                for key in list(st.session_state.keys()):
                    del st.session_state[key]
                st.rerun()

        st.divider()

        # API key
        st.markdown("<div style='color:#64748b;font-size:0.68rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:0.4rem;'>⚙ Settings</div>", unsafe_allow_html=True)
        api_key = st.text_input(
            "Cerebras API Key",
            value=st.session_state.api_key,
            type="password",
            placeholder="csk-···",
            help="Get a free key at console.cerebras.ai",
        )
        if api_key != st.session_state.api_key:
            st.session_state.api_key = api_key

        if st.session_state.api_key:
            st.markdown("<div style='color:#10b981;font-size:0.75rem;margin-top:0.25rem;'>● API key connected</div>", unsafe_allow_html=True)
        else:
            st.markdown("<div style='color:#f59e0b;font-size:0.75rem;margin-top:0.25rem;'>○ No API key — add one above</div>", unsafe_allow_html=True)

        st.divider()

        # Session stats
        st.markdown("<div style='color:#64748b;font-size:0.68rem;font-weight:700;letter-spacing:0.1em;text-transform:uppercase;margin-bottom:0.6rem;'>📊 Session</div>", unsafe_allow_html=True)

        stats = [
            ("Feedback", len(st.session_state.feedback_items), "items"),
            ("Jira tickets", len(st.session_state.jira_tickets), ""),
            ("Recommendations", len(st.session_state.recommendations), ""),
            ("Roadmap items", len(st.session_state.roadmap), ""),
        ]
        for label, val, unit in stats:
            color = COLORS['primary'] if val > 0 else "#334155"
            st.markdown(f"""
            <div style="display:flex;justify-content:space-between;align-items:center;padding:0.2rem 0;">
              <span style="color:#94a3b8;font-size:0.8rem;">{label}</span>
              <span style="background:{color}22;color:{color if val>0 else '#475569'};
                           font-weight:700;font-size:0.75rem;padding:1px 8px;border-radius:20px;">{val}</span>
            </div>""", unsafe_allow_html=True)

        st.markdown("<div style='height:0.5rem;'></div>", unsafe_allow_html=True)

        bool_stats = [
            ("Spec", st.session_state.product_spec is not None),
            ("Handoff", st.session_state.handoff_prompt is not None),
            ("Chat msgs", len(st.session_state.chat_history) > 0),
        ]
        for label, done in bool_stats:
            dot_color = COLORS['success'] if done else "#334155"
            txt_color = "#94a3b8"
            st.markdown(f"""
            <div style="display:flex;align-items:center;gap:0.4rem;padding:0.2rem 0;">
              <div style="width:6px;height:6px;border-radius:50%;background:{dot_color};flex-shrink:0;"></div>
              <span style="color:{txt_color};font-size:0.8rem;">{label}</span>
            </div>""", unsafe_allow_html=True)

        st.divider()
        st.markdown("<div style='color:#334155;font-size:0.72rem;text-align:center;'>Cerebras AI · llama-3.1-8b · temp=0.0</div>", unsafe_allow_html=True)

# ─────────────────────────────────────────────
#  TAB 1 — INPUT DATA  (simplified)
# ─────────────────────────────────────────────
def tab_input():
    st.markdown("## 📥 Input Data")
    st.markdown("Add customer feedback and Jira tickets. The AI will analyse sentiment automatically.")

    col1, col2 = st.columns(2)

    # ── FEEDBACK ──────────────────────────────
    with col1:
        st.markdown("### 💬 Customer Feedback")

        with st.expander("➕ Add Feedback", expanded=True):
            with st.form("add_feedback"):
                fb_text = st.text_area("What did the customer say?", placeholder="e.g. The export button is really hard to find…", height=100)
                c1, c2 = st.columns(2)
                with c1:
                    fb_source = st.selectbox("Source", [
                        "Customer Interview", "Survey", "Support Ticket",
                        "App Store Review", "Email", "Slack", "Other"
                    ])
                with c2:
                    fb_customer = st.text_input("Customer / Company", placeholder="Acme Corp (optional)")
                if st.form_submit_button("Add ➕", use_container_width=True):
                    if fb_text.strip():
                        st.session_state.feedback_items.append({
                            "text": fb_text.strip(),
                            "source": fb_source,
                            "customer": fb_customer.strip(),
                            "timestamp": datetime.now().isoformat(),
                        })
                        st.success("Added!")
                        st.rerun()

        with st.expander("📋 Bulk paste (one per line)"):
            bulk = st.text_area("Paste feedback", height=110, placeholder="Line 1 feedback\nLine 2 feedback\n...")
            src_bulk = st.selectbox("Source for all", ["Survey", "Customer Interview", "Support Ticket", "Other"], key="bulk_src")
            if st.button("Import All", key="bulk_import"):
                lines = [l.strip() for l in bulk.split("\n") if l.strip()]
                for line in lines:
                    st.session_state.feedback_items.append({
                        "text": line, "source": src_bulk, "customer": "",
                        "timestamp": datetime.now().isoformat(),
                    })
                st.success(f"Imported {len(lines)} items!")
                st.rerun()

        if st.session_state.feedback_items:
            st.markdown(f"**{len(st.session_state.feedback_items)} items**")
            for i, fb in enumerate(st.session_state.feedback_items):
                col_t, col_d = st.columns([5, 1])
                with col_t:
                    st.markdown(f"💬 **{fb['source']}** — {fb['text'][:90]}{'…' if len(fb['text']) > 90 else ''}")
                with col_d:
                    if st.button("🗑", key=f"del_fb_{i}"):
                        st.session_state.feedback_items.pop(i)
                        st.rerun()
            if st.button("Clear All Feedback", type="secondary", key="clear_fb"):
                st.session_state.feedback_items = []
                st.rerun()

    # ── JIRA ──────────────────────────────────
    with col2:
        st.markdown("### 🎯 Jira Tickets")

        with st.expander("➕ Add Ticket", expanded=True):
            with st.form("add_jira"):
                c1, c2 = st.columns([2, 1])
                with c1:
                    jira_title = st.text_input("Title", placeholder="Add dark mode support")
                with c2:
                    jira_id = st.text_input("ID", placeholder="PM-123")
                jira_desc = st.text_area("Description (optional)", placeholder="Context about the ticket…", height=70)
                jira_priority = st.selectbox("Priority", ["High", "Medium", "Low", "Critical"])
                if st.form_submit_button("Add ➕", use_container_width=True):
                    if jira_title.strip():
                        st.session_state.jira_tickets.append({
                            "id": jira_id.strip() or f"PM-{len(st.session_state.jira_tickets)+1}",
                            "title": jira_title.strip(),
                            "description": jira_desc.strip(),
                            "priority": jira_priority,
                            "votes": 0,
                        })
                        st.success("Ticket added!")
                        st.rerun()

        with st.expander("📋 Bulk paste tickets (markdown table)"):
            st.caption("Paste rows in `| Title | ID | Priority | Description |` format — header row is ignored automatically.")
            bulk_jira = st.text_area("Paste ticket table", height=160,
                placeholder="| SSO / SAML support | PM-106 | High | Blocker for enterprise prospects. |\n| Add dark mode | PM-101 | Medium | Users requested theme toggle. |",
                key="bulk_jira_input")
            if st.button("Import Tickets", key="bulk_jira_import"):
                added = 0
                existing_ids = {t["id"] for t in st.session_state.jira_tickets}
                for raw_line in bulk_jira.splitlines():
                    line = raw_line.strip()
                    # skip empty lines, header rows, and separator rows (---|---|...)
                    if not line or not line.startswith("|"):
                        continue
                    if all(c in "-| " for c in line):
                        continue
                    parts = [p.strip() for p in line.strip("|").split("|")]
                    if len(parts) < 2:
                        continue
                    # columns: Title | ID | Priority | Description  (ID and Priority are optional)
                    title = parts[0].strip()
                    ticket_id = parts[1].strip() if len(parts) > 1 else ""
                    priority_raw = parts[2].strip() if len(parts) > 2 else "Medium"
                    description = parts[3].strip() if len(parts) > 3 else ""
                    # skip if it looks like a header row
                    if title.lower() in ("title", "name", "summary"):
                        continue
                    if not title:
                        continue
                    # normalise priority
                    priority_map = {"high": "High", "medium": "Medium", "low": "Low", "critical": "Critical"}
                    priority = priority_map.get(priority_raw.lower(), "Medium")
                    if not ticket_id:
                        ticket_id = f"PM-{len(st.session_state.jira_tickets) + added + 1}"
                    if ticket_id in existing_ids:
                        continue
                    st.session_state.jira_tickets.append({
                        "id": ticket_id,
                        "title": title,
                        "description": description,
                        "priority": priority,
                        "votes": 0,
                    })
                    existing_ids.add(ticket_id)
                    added += 1
                if added:
                    st.success(f"{added} ticket(s) imported!")
                    st.rerun()
                else:
                    st.warning("No new tickets found — check the format.")

        if st.session_state.jira_tickets:
            st.markdown(f"**{len(st.session_state.jira_tickets)} tickets**")
            for i, t in enumerate(st.session_state.jira_tickets):
                icon = {"High": "🔴", "Critical": "🚨", "Medium": "🟡", "Low": "🟢"}.get(t["priority"], "⚪")
                col_t, col_d = st.columns([5, 1])
                with col_t:
                    st.markdown(f"{icon} **{t['id']}** — {t['title']}")
                    if t.get("description"):
                        st.caption(t["description"])
                with col_d:
                    if st.button("🗑", key=f"del_jira_{i}"):
                        st.session_state.jira_tickets.pop(i)
                        st.rerun()
            if st.button("Clear All Tickets", type="secondary", key="clear_jira"):
                st.session_state.jira_tickets = []
                st.rerun()

# ─────────────────────────────────────────────
#  TAB 2 — ANALYSIS
# ─────────────────────────────────────────────
def tab_analysis():
    st.markdown("## 🔍 AI Analysis")

    total = len(st.session_state.feedback_items) + len(st.session_state.jira_tickets)
    if total == 0:
        st.markdown('<div class="empty-state"><div class="empty-icon">📥</div><h3>No data yet</h3><p>Add customer feedback or Jira tickets in the <strong>Input Data</strong> tab to get started.</p></div>', unsafe_allow_html=True)
        return

    col1, col2, col3 = st.columns(3)
    with col1:
        st.markdown(f"""<div class="kpi-card"><div class="kpi-val">{len(st.session_state.feedback_items)}</div>
        <div class="kpi-label">Feedback Items</div></div>""", unsafe_allow_html=True)
    with col2:
        st.markdown(f"""<div class="kpi-card"><div class="kpi-val">{len(st.session_state.jira_tickets)}</div>
        <div class="kpi-label">Jira Tickets</div></div>""", unsafe_allow_html=True)
    with col3:
        st.markdown(f"""<div class="kpi-card"><div class="kpi-val">{total}</div>
        <div class="kpi-label">Total Items</div></div>""", unsafe_allow_html=True)

    st.markdown("---")
    col_l, col_r = st.columns([2, 1])
    with col_l:
        analysis_type = st.selectbox("Analysis Type", list(ANALYSIS_TYPES.keys()), format_func=lambda x: ANALYSIS_TYPES[x])
    with col_r:
        analysis_name = st.text_input("Name (for saving)", value=f"Analysis {datetime.now().strftime('%Y-%m-%d %H:%M')}")
    st.session_state.current_analysis_name = analysis_name

    if st.button("🚀 Run Analysis", type="primary", use_container_width=True):
        if not st.session_state.api_key:
            st.error("Enter your Cerebras API key in the sidebar first.")
            return

        with st.spinner("Analysing with Cerebras AI…"):
            type_instruction = {
                "feature_requests": "Focus on feature requests. Identify patterns in what users want built.",
                "pain_points": "Focus on pain points and problems users experience.",
                "comprehensive": "Comprehensive analysis: features, pain points, sentiment trends, strategic insights.",
            }[analysis_type]

            prompt = f"""You are a senior product manager analysing customer feedback.
{type_instruction}

CUSTOMER FEEDBACK & TICKETS:
{feedback_context_str()}

Respond with ONLY valid JSON:
{{
  "summary": "2-3 sentence executive summary",
  "key_themes": ["theme1", "theme2", "theme3"],
  "sentiment_breakdown": {{"positive": 0, "negative": 0, "neutral": 0}},
  "top_pain_points": ["pain1", "pain2", "pain3"],
  "top_feature_requests": ["feature1", "feature2", "feature3"],
  "strategic_insights": ["insight1", "insight2"],
  "urgent_items": ["urgent1"],
  "analysis_type": "{analysis_type}"
}}"""

            result_text = call_cerebras(prompt, "You are a product analysis AI. Respond with valid JSON only.", temperature=0.0)
            if result_text:
                try:
                    result = extract_json(result_text)
                    st.session_state.analysis_result = result
                    st.success("Analysis complete!")
                    st.rerun()
                except Exception as e:
                    st.error(f"Failed to parse AI response: {e}")
                    st.text_area("Raw response", result_text, height=200)

    if st.session_state.analysis_result:
        r = st.session_state.analysis_result
        st.markdown("---")
        st.markdown("### 📊 Results")
        st.markdown(f"""<div class="summary-card"><p>{r.get("summary", "")}</p></div>""", unsafe_allow_html=True)

        col1, col2 = st.columns(2)
        with col1:
            st.markdown("**🎯 Key Themes**")
            for t in r.get("key_themes", []):
                st.markdown(f"- {t}")
            st.markdown("**😣 Top Pain Points**")
            for p in r.get("top_pain_points", []):
                st.markdown(f"- {p}")
        with col2:
            st.markdown("**💡 Feature Requests**")
            for f in r.get("top_feature_requests", []):
                st.markdown(f"- {f}")
            st.markdown("**🔍 Strategic Insights**")
            for ins in r.get("strategic_insights", []):
                st.markdown(f"- {ins}")
        if r.get("urgent_items"):
            st.warning("⚠️ **Urgent:** " + " | ".join(r["urgent_items"]))

# ─────────────────────────────────────────────
#  TAB 3 — RECOMMENDATIONS
# ─────────────────────────────────────────────
def tab_recommendations():
    st.markdown("## 💡 AI Recommendations")

    if not st.session_state.analysis_result:
        st.markdown('<div class="empty-state"><div class="empty-icon">🔍</div><h3>Run an analysis first</h3><p>Go to the <strong>Analysis</strong> tab and click Run Analysis.</p></div>', unsafe_allow_html=True)
        return

    col1, col2 = st.columns([2, 1])
    with col1:
        num_recs = st.slider("Number of recommendations", 3, 8, 5)
    with col2:
        team_size = st.selectbox("Team size", ["Solo (1)", "Small (2-5)", "Medium (6-15)", "Large (16+)"])

    if st.button("💡 Generate Recommendations", type="primary", use_container_width=True):
        if not st.session_state.api_key:
            st.error("Enter your Cerebras API key in the sidebar.")
            return

        with st.spinner("Generating RICE-scored recommendations…"):
            r = st.session_state.analysis_result
            prompt = f"""You are a product manager generating prioritised feature recommendations using RICE.

ANALYSIS CONTEXT:
Summary: {r.get("summary", "")}
Key Themes: {", ".join(r.get("key_themes", []))}
Pain Points: {", ".join(r.get("top_pain_points", []))}
Feature Requests: {", ".join(r.get("top_feature_requests", []))}
Strategic Insights: {", ".join(r.get("strategic_insights", []))}
Team Size: {team_size}

RICE = (Reach × Impact × Confidence) / Effort
Generate exactly {num_recs} recommendations.

Respond ONLY with valid JSON array:
[{{
  "rank": 1,
  "feature": "Feature name",
  "description": "What and why",
  "reasoning": "Why this ranks high",
  "priority": "High",
  "reach": 500,
  "impact": 2,
  "confidence": 80,
  "effort": 3,
  "rice_score": 267,
  "estimated_time": "2-3 weeks",
  "team_needed": ["Frontend", "Backend"],
  "success_metrics": ["metric1"],
  "dependencies": []
}}]"""

            result_text = call_cerebras(prompt, "You are a product prioritisation AI. Respond with valid JSON array only.", temperature=0.0)
            if result_text:
                try:
                    recs = extract_json(result_text)
                    if isinstance(recs, list):
                        st.session_state.recommendations = recs
                        # Clear downstream state when recs change
                        st.session_state.product_spec = None
                        st.session_state.handoff_prompt = None
                        st.success(f"Generated {len(recs)} recommendations!")
                        st.rerun()
                except Exception as e:
                    st.error(f"Parse error: {e}")
                    st.text_area("Raw response", result_text, height=200)

    if st.session_state.recommendations:
        st.markdown("---")
        st.markdown(f"### Top {len(st.session_state.recommendations)} Recommendations")
        for rec in st.session_state.recommendations:
            priority = rec.get("priority", "Medium")
            badge_class = f"badge-{priority.lower()}"
            st.markdown(f"""
            <div class="rec-card">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.6rem;">
                <div style="display:flex; align-items:center; gap:0.6rem;">
                  <div class="rec-rank">{rec.get('rank','?')}</div>
                  <span style="font-weight:700; font-size:0.95rem; color:{COLORS['text']};">{rec.get('feature','Unknown')}</span>
                  <span class="badge {badge_class}">{priority}</span>
                </div>
                <div class="rec-rice">RICE {rec.get('rice_score','?')}</div>
              </div>
              <p style="margin:0 0 0.4rem; color:{COLORS['text2']}; font-size:0.88rem; line-height:1.5;">{rec.get('description','')}</p>
              <p style="margin:0; font-size:0.8rem; color:{COLORS['text3']};">⏱ {rec.get('estimated_time','?')} &nbsp;·&nbsp; {rec.get('reasoning','')}</p>
            </div>
            """, unsafe_allow_html=True)
            with st.expander(f"RICE details → {rec.get('feature','')}"):
                c1, c2, c3, c4 = st.columns(4)
                c1.metric("Reach", rec.get("reach", "?"))
                c2.metric("Impact", rec.get("impact", "?"))
                c3.metric("Confidence", f"{rec.get('confidence','?')}%")
                c4.metric("Effort (mo)", rec.get("effort", "?"))
                if rec.get("success_metrics"):
                    st.markdown("**Success Metrics:** " + " | ".join(rec["success_metrics"]))
                if rec.get("team_needed"):
                    st.markdown(f"**Team:** {', '.join(rec['team_needed'])}")

# ─────────────────────────────────────────────
#  TAB 4 — ROADMAP
# ─────────────────────────────────────────────
def tab_roadmap():
    st.markdown("## 📅 Product Roadmap")

    if not st.session_state.recommendations:
        st.markdown('<div class="empty-state"><div class="empty-icon">💡</div><h3>Generate recommendations first</h3><p>Go to the <strong>Recommendations</strong> tab and run the AI.</p></div>', unsafe_allow_html=True)
        return

    col1, col2, col3 = st.columns(3)
    with col1:
        sprint_weeks = st.number_input("Sprint length (weeks)", 1, 4, 2)
    with col2:
        team_members = st.number_input("Team members", 1, 20, 4)
    with col3:
        quarters = st.number_input("Planning horizon (quarters)", 1, 4, 2)

    if st.button("📅 Generate Roadmap", type="primary", use_container_width=True):
        if not st.session_state.api_key:
            st.error("Enter your Cerebras API key in the sidebar.")
            return

        with st.spinner("Building roadmap…"):
            recs_summary = "\n".join([
                f"{r.get('rank', i+1)}. {r.get('feature','')} | Priority: {r.get('priority','')} | Effort: {r.get('effort','?')}mo | RICE: {r.get('rice_score','?')}"
                for i, r in enumerate(st.session_state.recommendations)
            ])
            prompt = f"""You are a product manager creating a quarterly roadmap.

RECOMMENDATIONS (RICE order):
{recs_summary}

TEAM: {team_members} members, {sprint_weeks}-week sprints, {quarters} quarters horizon.

Respond ONLY with valid JSON array:
[{{
  "quarter": "Q1",
  "month": "Month 1-2",
  "feature": "Feature name",
  "description": "What will be built",
  "priority": "High",
  "effort_weeks": 4,
  "team": ["Frontend", "Backend"],
  "deliverables": ["deliverable1"],
  "success_metrics": ["metric1"],
  "status": "planned"
}}]"""

            result_text = call_cerebras(prompt, "You are a product roadmap AI. Respond with valid JSON array only.", temperature=0.0)
            if result_text:
                try:
                    roadmap = extract_json(result_text)
                    if isinstance(roadmap, list):
                        st.session_state.roadmap = roadmap
                        st.success(f"Roadmap created with {len(roadmap)} items!")
                        st.rerun()
                except Exception as e:
                    st.error(f"Parse error: {e}")
                    st.text_area("Raw response", result_text, height=200)

    if st.session_state.roadmap:
        st.markdown("---")
        quarters_map: Dict[str, List] = {}
        for item in st.session_state.roadmap:
            q = item.get("quarter", "Q1")
            quarters_map.setdefault(q, []).append(item)

        for quarter, items in sorted(quarters_map.items()):
            st.markdown(f"### 📌 {quarter}")
            for item in items:
                priority = item.get("priority", "Medium")
                color = {"High": "#fc8181", "Medium": "#f6ad55", "Low": "#68d391"}.get(priority, "#a0aec0")
                st.markdown(f"""
                <div class="roadmap-item">
                  <div style="width:12px; height:12px; border-radius:50%; background:{color}; flex-shrink:0;"></div>
                  <div style="flex:1;">
                    <strong>{item.get('feature','')}</strong>
                    <span style="color:#718096; font-size:0.85rem; margin-left:8px;">{item.get('month','')}</span>
                    <p style="margin:0.3rem 0 0; color:#4a5568; font-size:0.9rem;">{item.get('description','')}</p>
                  </div>
                  <div style="text-align:right; font-size:0.85rem; color:#718096;">⏱ {item.get('effort_weeks','?')}w</div>
                </div>
                """, unsafe_allow_html=True)

        st.markdown("---")
        st.markdown("### 📤 Export Roadmap")
        col1, col2, col3 = st.columns(3)
        with col1:
            st.download_button("⬇ JSON", json.dumps(st.session_state.roadmap, indent=2),
                               "roadmap.json", "application/json", use_container_width=True)
        with col2:
            csv = ["Quarter,Month,Feature,Priority,Effort (weeks),Status"]
            for item in st.session_state.roadmap:
                csv.append(f"{item.get('quarter','')},{item.get('month','')},{item.get('feature','')},{item.get('priority','')},{item.get('effort_weeks','')},{item.get('status','')}")
            st.download_button("⬇ CSV", "\n".join(csv), "roadmap.csv", "text/csv", use_container_width=True)
        with col3:
            md = ["# Product Roadmap\n"]
            for q, items in sorted(quarters_map.items()):
                md.append(f"## {q}\n")
                for item in items:
                    md.append(f"### {item.get('feature','')}")
                    md.append(f"- **Priority:** {item.get('priority','')}")
                    md.append(f"- **Timeline:** {item.get('month','')}")
                    md.append(f"- **Effort:** {item.get('effort_weeks','?')} weeks")
                    md.append(f"- {item.get('description','')}\n")
            st.download_button("⬇ Markdown", "\n".join(md), "roadmap.md", "text/markdown", use_container_width=True)

# ─────────────────────────────────────────────
#  TAB 5 — SPEC  (Product Spec Generator)
# ─────────────────────────────────────────────
def tab_spec():
    st.markdown("## 📄 Product Spec Generator")
    st.markdown("Select any recommended feature and generate a full product spec grounded in your customer feedback.")

    if not st.session_state.recommendations:
        st.markdown('<div class="empty-state"><div class="empty-icon">📄</div><h3>Generate recommendations first</h3><p>The Spec tab activates after you have RICE-scored recommendations.</p></div>', unsafe_allow_html=True)
        return

    # Feature selector
    feature_options = [f"#{r.get('rank','?')} {r.get('feature','')}" for r in st.session_state.recommendations]
    selected_label = st.selectbox("Select feature to spec out", feature_options)
    selected_idx = feature_options.index(selected_label)
    selected_rec = st.session_state.recommendations[selected_idx]

    st.markdown(f"""
    <div class="rec-card">
      <strong>{selected_rec.get('feature','')}</strong>
      <span class="badge badge-{selected_rec.get('priority','medium').lower()}" style="margin-left:8px;">{selected_rec.get('priority','')}</span>
      <p style="margin:0.4rem 0 0; color:#4a5568;">{selected_rec.get('description','')}</p>
      <p style="margin:0.2rem 0 0; font-size:0.82rem; color:#718096;">RICE: {selected_rec.get('rice_score','?')} · {selected_rec.get('estimated_time','?')}</p>
    </div>
    """, unsafe_allow_html=True)

    if st.button("📄 Generate Product Spec", type="primary", use_container_width=True):
        if not st.session_state.api_key:
            st.error("Enter your Cerebras API key in the sidebar.")
            return
        if not st.session_state.feedback_items and not st.session_state.jira_tickets:
            st.error("No customer feedback loaded. Go to Input Data and add some.")
            return

        with st.spinner(f"Writing spec for '{selected_rec.get('feature','')}' using your customer data…"):
            feedback_ctx = feedback_context_str()
            rec_detail = json.dumps(selected_rec, indent=2)

            prompt = f"""You are a senior product manager writing a detailed product specification.

FEATURE TO SPEC:
{rec_detail}

CUSTOMER FEEDBACK & TICKETS (use this as your source of truth):
{feedback_ctx}

Write a complete product spec. For every section, cite specific pieces of customer feedback that justify the design decision.

Respond with ONLY valid JSON:
{{
  "feature_name": "Full feature name",
  "one_liner": "One sentence description",
  "problem_statement": "The problem this solves, citing specific feedback",
  "ui_changes": {{
    "screens_affected": ["Screen1", "Screen2"],
    "new_components": [
      {{"component": "name", "description": "what it does and looks like", "location": "where in the UI"}}
    ],
    "modified_components": [
      {{"component": "name", "change": "what changes and why"}}
    ],
    "ux_notes": "Overall UX guidance and customer-cited rationale"
  }},
  "data_model_changes": {{
    "new_tables": [
      {{"table": "table_name", "fields": [{{"field": "name", "type": "string", "description": "purpose"}}], "reason": "why needed"}}
    ],
    "modified_tables": [
      {{"table": "existing_table", "add_fields": [{{"field": "name", "type": "string", "description": "purpose"}}], "reason": "why"}}
    ],
    "relationships": ["description of new/modified FK or join relationships"]
  }},
  "workflow_changes": {{
    "before": ["Step 1 old", "Step 2 old"],
    "after": ["Step 1 new", "Step 2 new"],
    "delta_summary": "What fundamentally changes in the user journey"
  }},
  "acceptance_criteria": [
    {{"id": "AC-1", "criterion": "Testable condition", "how_to_test": "Exact test steps"}}
  ],
  "out_of_scope": ["Thing 1 explicitly not included", "Thing 2"],
  "open_questions": ["Question 1 for eng or design"],
  "customer_evidence": ["Direct quote or paraphrase from feedback that motivated this spec"]
}}"""

            result_text = call_cerebras(prompt, "You are a product spec writer. Respond with valid JSON only.", temperature=0.0)
            if result_text:
                try:
                    spec = extract_json(result_text)
                    st.session_state.product_spec = spec
                    st.session_state.spec_feature = selected_rec.get("feature", "")
                    # Clear handoff when spec changes
                    st.session_state.handoff_prompt = None
                    st.success("Spec generated!")
                    st.rerun()
                except Exception as e:
                    st.error(f"Parse error: {e}")
                    st.text_area("Raw response", result_text, height=300)

    # ── Display spec ──────────────────────────
    if st.session_state.product_spec:
        spec = st.session_state.product_spec
        st.markdown("---")
        st.markdown(f"## 📋 Spec: {spec.get('feature_name', '')}")
        st.markdown(f"> *{spec.get('one_liner', '')}*")

        st.markdown(f"""<div class="summary-card"><p>{spec.get('problem_statement','')}</p></div>""", unsafe_allow_html=True)

        # UI Changes
        with st.expander("🖥 UI Changes", expanded=True):
            ui = spec.get("ui_changes", {})
            if ui.get("screens_affected"):
                st.markdown("**Screens affected:** " + ", ".join(ui["screens_affected"]))
            if ui.get("new_components"):
                st.markdown("**New components:**")
                for c in ui["new_components"]:
                    st.markdown(f"- **{c.get('component','')}** ({c.get('location','')}) — {c.get('description','')}")
            if ui.get("modified_components"):
                st.markdown("**Modified components:**")
                for c in ui["modified_components"]:
                    st.markdown(f"- **{c.get('component','')}** — {c.get('change','')}")
            if ui.get("ux_notes"):
                st.info(f"💡 {ui['ux_notes']}")

        # Data Model
        with st.expander("🗄 Data Model Changes", expanded=True):
            dm = spec.get("data_model_changes", {})
            if dm.get("new_tables"):
                st.markdown("**New tables:**")
                for t in dm["new_tables"]:
                    st.markdown(f"**`{t.get('table','')}`** — {t.get('reason','')}")
                    for f in t.get("fields", []):
                        st.markdown(f"  - `{f.get('field','')}` ({f.get('type','')}) — {f.get('description','')}")
            if dm.get("modified_tables"):
                st.markdown("**Modified tables:**")
                for t in dm["modified_tables"]:
                    st.markdown(f"**`{t.get('table','')}`** — {t.get('reason','')}")
                    for f in t.get("add_fields", []):
                        st.markdown(f"  - add `{f.get('field','')}` ({f.get('type','')})")
            if dm.get("relationships"):
                st.markdown("**Relationships:**")
                for r in dm["relationships"]:
                    st.markdown(f"- {r}")

        # Workflow
        with st.expander("🔄 Workflow Changes", expanded=True):
            wf = spec.get("workflow_changes", {})
            col1, col2 = st.columns(2)
            with col1:
                st.markdown("**Before**")
                for i, step in enumerate(wf.get("before", []), 1):
                    st.markdown(f"{i}. {step}")
            with col2:
                st.markdown("**After**")
                for i, step in enumerate(wf.get("after", []), 1):
                    st.markdown(f"{i}. {step}")
            if wf.get("delta_summary"):
                st.success(f"✅ {wf['delta_summary']}")

        # Acceptance Criteria
        with st.expander("✅ Acceptance Criteria", expanded=True):
            for ac in spec.get("acceptance_criteria", []):
                st.markdown(f"""
                <div class="ac-item">
                  <span class="ac-id">{ac.get('id','')}</span>
                  <span style="font-weight:600; color:{COLORS['text']}; font-size:0.88rem;">{ac.get('criterion','')}</span>
                  <div style="margin-top:0.4rem; font-size:0.82rem; color:{COLORS['text2']};">
                    🧪 {ac.get('how_to_test','')}
                  </div>
                </div>
                """, unsafe_allow_html=True)

        # Out of scope / open questions
        col1, col2 = st.columns(2)
        with col1:
            if spec.get("out_of_scope"):
                st.markdown("**❌ Out of Scope**")
                for o in spec["out_of_scope"]:
                    st.markdown(f"- {o}")
        with col2:
            if spec.get("open_questions"):
                st.markdown("**❓ Open Questions**")
                for q in spec["open_questions"]:
                    st.markdown(f"- {q}")

        if spec.get("customer_evidence"):
            st.markdown("**📣 Customer Evidence**")
            for e in spec["customer_evidence"]:
                st.markdown(f'<div class="chat-citation">{e}</div>', unsafe_allow_html=True)

        # Export
        st.markdown("---")
        md_spec = _spec_to_markdown(spec)
        st.download_button(
            "⬇ Export Spec as Markdown",
            md_spec,
            f"spec_{spec.get('feature_name','feature').replace(' ','_').lower()}.md",
            "text/markdown",
            use_container_width=True,
        )


def _spec_to_markdown(spec: Dict) -> str:
    lines = [
        f"# Product Spec: {spec.get('feature_name','')}",
        f"\n> {spec.get('one_liner','')}",
        f"\n## Problem Statement\n{spec.get('problem_statement','')}",
    ]
    ui = spec.get("ui_changes", {})
    lines.append("\n## UI Changes")
    lines.append(f"**Screens affected:** {', '.join(ui.get('screens_affected', []))}")
    lines.append("\n### New Components")
    for c in ui.get("new_components", []):
        lines.append(f"- **{c.get('component','')}** ({c.get('location','')}) — {c.get('description','')}")
    lines.append("\n### Modified Components")
    for c in ui.get("modified_components", []):
        lines.append(f"- **{c.get('component','')}** — {c.get('change','')}")
    if ui.get("ux_notes"):
        lines.append(f"\n> UX Note: {ui['ux_notes']}")

    dm = spec.get("data_model_changes", {})
    lines.append("\n## Data Model Changes")
    for t in dm.get("new_tables", []):
        lines.append(f"\n### New Table: `{t.get('table','')}`")
        lines.append(f"Reason: {t.get('reason','')}")
        for f in t.get("fields", []):
            lines.append(f"- `{f.get('field','')}` ({f.get('type','')}) — {f.get('description','')}")
    for t in dm.get("modified_tables", []):
        lines.append(f"\n### Modified Table: `{t.get('table','')}`")
        for f in t.get("add_fields", []):
            lines.append(f"- add `{f.get('field','')}` ({f.get('type','')})")

    wf = spec.get("workflow_changes", {})
    lines.append("\n## Workflow Changes")
    lines.append("\n### Before")
    for i, s in enumerate(wf.get("before", []), 1):
        lines.append(f"{i}. {s}")
    lines.append("\n### After")
    for i, s in enumerate(wf.get("after", []), 1):
        lines.append(f"{i}. {s}")
    lines.append(f"\n**Delta:** {wf.get('delta_summary','')}")

    lines.append("\n## Acceptance Criteria")
    for ac in spec.get("acceptance_criteria", []):
        lines.append(f"\n### {ac.get('id','')}: {ac.get('criterion','')}")
        lines.append(f"*How to test:* {ac.get('how_to_test','')}")

    lines.append("\n## Out of Scope")
    for o in spec.get("out_of_scope", []):
        lines.append(f"- {o}")

    lines.append("\n## Open Questions")
    for q in spec.get("open_questions", []):
        lines.append(f"- {q}")

    lines.append("\n## Customer Evidence")
    for e in spec.get("customer_evidence", []):
        lines.append(f"> {e}")

    lines.append(f"\n---\n*Generated by Cursor for PM on {datetime.now().strftime('%Y-%m-%d %H:%M')}*")
    return "\n".join(lines)

# ─────────────────────────────────────────────
#  TAB 6 — HANDOFF  (Coding Agent Handoff)
# ─────────────────────────────────────────────
def tab_handoff():
    st.markdown("## 🤖 Coding Agent Handoff")
    st.markdown("Convert your product spec into a structured engineering prompt ready to paste into **Cursor** or **Claude Code** — zero editing required.")

    if not st.session_state.product_spec:
        st.markdown('<div class="empty-state"><div class="empty-icon">🤖</div><h3>Generate a spec first</h3><p>Go to the <strong>Spec</strong> tab, select a feature, and generate a product spec.</p></div>', unsafe_allow_html=True)
        return

    spec = st.session_state.product_spec
    st.markdown(f"**Spec loaded:** {spec.get('feature_name', '')} — *{spec.get('one_liner', '')}*")

    if st.button("🤖 Generate Handoff Prompt", type="primary", use_container_width=True):
        if not st.session_state.api_key:
            st.error("Enter your Cerebras API key in the sidebar.")
            return

        with st.spinner("Generating atomic engineering tasks…"):
            feedback_ctx = feedback_context_str()
            spec_md = _spec_to_markdown(spec)

            prompt = f"""You are a senior engineering lead converting a product spec into an atomic coding agent prompt.

PRODUCT SPEC:
{spec_md}

CUSTOMER FEEDBACK (for justification):
{feedback_ctx}

Rules:
1. Break the implementation into atomic tasks — one logical code change per task.
2. Order tasks by dependency: foundational/backend changes first, then API, then frontend, then tests.
3. Each task must cite a specific piece of customer feedback as justification.
4. Be precise about file paths, function names, and component names.
5. Each acceptance criterion must be a runnable test or verifiable check.

Respond with ONLY valid JSON:
{{
  "feature_name": "Feature name",
  "agent_context": "2-3 sentence context paragraph to orient the coding agent",
  "tech_stack": {{"frontend": "e.g. Streamlit/React", "backend": "e.g. Express/Node", "database": "e.g. SQLite/Prisma", "ai": "Cerebras API"}},
  "tasks": [
    {{
      "task_id": "T-01",
      "title": "Short task title",
      "category": "Database | Backend | Frontend | Test",
      "file_or_component": "path/to/file.ts or ComponentName",
      "context": "Why this task exists, what the current state is",
      "what_to_build": "Precise description of what to add/change/create",
      "customer_justification": "This change is needed because users said: [exact quote or close paraphrase from feedback]",
      "acceptance_criteria": ["AC: runnable test or verifiable check"],
      "depends_on": ["T-00"]
    }}
  ],
  "final_check": "How to verify the entire feature end-to-end after all tasks are done"
}}"""

            result_text = call_cerebras(prompt, "You are an engineering task planner. Respond with valid JSON only.", temperature=0.0)
            if result_text:
                try:
                    handoff = extract_json(result_text)
                    st.session_state.handoff_prompt = handoff
                    st.success("Handoff prompt generated!")
                    st.rerun()
                except Exception as e:
                    st.error(f"Parse error: {e}")
                    st.text_area("Raw response", result_text, height=300)

    if st.session_state.handoff_prompt:
        handoff = st.session_state.handoff_prompt
        st.markdown("---")
        st.markdown(f"## 🤖 Handoff: {handoff.get('feature_name', '')}")

        st.markdown(f"""<div class="card"><p>{handoff.get('agent_context','')}</p></div>""", unsafe_allow_html=True)

        ts = handoff.get("tech_stack", {})
        if ts:
            cols = st.columns(len(ts))
            for col, (layer, tech) in zip(cols, ts.items()):
                col.metric(layer.title(), tech)

        tasks = handoff.get("tasks", [])
        st.markdown(f"### 📋 {len(tasks)} Atomic Tasks")

        cat_colors = {
            "Database": "#8b5cf6", "Backend": "#f59e0b",
            "Frontend": "#06b6d4", "Test": "#10b981"
        }
        for task in tasks:
            cat = task.get("category", "Backend")
            color = cat_colors.get(cat, COLORS['primary'])
            with st.expander(f"{task.get('task_id','')} — {task.get('title','')}", expanded=False):
                st.markdown(f"""
                <div class="task-card">
                  <div style="display:flex; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.9rem; align-items:center;">
                    <span class="task-id">{task.get('task_id','')}</span>
                    <span class="task-cat" style="background:{color}22; color:{color};">{cat}</span>
                    <span class="task-file">{task.get('file_or_component','')}</span>
                  </div>
                  <div class="task-label">Context</div>
                  <div class="task-body">{task.get('context','')}</div>
                  <div class="task-label">What to build</div>
                  <div class="task-body">{task.get('what_to_build','')}</div>
                  <div class="task-label">Customer justification</div>
                  <div style="background:rgba(245,158,11,0.08); border-left:3px solid {COLORS['warning']};
                              padding:0.5rem 0.75rem; border-radius:0 6px 6px 0; font-size:0.83rem;
                              color:#cbd5e1; font-style:italic; margin-top:0.25rem;">
                    💬 {task.get('customer_justification','')}
                  </div>
                </div>
                """, unsafe_allow_html=True)

                if task.get("acceptance_criteria"):
                    st.markdown("**Acceptance Criteria**")
                    for ac in task["acceptance_criteria"]:
                        st.markdown(f"- ✅ {ac}")

                if task.get("depends_on"):
                    st.markdown(f"**Depends on:** `{'`, `'.join(task['depends_on'])}`")

        if handoff.get("final_check"):
            st.success(f"🏁 **Final check:** {handoff['final_check']}")

        # ── Copy-to-clipboard ──────────────────
        st.markdown("---")
        st.markdown("### 📋 Copy & Export")

        prompt_md = _handoff_to_markdown(handoff)

        col1, col2 = st.columns(2)
        with col1:
            st.download_button(
                "⬇ Download as .md",
                prompt_md,
                f"handoff_{handoff.get('feature_name','').replace(' ','_').lower()}.md",
                "text/markdown",
                use_container_width=True,
            )
        with col2:
            # Show full prompt in a text area so user can Ctrl+A / Cmd+A and copy
            st.markdown("**Copy full prompt:**")

        st.text_area(
            "Select all and copy → paste into Cursor or Claude Code",
            value=prompt_md,
            height=300,
            label_visibility="collapsed",
            key="handoff_copy_area",
        )
        st.caption("Tip: click inside the box, then Ctrl+A (Cmd+A on Mac) → Ctrl+C to copy everything.")


def _handoff_to_markdown(handoff: Dict) -> str:
    ts = handoff.get("tech_stack", {})
    lines = [
        f"# Coding Agent Handoff: {handoff.get('feature_name','')}",
        f"\n## Context\n{handoff.get('agent_context','')}",
        "\n## Tech Stack",
    ]
    for layer, tech in ts.items():
        lines.append(f"- **{layer.title()}:** {tech}")

    lines.append(f"\n## Tasks ({len(handoff.get('tasks',[]))} atomic changes)\n")

    for task in handoff.get("tasks", []):
        lines += [
            f"---",
            f"### {task.get('task_id','')} — {task.get('title','')}",
            f"**Category:** {task.get('category','')}  ",
            f"**File/Component:** `{task.get('file_or_component','')}`",
            f"\n**Context:** {task.get('context','')}",
            f"\n**What to build:**\n{task.get('what_to_build','')}",
            f"\n**Customer justification:**\n> {task.get('customer_justification','')}",
        ]
        if task.get("acceptance_criteria"):
            lines.append("\n**Acceptance Criteria:**")
            for ac in task["acceptance_criteria"]:
                lines.append(f"- [ ] {ac}")
        if task.get("depends_on"):
            lines.append(f"\n**Depends on:** {', '.join(task['depends_on'])}")
        lines.append("")

    lines.append(f"\n---\n## Final End-to-End Check\n{handoff.get('final_check','')}")
    lines.append(f"\n---\n*Generated by Cursor for PM on {datetime.now().strftime('%Y-%m-%d %H:%M')}*")
    return "\n".join(lines)

# ─────────────────────────────────────────────
#  TAB 7 — ASK  (Conversational Discovery Chat)
# ─────────────────────────────────────────────
def tab_ask():
    st.markdown("## 💬 Ask Your Data")
    st.markdown("Ask natural questions about your product — every answer is grounded in your uploaded customer feedback. No hallucinations.")

    if not st.session_state.feedback_items and not st.session_state.jira_tickets:
        st.info("👈 Add customer feedback in the **Input Data** tab first. The AI answers using ONLY your data.")
        return

    feedback_ctx = feedback_context_str()

    # System prompt that enforces grounding
    SYSTEM = f"""You are a product discovery assistant. Your ONLY source of truth is the customer feedback below.

RULES:
1. Answer ONLY using the customer feedback provided. Do not use general knowledge.
2. Every claim must cite a specific feedback item (use the item number, e.g. "According to item 3…").
3. If no relevant feedback exists for a question, say exactly: "I don't have customer feedback that addresses this. Here's what I do have data on: [list topics you can answer]."
4. Never hallucinate, guess, or extrapolate beyond what the data says.
5. Be concise and direct. Use bullet points for lists.

CUSTOMER FEEDBACK:
{feedback_ctx}"""

    # ── Chat history display ──────────────────
    chat_container = st.container()
    with chat_container:
        if not st.session_state.chat_history:
            st.markdown(f"""
            <div class="empty-state">
              <div class="empty-icon">💬</div>
              <h3>Ask anything about your customers</h3>
              <p>Every answer is grounded in your uploaded feedback — no hallucinations, every claim cited.</p>
            </div>
            """, unsafe_allow_html=True)
        else:
            msgs_html = '<div class="chat-scroll"><div class="chat-wrap">'
            for msg in st.session_state.chat_history:
                if msg["role"] == "user":
                    msgs_html += f'<div class="chat-user-wrap"><div class="chat-user">{msg["content"]}</div></div>'
                else:
                    content = msg["content"].replace("\n", "<br>")
                    msgs_html += f'''<div class="chat-ai-wrap">
                      <div class="chat-avatar">🤖</div>
                      <div class="chat-ai">{content}</div>
                    </div>'''
            msgs_html += '</div></div>'
            st.markdown(msgs_html, unsafe_allow_html=True)

    st.markdown("---")

    # ── Quick-start prompts ───────────────────
    quick_qs = [
        "What should we build next?",
        "What are users' biggest pain points?",
        "What do users say about performance?",
        "Which feedback is most urgent?",
    ]
    quick_cols = st.columns(4)
    for col, q in zip(quick_cols, quick_qs):
        with col:
            st.markdown('<div class="quick-q">', unsafe_allow_html=True)
            if st.button(q, key=f"quick_{q[:20]}", use_container_width=True):
                st.session_state._pending_question = q
                st.rerun()
            st.markdown('</div>', unsafe_allow_html=True)

    # ── Input ────────────────────────────────
    with st.form("ask_form", clear_on_submit=True):
        user_q = st.text_input(
            "Ask a question",
            placeholder="e.g. What do users say about the onboarding flow?",
            label_visibility="collapsed",
        )
        col_send, col_clear = st.columns([5, 1])
        with col_send:
            submitted = st.form_submit_button("Send ➤", use_container_width=True)
        with col_clear:
            clear = st.form_submit_button("Clear", use_container_width=True)

    # Handle clear
    if clear:
        st.session_state.chat_history = []
        st.rerun()

    # Handle pending quick question (from quick-start buttons)
    pending = None
    if "_pending_question" in st.session_state:
        pending = st.session_state._pending_question
        del st.session_state._pending_question
    question = pending or (user_q.strip() if submitted and user_q.strip() else None)

    if question:
        st.session_state.chat_history.append({"role": "user", "content": question})

        # Build full message history for multi-turn
        messages = [{"role": "system", "content": SYSTEM}]
        for msg in st.session_state.chat_history:
            role = "user" if msg["role"] == "user" else "assistant"
            messages.append({"role": role, "content": msg["content"]})

        with st.spinner("Searching your customer data…"):
            answer = call_cerebras_with_history(messages, temperature=0.3)
            if answer:
                st.session_state.chat_history.append({"role": "ai", "content": answer})
                st.rerun()

    # ── Export chat ──────────────────────────
    if st.session_state.chat_history:
        st.markdown("---")
        chat_export = "\n\n".join([
            f"**{'You' if m['role']=='user' else 'AI'}:** {m['content']}"
            for m in st.session_state.chat_history
        ])
        st.download_button("⬇ Export chat as .md", chat_export, "discovery_chat.md", "text/markdown")

# ─────────────────────────────────────────────
#  TAB 8 — SAVED ANALYSES
# ─────────────────────────────────────────────
def tab_saved():
    st.markdown("## 📚 Your Saved Analyses")

    col_save, col_refresh = st.columns([3, 1])
    with col_save:
        if st.session_state.analysis_result:
            save_name = st.text_input("Save current analysis as", value=st.session_state.current_analysis_name)
            if st.button("💾 Save Current Analysis", type="primary"):
                payload = {
                    "name": save_name or f"Analysis {datetime.now().strftime('%Y-%m-%d')}",
                    "feedback": st.session_state.feedback_items,
                    "analysisType": st.session_state.analysis_result.get("analysis_type", "comprehensive"),
                    "result": st.session_state.analysis_result,
                    "recommendations": st.session_state.recommendations,
                    "roadmap": st.session_state.roadmap,
                }
                resp = backend_post("/api/analyses", payload)
                if resp and "analysis" in resp:
                    st.success(f"Saved: **{save_name}**")
                elif resp:
                    st.error(resp.get("error", "Save failed"))
    with col_refresh:
        if st.button("🔄 Refresh", key="refresh_saved"):
            st.rerun()

    st.markdown("---")
    resp = backend_get("/api/analyses")
    if not resp:
        return

    analyses = resp.get("analyses", [])
    if not analyses:
        st.info("No saved analyses yet. Run an analysis and save it!")
        return

    search = st.text_input("🔍 Search", placeholder="Search by name…")
    for analysis in analyses:
        if search and search.lower() not in analysis["name"].lower():
            continue
        created = datetime.fromisoformat(analysis["createdAt"].replace("Z", "+00:00")).strftime("%b %d, %Y %H:%M")
        with st.expander(f"📊 {analysis['name']} — {created}"):
            result_data = None
            if analysis.get("result"):
                try:
                    result_data = json.loads(analysis["result"]) if isinstance(analysis["result"], str) else analysis["result"]
                    if result_data.get("summary"):
                        st.markdown(f"*{result_data['summary']}*")
                except Exception:
                    pass

            col1, col2, col3 = st.columns(3)
            with col1:
                if st.button("📂 Load", key=f"load_{analysis['id']}"):
                    try:
                        st.session_state.analysis_result = result_data
                        recs = analysis.get("recommendations", "[]")
                        st.session_state.recommendations = json.loads(recs) if isinstance(recs, str) else recs
                        roadmap = analysis.get("roadmap", "[]")
                        st.session_state.roadmap = json.loads(roadmap) if isinstance(roadmap, str) else roadmap
                        fb = analysis.get("feedback", "[]")
                        st.session_state.feedback_items = json.loads(fb) if isinstance(fb, str) else fb
                        st.session_state.current_analysis_name = analysis["name"]
                        st.success(f"Loaded: {analysis['name']}")
                        st.rerun()
                    except Exception as e:
                        st.error(f"Load failed: {e}")
            with col2:
                if st.button("🔗 Share", key=f"share_{analysis['id']}"):
                    resp2 = backend_post("/api/share", {"analysisId": analysis["id"]})
                    if resp2 and "shareLink" in resp2:
                        token = resp2["shareLink"]["token"]
                        st.success("Link created!")
                        st.code(f"http://localhost:3001/share/{token}")
                    elif resp2:
                        st.error(resp2.get("error", "Failed"))
            with col3:
                if st.button("🗑 Delete", key=f"del_{analysis['id']}", type="secondary"):
                    backend_delete(f"/api/analyses/{analysis['id']}")
                    st.success("Deleted!")
                    st.rerun()

# ─────────────────────────────────────────────
#  TAB 9 — SHARED LINKS
# ─────────────────────────────────────────────
def tab_shared():
    st.markdown("## 📤 Shared Links")

    col1, col2 = st.columns([3, 1])
    with col2:
        if st.button("🔄 Refresh", key="refresh_shared"):
            st.rerun()

    resp = backend_get("/api/share")
    if not resp:
        return

    share_links = resp.get("shareLinks", [])
    if not share_links:
        st.info("No shared links yet. Go to **Your Analyses** to create one.")
        return

    for link in share_links:
        expires = datetime.fromisoformat(link["expiresAt"].replace("Z", "+00:00"))
        is_expired = expires < datetime.now(expires.tzinfo)
        status = "❌ Expired" if is_expired else "✅ Active"
        share_url = f"http://localhost:3001/share/{link['token']}"

        with st.expander(f"🔗 {link['analysis']['name']} — {status} — 👁 {link['viewCount']} views"):
            st.markdown(f"**Views:** {link['viewCount']}  |  **Expires:** {expires.strftime('%b %d, %Y')}")
            st.code(share_url)
            if not is_expired:
                st.markdown(f"[🌐 Open Share Page]({share_url})")
            if st.button("🗑 Delete Link", key=f"del_link_{link['id']}"):
                backend_delete(f"/api/share/{link['id']}")
                st.success("Deleted!")
                st.rerun()

# ─────────────────────────────────────────────
#  MAIN
# ─────────────────────────────────────────────
def main():
    if not st.session_state.token:
        show_auth()
        return

    show_sidebar()

    st.markdown("""
    <div class="pm-header">
      <h1>🚀 Cursor for PM</h1>
      <p>Turn customer feedback into shipped features — analysis, specs, and coding prompts in minutes</p>
    </div>
    """, unsafe_allow_html=True)

    # Workflow progress bar
    steps = [
        ("Input", bool(st.session_state.feedback_items or st.session_state.jira_tickets)),
        ("Analysis", bool(st.session_state.analysis_result)),
        ("Recommendations", bool(st.session_state.recommendations)),
        ("Roadmap", bool(st.session_state.roadmap)),
        ("Spec", bool(st.session_state.product_spec)),
        ("Handoff", bool(st.session_state.handoff_prompt)),
    ]
    step_html = ""
    for i, (name, done) in enumerate(steps):
        cls = "done" if done else "wf-step"
        if not done and i > 0 and steps[i-1][1]:
            cls = "active"
        step_html += f'<div class="wf-step {cls}"><div class="wf-dot"></div>{name}</div>'
        if i < len(steps) - 1:
            step_html += '<span class="wf-arrow">›</span>'
    st.markdown(f'<div class="workflow-bar">{step_html}</div>', unsafe_allow_html=True)

    tabs = st.tabs([
        "📥 Input Data",
        "🔍 Analysis",
        "💡 Recommendations",
        "📅 Roadmap",
        "📄 Spec",
        "🤖 Handoff",
        "💬 Ask",
        "📚 Your Analyses",
        "📤 Shared Links",
    ])

    with tabs[0]: tab_input()
    with tabs[1]: tab_analysis()
    with tabs[2]: tab_recommendations()
    with tabs[3]: tab_roadmap()
    with tabs[4]: tab_spec()
    with tabs[5]: tab_handoff()
    with tabs[6]: tab_ask()
    with tabs[7]: tab_saved()
    with tabs[8]: tab_shared()


if __name__ == "__main__":
    main()
