# ProdAI — Product Documentation v1.0

**Document Version:** 1.0  
**Date:** June 2026  
**Author:** Engineering Team  
**Status:** Living Document

---

## Table of Contents

1. [Product Overview](#1-product-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Tech Stack](#3-tech-stack)
4. [Project Structure](#4-project-structure)
5. [How the Product Runs — End to End](#5-how-the-product-runs--end-to-end)
6. [Authentication & Authorization](#6-authentication--authorization)
7. [AI / LLM Integration](#7-ai--llm-integration)
8. [Tab-by-Tab Feature Reference](#8-tab-by-tab-feature-reference)
9. [Backend API Reference](#9-backend-api-reference)
10. [Database Schema](#10-database-schema)
11. [State Management](#11-state-management)
12. [Payments & Subscription Model](#12-payments--subscription-model)
13. [Third-Party Integrations](#13-third-party-integrations)
14. [Environment Variables](#14-environment-variables)
15. [Deployment Architecture](#15-deployment-architecture)
16. [Security Model](#16-security-model)
17. [Developer Setup Guide](#17-developer-setup-guide)
18. [Monitoring & Observability](#18-monitoring--observability)
19. [Known Limitations & Future Work](#19-known-limitations--future-work)

---

## 1. Product Overview

### 1.1 What is ProdAI?

ProdAI is an AI-powered product management platform that transforms raw customer feedback and engineering tickets into prioritized features, roadmaps, PRDs, and developer-ready tickets — in minutes rather than days.

The core value proposition is speed and quality of PM output: a product manager pastes customer feedback, ProdAI runs multi-type AI analysis, scores features with the RICE framework, builds a Now/Next/Later roadmap, generates a full PRD, and creates Jira-ready developer tickets — all from a single workflow.

**Tagline:** *Turn customer feedback into a prioritized roadmap in 2 minutes.*

### 1.2 Target Audience

| Persona | Description | Key Use Case |
|---|---|---|
| Solo PM | PM at startup managing product alone | Weekly feedback digests → roadmap |
| Founder-as-PM | Technical founder building 0→1 | Validate user pain points quickly |
| PM Team | Product org at growth-stage company | Standardize output format, share with stakeholders |
| Developer-turned-PM | Eng lead taking on product ownership | Generate specs and tickets without PM experience |

### 1.3 Core Workflow

The product follows a linear pipeline from raw data to actionable output:

```
Customer Feedback / Jira Tickets
         ↓
   [Tab 1] Input Data
         ↓
   [Tab 2] AI Analysis
         ↓
   [Tab 3] RICE Recommendations
         ↓
   [Tab 4] Roadmap
         ↓
   [Tab 5] Product Spec  ──→  [Tab 6] Dev Handoff
         ↓
   [Tab 10] PRD         ──→  [Tab 11] Dev Tickets → Jira
         ↓
   [Tab 13] Outcome Tracking
```

Supplementary capabilities (save, share, ask AI, account) run alongside this pipeline.

### 1.4 Subscription Tiers

| Feature | Free | Pro |
|---|---|---|
| Analyses per month | 3 | Unlimited |
| AI queries per day | 10 | Unlimited (soft 500/month) |
| Saved analyses | 1 | Unlimited |
| Now/Next/Later roadmap | ✓ | ✓ |
| PRD generation | Preview only (5 tickets) | Full document |
| Dev handoff | ✓ | ✓ |
| Jira push integration | ✗ | ✓ |
| Shareable links | ✗ | ✓ |
| Outcome tracking | ✗ | ✓ |
| Priority support | ✗ | ✓ |

**Pricing:** Pro plan billed monthly via Razorpay (INR-primary market). Stripe integration exists for international billing.

---

## 2. Architecture Overview

### 2.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     BROWSER / CLIENT                    │
│                                                         │
│   Next.js 16 App (React 18 + TypeScript + Tailwind)    │
│   ┌──────────┐  ┌──────────┐  ┌──────────────────────┐ │
│   │ App      │  │ Workflow  │  │   15 Dashboard Tabs  │ │
│   │ Context  │  │ Context  │  │   (React Components) │ │
│   └──────────┘  └──────────┘  └──────────────────────┘ │
│            │                            │               │
│            └────────────────────────────┘               │
│                       IndexedDB (local draft cache)      │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTPS (JWT Bearer)
                       │
┌──────────────────────▼──────────────────────────────────┐
│                 Next.js API Routes (/api/backend/*)      │
│                  (Reverse proxy to Express backend)      │
└──────────────────────┬──────────────────────────────────┘
                       │ HTTP (internal)
                       │
┌──────────────────────▼──────────────────────────────────┐
│               Express + TypeScript Backend               │
│               (Railway / Render / Heroku)                │
│                                                         │
│  ┌──────┐ ┌──────────┐ ┌──────┐ ┌──────┐ ┌─────────┐ │
│  │ Auth │ │ Analyses │ │  AI  │ │Share │ │ Payment │ │
│  └──────┘ └──────────┘ └──────┘ └──────┘ └─────────┘ │
│  ┌──────┐ ┌──────────┐ ┌──────┐ ┌──────┐             │
│  │ Jira │ │ Outcomes │ │Email │ │Admin│             │
│  └──────┘ └──────────┘ └──────┘ └──────┘             │
└──────────────────────┬──────────────────────────────────┘
          ┌────────────┼────────────┐
          │            │            │
    ┌─────▼────┐ ┌─────▼────┐ ┌────▼──────────┐
    │ Supabase │ │Cerebras  │ │  Razorpay /   │
    │(Postgres)│ │ AI API   │ │  Stripe / LS  │
    └──────────┘ └──────────┘ └───────────────┘
```

### 2.2 Request Lifecycle

A typical authenticated API request flows as follows:

1. **Browser** sends `POST /api/backend/ai/chat` with `Authorization: Bearer <access_token>`
2. **Next.js API route** (`/api/backend/[...path]/route.ts`) forwards the request to `http://localhost:3001/api/ai/chat` (backend internal URL)
3. **Express middleware** (`middleware.ts`) verifies the JWT signature and attaches `req.user`
4. **Express route handler** applies rate limiting, then calls the Cerebras API
5. **Cerebras API** returns an AI completion
6. **Express** returns JSON to Next.js, which proxies it back to the browser

### 2.3 Data Storage Strategy

| Data Type | Where Stored | Why |
|---|---|---|
| User accounts, saved analyses | Supabase (Postgres) | Persistent, relational, multi-device |
| In-progress session data | React Context (in-memory) | Fast, no server round-trip during workflow |
| Draft/cache across tabs | IndexedDB (browser) | Survives refresh without re-running AI |
| Share link views (counter) | Supabase | Accurate view tracking |
| AI response cache | In-memory (LRU, 200 entries) | Reduce Cerebras API cost |

---

## 3. Tech Stack

### 3.1 Frontend

| Technology | Version | Purpose |
|---|---|---|
| Next.js | ^16.2.3 | React framework, SSR for share pages, API proxy |
| React | ^18 | UI component library |
| TypeScript | ^5 | Static typing across all frontend code |
| Tailwind CSS | ^3.4.1 | Utility-first CSS framework |
| React Context API | (built-in) | Global state management (AppContext, WorkflowContext) |

### 3.2 Backend

| Technology | Version | Purpose |
|---|---|---|
| Node.js | 18+ LTS | JavaScript runtime |
| Express.js | ^4.18.2 | HTTP server framework |
| TypeScript | ^5.3.2 | Static typing |
| Prisma | latest | ORM for PostgreSQL |
| bcryptjs | ^2.4.3 | Password hashing |
| jsonwebtoken | ^9.0.2 | JWT generation & verification |
| nodemailer | ^8.0.5 | Transactional email |
| express-rate-limit | ^8.3.2 | API rate limiting |
| cors | ^2.8.5 | Cross-origin resource sharing |

### 3.3 Infrastructure & Services

| Service | Purpose |
|---|---|
| Supabase (PostgreSQL) | Managed database, Row-Level Security |
| Cerebras API | Primary LLM inference (gpt-oss-120b) |
| Razorpay | Primary payment processor (INR subscriptions) |
| Stripe | Secondary/international payment processor |
| LemonSqueezy | Alternative payment processor (legacy) |
| Vercel | Frontend hosting (recommended) |
| Railway / Render | Backend hosting (recommended) |
| Gmail SMTP | Transactional email delivery |
| PostHog | Product analytics (instrumented, activation optional) |

---

## 4. Project Structure

```
prodai/
│
├── backend/                          # Express + TypeScript backend server
│   ├── server.ts                     # Main entry point: Express app, all route registration, share page SSR
│   ├── auth.ts                       # /auth/* routes: signup, login, JWT refresh, password reset
│   ├── middleware.ts                 # JWT authentication middleware (verifyToken)
│   ├── ai.ts                         # /api/ai/* routes: Cerebras API calls, rate limiting, caching
│   ├── analyses.ts                   # /api/analyses/* routes: CRUD for saved analyses
│   ├── share.ts                      # /api/share/* routes: share link creation/deletion/view tracking
│   ├── jira.ts                       # /api/jira/* routes: Jira OAuth 2.0 + issue management
│   ├── razorpay.ts                   # /api/payments/* routes: Razorpay subscription + webhook
│   ├── stripe.ts                     # Stripe webhook handlers (legacy)
│   ├── lemonsqueezy.ts               # LemonSqueezy webhook handlers (legacy)
│   ├── email.ts                      # Email sending functions (welcome, password reset, pro welcome)
│   ├── outcomes.ts                   # /api/outcomes/* routes: outcome tracking entries
│   ├── pipelineRuns.ts               # /api/pipeline-runs/* routes: workflow execution history
│   ├── supabase.ts                   # Supabase client initialization
│   ├── schema.prisma                 # Prisma database schema
│   ├── package.json                  # Backend npm dependencies
│   └── migrations/                   # Prisma migration files
│
├── frontends/                        # Next.js 16 frontend
│   ├── app/                          # Next.js App Router
│   │   ├── layout.tsx                # Root layout with AppProvider
│   │   ├── page.tsx                  # Landing page (/)
│   │   ├── dashboard/
│   │   │   └── page.tsx              # Main authenticated app — tab shell
│   │   ├── login/page.tsx            # Login form
│   │   ├── signup/page.tsx           # Signup form
│   │   ├── pricing/page.tsx          # Pricing page
│   │   ├── reset-password/page.tsx   # Password reset form
│   │   ├── share/
│   │   │   └── [token]/page.tsx      # Public share page (client-side rendering)
│   │   └── api/
│   │       └── backend/
│   │           └── [...path]/route.ts # Reverse proxy to Express backend
│   │
│   ├── components/
│   │   ├── tabs/                     # One component per dashboard tab
│   │   │   ├── TabHome.tsx           # Tab 0: Onboarding & workflow guide
│   │   │   ├── TabInput.tsx          # Tab 1: Input feedback & Jira tickets
│   │   │   ├── TabAnalysis.tsx       # Tab 2: Run AI analysis
│   │   │   ├── TabRecommendations.tsx # Tab 3: RICE-scored feature recommendations
│   │   │   ├── TabRoadmap.tsx        # Tab 4: Now/Next/Later roadmap builder
│   │   │   ├── TabSpec.tsx           # Tab 5: Product spec generator
│   │   │   ├── TabHandoff.tsx        # Tab 6: Developer handoff document
│   │   │   ├── TabAsk.tsx            # Tab 7: Free-form AI chat
│   │   │   ├── TabSaved.tsx          # Tab 8: Saved analyses list
│   │   │   ├── TabShare.tsx          # Tab 9: Share link management
│   │   │   ├── TabPRD.tsx            # Tab 10: PRD generator
│   │   │   ├── TabDevTickets.tsx     # Tab 11: Developer tickets
│   │   │   ├── TabProfile.tsx        # Tab 12: Account & billing
│   │   │   ├── TabOutcome.tsx        # Tab 13: Outcome/KPI tracking
│   │   │   └── TabStrategicDevTickets.tsx # Tab 14: Strategic-level tickets
│   │   │
│   │   ├── Sidebar.tsx               # Left navigation with tab icons + labels
│   │   ├── JiraConnect.tsx           # Jira OAuth connection flow UI
│   │   ├── PlanGate.tsx              # Paywall wrapper component
│   │   ├── UpgradeModal.tsx          # Upgrade CTA modal
│   │   ├── AppTour.tsx               # Multi-step onboarding guided tour
│   │   └── MagicInsight.tsx          # AI insight suggestion cards
│   │
│   ├── contexts/
│   │   ├── AppContext.tsx            # Global state: user, feedback, analysis results, tabs
│   │   └── WorkflowContext.tsx       # Workflow step completion tracking
│   │
│   ├── lib/
│   │   ├── api.ts                    # Authenticated HTTP client with JWT auto-refresh
│   │   ├── types.ts                  # All TypeScript interfaces and types
│   │   ├── prompts.ts                # AI prompt builder functions for each feature
│   │   ├── pipeline.ts               # Multi-step data processing pipeline
│   │   ├── revenueEngine.ts          # Revenue impact calculation logic
│   │   ├── outcomeEngine.ts          # Outcome tracking & measurement logic
│   │   ├── confidenceEngine.ts       # RICE confidence scoring logic
│   │   ├── learningEngine.ts         # Pattern recognition from past analyses
│   │   ├── rootCauseEngine.ts        # Root cause analysis from feedback
│   │   ├── taskGenerator.ts          # Dev task generation from recommendations
│   │   ├── demoData.ts               # Sample data used during onboarding tour
│   │   ├── db.ts                     # IndexedDB wrapper for local draft caching
│   │   └── integrations/
│   │       ├── jira.ts               # Jira REST API client
│   │       ├── slack.ts              # Slack webhook client
│   │       └── analytics.ts          # PostHog analytics helpers
│   │
│   ├── hooks/                        # Custom React hooks
│   ├── public/                       # Static assets (images, icons, fonts)
│   ├── package.json                  # Frontend npm dependencies
│   └── globals.css                   # Global CSS + Tailwind base + CSS custom properties
│
├── PRODUCT_DOCUMENTATION_v1.md       # This document
├── README.md                         # High-level project overview
├── QUICK-START.md                    # 5-minute dev environment setup
├── DEPLOYMENT-GUIDE.md               # Production deployment steps
├── CUSTOMIZATION-GUIDE.md            # Whitelabel / customization instructions
└── prodai-linkedin-banner.html       # Marketing asset
```

---

## 5. How the Product Runs — End to End

### 5.1 Application Bootstrap

**Frontend startup:**

1. Next.js server starts, serving the app from `frontends/app/`
2. `app/layout.tsx` wraps every page with `<AppProvider>` (global state) and `<WorkflowProvider>` (progress tracking)
3. On first load, `AppContext` checks `localStorage` for a stored JWT access token
4. If a valid token exists, the user is considered logged in; the dashboard is accessible
5. If no token (or expired), the user is redirected to `/login`

**Backend startup:**

1. `backend/server.ts` reads all env vars from `.env.local`
2. Prisma client is initialized and connected to Supabase PostgreSQL
3. CORS is configured for allowed origins (frontend URLs)
4. All route modules are registered (`auth`, `ai`, `analyses`, `share`, `jira`, `razorpay`, `outcomes`, `pipelineRuns`)
5. Rate limiting middleware is applied globally and per-route
6. Server listens on `PORT` (default 3001)

### 5.2 Complete User Journey (Golden Path)

#### Step 1 — Sign Up

- User visits `/signup`, enters email + password
- Frontend calls `POST /auth/signup`
- Backend hashes password (bcrypt, 12 rounds), creates `User` record in Supabase
- Backend sends welcome email via SMTP
- Returns JWT access token + refresh token
- Frontend stores tokens in `localStorage`, redirects to `/dashboard`

#### Step 2 — Home Tab (Onboarding)

- User lands on Tab 0 (`TabHome.tsx`)
- Sees the 6-step workflow guide: Input → Analyze → Recommend → Roadmap → PRD → Tickets
- Optional guided tour (`AppTour.tsx`) walks through each feature with demo data (`demoData.ts`)
- User clicks "Start" to go to Tab 1

#### Step 3 — Input Data (Tab 1)

- User pastes raw text feedback (one item per line) or uploads a CSV
- Optionally connects Jira (OAuth 2.0) and imports issues
- Items appear in a list with type badges (feedback vs. ticket)
- Data is stored in `AppContext.state.feedbackItems` and `AppContext.state.jiraTickets` (in-memory)
- Also persisted to IndexedDB so a page refresh doesn't lose the data

#### Step 4 — AI Analysis (Tab 2)

- User selects analysis type: **Feature Requests**, **Pain Points**, or **Comprehensive**
- Clicks "Run Analysis"
- Frontend calls `prompts.ts` to build the AI prompt from all feedback items
- `POST /api/ai/chat` is sent to the backend
- Backend checks: rate limit not exceeded, daily quota not exceeded
- Backend calls Cerebras API (`gpt-oss-120b` model, temperature 0.0)
- Response is parsed from JSON into `AnalysisResult` type
- Stored in `AppContext.state.analysisResult`
- Tab shows themes, pain points, feature requests, strategic insights

#### Step 5 — RICE Recommendations (Tab 3)

- User sets number of recommendations (e.g., 5) and team size
- Frontend builds RICE scoring prompt from the analysis result
- `POST /api/ai/chat` → Cerebras returns a ranked JSON array
- Each item has: `title`, `description`, `reach`, `impact`, `confidence`, `effort`, `riceScore`, `category`, `priority`, `successMetrics`, `teamNeeded`
- Displayed as ranked cards with RICE score breakdown
- User can re-generate with different parameters

#### Step 6 — Roadmap (Tab 4)

- User clicks "Generate Roadmap"
- Frontend sends recommendations to AI with roadmap prompt
- Response is a Now/Next/Later structure with features per horizon
- Each card shows: feature name, description, key fields (effort, impact, RICE, horizon), structured as a table
- User can manually drag/reorder features between horizons
- Export options: JSON, CSV, Markdown (Pro only)

#### Step 7 — PRD (Tab 10)

- User selects a feature from recommendations, clicks "Generate PRD"
- AI generates a full Product Requirements Document:
  - Executive Summary
  - Problem Statement
  - User Personas
  - User Stories (with acceptance criteria)
  - Success Metrics / KPIs
  - Timeline
  - Risks & Mitigations
  - Out of Scope
- Free users see a preview (5 dev tickets limit); Pro users get the full document
- Export as Markdown or copy to clipboard

#### Step 8 — Product Spec (Tab 5)

- User enters a feature name
- AI generates a detailed spec:
  - Problem statement
  - Proposed solution
  - UI/UX changes
  - Data model changes
  - API changes
  - Workflow diagram (text)
  - Edge cases
  - Acceptance criteria

#### Step 9 — Developer Handoff (Tab 6)

- AI generates categorized developer tasks from the spec:
  - **Database:** Schema changes, migrations
  - **Backend:** New API endpoints, business logic
  - **Frontend:** UI components, state changes
  - **Testing:** Unit tests, integration tests
  - **Observability:** Logging, metrics
  - **Infrastructure:** Deployment, env vars
- Each task has an estimated effort and description

#### Step 10 — Developer Tickets (Tab 11)

- AI generates structured Jira-compatible tickets:
  - **Epics** → **Stories** → **Tasks**
  - Each story has story points, acceptance criteria, and traceability to feedback
- Pro users can push tickets directly to their connected Jira project via `POST /api/jira/create-issue`

#### Step 11 — Save Analysis (Tab 8)

- User clicks "Save Analysis" (available from multiple tabs)
- `POST /api/analyses` sends the full analysis state (feedback, result, recommendations, roadmap, PRD, spec, handoff) as JSON
- Stored in Supabase `analyses` table
- Free users limited to 1 saved analysis; additional saves trigger an upgrade modal

#### Step 12 — Share (Tab 9)

- User creates a share link for a saved analysis
- `POST /api/share` creates a `ShareLink` record with a unique token and expiry (7-day default)
- Public URL: `https://tryprodai.com/share/<token>`
- Visiting the public URL: Next.js fetches share data from backend, renders a read-only view of the analysis (no login required)
- View count is incremented on each visit

#### Step 13 — Ask AI (Tab 7)

- Multi-turn chat interface
- User can ask follow-up questions about their product, feedback, or recommendations
- Each message is sent to `/api/ai/chat` with full conversation history
- Rate limited: 20 requests/hour

#### Step 14 — Outcome Tracking (Tab 13)

- After a feature is shipped, user logs it in Outcome Tracking
- Records: feature name, ship date, target KPI, actual KPI, status (on track / at risk / achieved)
- `POST /api/outcomes` saves to Supabase
- Dashboard shows portfolio view of shipped features vs. targets

---

## 6. Authentication & Authorization

### 6.1 Authentication Flow

**Registration:**
```
POST /auth/signup
  → validate email + password
  → check email not already registered
  → bcrypt hash password (12 rounds)
  → INSERT user into Supabase
  → send welcome email
  → issue access token (15min) + refresh token (30 days)
  → return { accessToken, refreshToken, user: { id, email, plan } }
```

**Login:**
```
POST /auth/login
  → find user by email
  → bcrypt.compare(password, hash)
  → if match: issue new access token + refresh token
  → return { accessToken, refreshToken, user }
```

**Token Refresh:**
```
POST /auth/refresh
  → verify refresh token signature
  → if valid and not expired: issue new access token
  → return { accessToken }
```

**Frontend token handling (`lib/api.ts`):**
- Every API call attaches `Authorization: Bearer <accessToken>`
- If a 401 is received, `api.ts` automatically calls `/auth/refresh`
- If refresh succeeds: retry original request with new token
- If refresh fails: clear tokens, redirect to `/login`

### 6.2 JWT Structure

```json
{
  "userId": "uuid",
  "email": "user@example.com",
  "plan": "free",
  "iat": 1234567890,
  "exp": 1234568790
}
```

Signed with `JWT_SECRET` using HMAC-SHA256.

### 6.3 Password Reset

```
POST /auth/password-reset
  → find user by email
  → generate signed reset token (expires 1 hour)
  → send email with reset link: /reset-password?token=<token>

POST /auth/password-reset/:token
  → verify token signature and expiry
  → hash new password
  → UPDATE user.password in Supabase
  → invalidate reset token
```

### 6.4 OAuth 2.0 Integrations

| Provider | Scope | Used For |
|---|---|---|
| Google | `email`, `profile` | Social signup/login |
| Slack | `identity.basic`, `identity.email` | Workspace identity (future) |
| Jira (Atlassian) | `read:jira-work`, `write:jira-work` | Import issues, push tickets |

OAuth flow:
1. Frontend redirects to `GET /auth/<provider>` → backend builds OAuth URL → 302 redirect to provider
2. Provider redirects back to `/auth/<provider>/callback`
3. Backend exchanges code for access token, fetches user profile
4. Backend finds or creates user, issues ProdAI JWT, redirects to frontend with token in URL fragment

### 6.5 Authorization (Plan Gates)

Authorization is enforced on both frontend and backend:

**Frontend (`PlanGate.tsx`):**
- Wraps Pro-only UI sections
- Reads `user.plan` from AppContext
- Shows upgrade modal if user is on free plan

**Backend (middleware):**
- Rate limiting enforced per user
- Free plan daily AI limit: 10 queries/day
- Free plan monthly analysis limit: 3 analyses/month
- Jira issue creation requires `user.plan === 'pro'`
- Saved analysis limit: 1 for free, unlimited for pro

---

## 7. AI / LLM Integration

### 7.1 Cerebras API

**Provider:** Cerebras Systems  
**Model:** `gpt-oss-120b` (primary), `llama-3.1-8b` (fallback)  
**API Format:** OpenAI-compatible chat completions  
**Endpoint:** `https://api.cerebras.ai/v1/chat/completions`  
**Authentication:** `Authorization: Bearer <CEREBRAS_API_KEY>`

**Why Cerebras?**
Cerebras provides very fast inference (lower latency than hosted GPT-4) at competitive cost. The product uses temperature=0.0 for analysis features to ensure deterministic, reproducible outputs.

### 7.2 AI Features by Tab

#### Analysis (Tab 2)
```
Input:  feedbackItems[], jiraTickets[], analysisType
System: "You are a senior product analyst. Analyze customer feedback and Jira tickets."
User:   [formatted feedback] + [analysis type instructions]
Output: JSON { themes[], painPoints[], featureRequests[], strategicInsights[], summary }
Temp:   0.0 (deterministic)
```

#### RICE Recommendations (Tab 3)
```
Input:  analysisResult, numRecommendations, teamSize
System: "You are a product strategy expert specializing in prioritization."
User:   [analysis summary] + "Generate {n} RICE-scored recommendations for team of {size}"
Output: JSON Recommendation[] with reach, impact, confidence, effort, riceScore
Temp:   0.0
```

#### Roadmap (Tab 4)
```
Input:  Recommendation[]
System: "You are a product roadmap specialist."
User:   [recommendations] + "Organize into Now/Next/Later horizons with effort estimates"
Output: JSON { now: [], next: [], later: [] } with feature cards per horizon
Temp:   0.0
```

#### PRD Generator (Tab 10)
```
Input:  analysisResult, recommendations, selectedFeature, teamContext
System: "You are a senior product manager writing a formal PRD."
User:   [full context] + "Write a complete PRD document"
Output: Markdown PRD with sections: overview, personas, user stories, success metrics, timeline, risks
Temp:   0.2 (slight variation for narrative quality)
```

#### Product Spec (Tab 5)
```
Input:  featureName, analysisResult
System: "You are a technical product manager writing a feature specification."
User:   [context] + "Write a detailed spec for: {featureName}"
Output: JSON spec with problemStatement, solution, uiChanges, dataModel, apiChanges, edgeCases, acceptanceCriteria
Temp:   0.0
```

#### Dev Handoff (Tab 6)
```
Input:  spec, recommendations
System: "You are a senior engineer reviewing a product spec."
User:   [spec] + "Generate categorized dev tasks"
Output: JSON { database[], backend[], frontend[], testing[], observability[], infrastructure[] }
Temp:   0.0
```

#### Developer Tickets (Tab 11)
```
Input:  Recommendation[]
System: "You are a technical project manager creating Jira tickets."
User:   [recommendations] + "Generate Epics → Stories → Tasks hierarchy"
Output: JSON Epic[] with Story[] nested, each with storyPoints, acceptanceCriteria, feedbackTraceability
Temp:   0.0
```

#### Ask AI (Tab 7)
```
Input:  conversationHistory[], userMessage, [optional: currentAnalysisContext]
System: "You are ProdAI, an expert product management assistant."
User:   [conversationHistory] + userMessage
Output: Free-form text response
Temp:   0.7 (conversational variety)
```

### 7.3 Caching

| Property | Value |
|---|---|
| Cache key | SHA256(messages + model + temperature) |
| TTL | 30 minutes |
| Max entries | 200 (LRU eviction) |
| Scope | In-memory (backend process) — resets on restart |
| Only cached when | temperature === 0 (deterministic) |

### 7.4 Rate Limiting

| Limit | Value | Enforcement |
|---|---|---|
| Free plan daily AI queries | 10/day | Backend, counter reset at midnight UTC |
| Pro plan monthly AI queries | 500/month (soft) | Backend warning at 450 |
| Per-user hourly limit | 20 requests/hour | express-rate-limit middleware |
| Global hourly limit | 1000 requests/hour | express-rate-limit on /api/ai/* |

### 7.5 Error Handling & Retries

- Exponential backoff: 1s → 2s → 4s (3 attempts) on 429 or 5xx from Cerebras
- Timeout: 30 seconds per Cerebras request
- On sustained failure: return error to frontend with message "AI is temporarily unavailable, please try again"
- Failed requests are never cached

---

## 8. Tab-by-Tab Feature Reference

### Tab 0 — Home (`TabHome.tsx`)

**Purpose:** Onboarding and workflow orientation

**Features:**
- Visual 6-step workflow diagram showing the full ProdAI pipeline
- "Load demo data" button to populate Tab 1 with sample feedback (uses `demoData.ts`)
- Workflow completion progress tracker (WorkflowContext)
- Quick-start shortcuts to jump directly to any step
- Guided product tour trigger (AppTour.tsx — multi-step overlay)

**State read:** `workflowContext.completedSteps`, `appState.user`  
**State write:** Demo data → `appState.feedbackItems`

---

### Tab 1 — Input Data (`TabInput.tsx`)

**Purpose:** Data ingestion — get customer feedback and engineering tickets into the system

**Features:**
- **Text input:** Paste raw feedback (one item per line); auto-parsed into `FeedbackItem[]`
- **CSV upload:** Drag-and-drop or file picker; columns: `source`, `text`, `date`, `priority`
- **Jira integration:** Connect Jira account (OAuth), select project, import issues as `JiraTicket[]`
- **Manual entry:** Add single feedback items with source tag (e.g., "Customer Call", "Support Ticket", "NPS Survey")
- **Item list:** View all added items with source badges, delete individual items
- **Item count badge:** Shows total feedback + ticket count

**State read:** `appState.feedbackItems`, `appState.jiraTickets`  
**State write:** `appState.feedbackItems`, `appState.jiraTickets`  
**API calls:** `GET /api/jira/issues` (Jira import)  
**Local persistence:** IndexedDB draft cache updated on every change

---

### Tab 2 — AI Analysis (`TabAnalysis.tsx`)

**Purpose:** Run AI analysis on input data to extract structured insights

**Analysis Types:**
| Type | Focus | Output |
|---|---|---|
| Feature Requests | What users want | Feature themes, frequency, user segments |
| Pain Points | What frustrates users | Pain clusters, severity, affected personas |
| Comprehensive | Everything | Both above + strategic opportunities |

**Process:**
1. User selects analysis type
2. Frontend calls `prompts.buildAnalysisPrompt(feedbackItems, jiraTickets, type)`
3. Sends to `POST /api/ai/chat`
4. Progress indicator shown during AI call (streaming visual, not actual streaming)
5. Response parsed and displayed in structured sections

**Output sections:**
- **Summary:** 2-3 sentence executive summary
- **Themes:** Top recurring themes with frequency count
- **Pain Points:** Frustrations ranked by severity
- **Feature Requests:** Requested features with supporting feedback quotes
- **Strategic Insights:** High-level recommendations

**State read:** `appState.feedbackItems`, `appState.jiraTickets`  
**State write:** `appState.analysisResult`  
**API calls:** `POST /api/ai/chat`

---

### Tab 3 — Recommendations (`TabRecommendations.tsx`)

**Purpose:** Generate RICE-scored, prioritized feature recommendations

**Configuration:**
- Number of recommendations: 3, 5, 7, or 10
- Team size: 1, 2-5, 5-15, 15+ (affects Effort scoring calibration)

**RICE Score Formula:**
```
RICE = (Reach × Impact × Confidence) / Effort

Where:
  Reach      = Estimated # users affected per month (1-10000)
  Impact     = Business impact (0.25 / 0.5 / 1 / 2 / 3)
  Confidence = % certainty (0-100%)
  Effort     = Person-months of work (0.5 - 12)
```

**Output per recommendation:**
- Feature title and description
- RICE score breakdown (each component visible)
- Priority category (Critical / High / Medium / Low)
- Feature category (e.g., Core Product, Growth, Infrastructure)
- Success metrics
- Team roles needed
- Supporting feedback quotes

**Actions:**
- Re-generate (different parameters)
- Select feature → go to Spec (Tab 5)
- Select features → generate Roadmap (Tab 4)

**State read:** `appState.analysisResult`  
**State write:** `appState.recommendations`  
**API calls:** `POST /api/ai/chat`

---

### Tab 4 — Roadmap (`TabRoadmap.tsx`)

**Purpose:** Organize features into a Now/Next/Later strategic roadmap

**Horizons:**
| Horizon | Timeframe | Criteria |
|---|---|---|
| Now | 0–3 months | High RICE, low effort, currently feasible |
| Next | 3–9 months | High strategic value, some dependency |
| Later | 9+ months | Long-term vision, complex/uncertain |

**Card structure per feature:**
- Feature name
- Description
- Structured field table (RICE score, effort weeks, impact level, horizon)
- Dependencies (if any)

**Interactions:**
- AI auto-assigns features to horizons based on RICE + dependencies
- Roadmap section collapse/expand per horizon
- Export: JSON, CSV, Markdown (Pro only)

**State read:** `appState.recommendations`  
**State write:** `appState.roadmap`  
**API calls:** `POST /api/ai/chat`

---

### Tab 5 — Product Spec (`TabSpec.tsx`)

**Purpose:** Generate a detailed technical-product specification for a single feature

**Input:** Feature name (typed by user or pre-filled from Tab 3 selection)

**Output sections:**
- Problem Statement
- Proposed Solution
- UI/UX changes required
- Data model changes (new tables, fields, indexes)
- API changes (new endpoints, payload changes)
- Workflow diagram (text-based)
- Edge cases
- Acceptance criteria

**State read:** `appState.analysisResult`, `appState.recommendations` (for context)  
**State write:** `appState.spec`  
**API calls:** `POST /api/ai/chat`

---

### Tab 6 — Dev Handoff (`TabHandoff.tsx`)

**Purpose:** Convert a product spec into a developer-ready task breakdown

**Task categories:**
| Category | Examples |
|---|---|
| Database | Migrations, schema changes, indexes |
| Backend | New endpoints, service logic, validation |
| Frontend | New components, state, routing |
| Testing | Unit tests, integration tests, E2E scenarios |
| Observability | Logging, metrics, dashboards |
| Infrastructure | Env vars, deployment steps, feature flags |

**Each task includes:**
- Task title
- Description with technical detail
- Estimated effort (hours or story points)
- Dependencies on other tasks

**State read:** `appState.spec`, `appState.recommendations`  
**State write:** `appState.handoff`  
**API calls:** `POST /api/ai/chat`

---

### Tab 7 — Ask AI (`TabAsk.tsx`)

**Purpose:** Free-form AI chat interface for product questions

**Features:**
- Multi-turn conversation (full history sent each time)
- System context includes current analysis if available ("Here is the current analysis context: ...")
- Suggested starter questions shown when conversation is empty
- Rate limited: 20 messages/hour
- Character counter per message

**Use cases:**
- "What other pain points should I look for?"
- "Write a customer interview script based on these findings"
- "How does this compare to competitor X?"
- "Draft an executive summary for my VP"

**State read:** `appState.analysisResult` (for context injection)  
**State write:** Local conversation history (component state, not persisted to IndexedDB)  
**API calls:** `POST /api/ai/chat`

---

### Tab 8 — Saved Analyses (`TabSaved.tsx`)

**Purpose:** Access, manage, and reload past analyses

**Features:**
- List of all saved analyses (name, date, analysis type, recommendation count)
- Load: clicking a saved analysis populates all AppContext state (feedback, analysis, recommendations, roadmap, PRD, spec, handoff)
- Delete: `DELETE /api/analyses/:id`
- Search/filter by analysis name
- Free plan: max 1 saved analysis; additional saves prompt upgrade

**State write:** All AppContext state (on load)  
**API calls:** `GET /api/analyses`, `DELETE /api/analyses/:id`

---

### Tab 9 — Share Links (`TabShare.tsx`)

**Purpose:** Create and manage public shareable links to analyses (Pro feature)

**Features:**
- Select a saved analysis to share
- Set expiry: 1 day / 7 days / 30 days / Never
- Copy link to clipboard
- View count displayed per link
- Delete share link
- Preview of what the public viewer will see

**Public share page (`/share/[token]`):**
- No login required
- Shows: analysis summary, recommendations, roadmap
- View count incremented on each visit
- "Create your own analysis" CTA

**API calls:** `POST /api/share`, `GET /api/share` (list), `DELETE /api/share/:token`

---

### Tab 10 — PRD (`TabPRD.tsx`)

**Purpose:** Generate a full Product Requirements Document

**Output sections:**
1. Executive Summary
2. Problem Statement & Background
3. Goals & Success Metrics (KPIs)
4. User Personas
5. User Stories with Acceptance Criteria
6. Feature Requirements (Functional + Non-functional)
7. Technical Considerations
8. Timeline & Milestones
9. Risks & Mitigations
10. Out of Scope

**Free vs Pro:**
- Free: Shows first 5 developer tickets (preview)
- Pro: Full document with all sections and unlimited tickets

**Export options:**
- Copy to clipboard (Markdown)
- Download as `.md` file

**State read:** `appState.analysisResult`, `appState.recommendations`  
**State write:** `appState.prd`  
**API calls:** `POST /api/ai/chat`

---

### Tab 11 — Dev Tickets (`TabDevTickets.tsx`)

**Purpose:** Generate structured Jira-compatible developer tickets from recommendations

**Ticket hierarchy:**
```
Epic: [Feature Category]
  └─ Story: [User-facing story]
       └─ Task: [Technical implementation task]
       └─ Task: [Test task]
       └─ Task: [Documentation task]
```

**Each Story includes:**
- Story title ("As a [user], I want to [action] so that [benefit]")
- Story points (1 / 2 / 3 / 5 / 8 / 13)
- Acceptance criteria (BDD format: Given / When / Then)
- Traceability link (which feedback item this addresses)

**Jira push (Pro only):**
- `POST /api/jira/create-issue` for each ticket
- Shows Jira issue key (e.g., `PROD-42`) after creation
- Handles parent/child linking (Epic → Story → Task)

**State read:** `appState.recommendations`  
**State write:** `appState.devTickets`  
**API calls:** `POST /api/ai/chat`, `POST /api/jira/create-issue` (Pro)

---

### Tab 12 — Account (`TabProfile.tsx`)

**Purpose:** User profile, plan management, and billing

**Sections:**
- Profile: email, account creation date, current plan
- Usage: analyses this month, AI queries today, saved analyses count
- Billing: current plan, next billing date, payment method (via Razorpay link)
- Upgrade CTA: "Upgrade to Pro" button (triggers Razorpay modal)
- Danger zone: Delete account

**Upgrade flow:**
1. User clicks "Upgrade to Pro"
2. `POST /api/payments/subscription` → backend creates Razorpay subscription
3. Frontend opens Razorpay modal with subscription ID
4. User completes payment
5. `POST /api/payments/verify` → backend verifies HMAC signature
6. `user.plan` updated to `'pro'` in Supabase
7. AppContext updated, Pro features unlocked immediately

**API calls:** `GET /api/usage`, `POST /api/payments/subscription`, `POST /api/payments/verify`

---

### Tab 13 — Outcomes (`TabOutcome.tsx`)

**Purpose:** Track actual outcomes of shipped features against predicted KPIs (Pro feature)

**Tracking entry fields:**
- Feature name
- Ship date
- Target metric (e.g., "NPS +5", "Churn -10%", "DAU +20%")
- Actual metric (entered after measuring)
- Status: On Track / At Risk / Achieved / Not Achieved
- Notes

**Dashboard view:**
- Portfolio table of all tracked features
- Outcome score (% of features meeting targets)
- Trend over time

**API calls:** `POST /api/outcomes`, `GET /api/outcomes`, `PUT /api/outcomes/:id`, `DELETE /api/outcomes/:id`

---

### Tab 14 — Strategic Dev Tickets (`TabStrategicDevTickets.tsx`)

**Purpose:** Generate higher-level strategic tickets (Epics, initiatives) for quarterly planning

**Difference from Tab 11:** Tab 11 generates ground-level implementation tickets. Tab 14 generates strategic-level planning artifacts: OKR-linked epics, initiative briefs, and quarterly milestone tickets.

**Output:**
- Strategic epics aligned to company OKRs
- Initiative briefs with business justification
- Quarterly milestone tickets with ownership

---

## 9. Backend API Reference

### 9.1 Authentication Routes

All routes: `POST /auth/*` — no JWT required

| Method | Path | Body | Returns | Description |
|---|---|---|---|---|
| POST | `/auth/signup` | `{email, password}` | `{accessToken, refreshToken, user}` | Create account |
| POST | `/auth/login` | `{email, password}` | `{accessToken, refreshToken, user}` | Login |
| POST | `/auth/refresh` | `{refreshToken}` | `{accessToken}` | Refresh access token |
| POST | `/auth/password-reset` | `{email}` | `{message}` | Send reset email |
| POST | `/auth/password-reset/:token` | `{password}` | `{message}` | Set new password |
| GET | `/auth/google` | — | 302 redirect | Start Google OAuth |
| GET | `/auth/google/callback` | — | 302 redirect | Google OAuth callback |
| GET | `/auth/slack` | — | 302 redirect | Start Slack OAuth |
| GET | `/auth/slack/callback` | — | 302 redirect | Slack OAuth callback |

### 9.2 AI Routes

All routes require JWT. Path: `/api/ai/*`

| Method | Path | Body | Returns | Description |
|---|---|---|---|---|
| POST | `/api/ai/chat` | `{messages[], temperature?, max_tokens?}` | `{content: string}` | Call Cerebras AI |

**Rate limits:** 20/hour per user; 10/day free plan; 500/month soft cap pro plan  
**Error codes:** `429` rate limit exceeded, `402` daily limit exceeded (upgrade prompt)

### 9.3 Analyses Routes

All routes require JWT. Path: `/api/analyses/*`

| Method | Path | Body | Returns | Description |
|---|---|---|---|---|
| GET | `/api/analyses` | — | `Analysis[]` | List user's saved analyses |
| POST | `/api/analyses` | `{name, feedback, tickets, analysis_type, result, recommendations, roadmap, prd?, spec?, handoff?}` | `Analysis` | Save analysis |
| GET | `/api/analyses/:id` | — | `Analysis` | Get single analysis |
| DELETE | `/api/analyses/:id` | — | `{message}` | Delete analysis |

**Free plan:** Returns `402` if saving more than 1 analysis.

### 9.4 Share Routes

Share creation and management require JWT. Public view does not.

| Method | Path | Auth | Returns | Description |
|---|---|---|---|---|
| POST | `/api/share` | JWT | `{token, url, expiresAt}` | Create share link |
| GET | `/api/share` | JWT | `ShareLink[]` | List user's share links |
| DELETE | `/api/share/:token` | JWT | `{message}` | Delete share link |
| GET | `/api/share/:token` | None | `{analysis, shareLink}` | Fetch public share data |
| GET | `/share/:token` | None | HTML | SSR public share page |

### 9.5 Payment Routes

| Method | Path | Auth | Description |
|---|---|---|---|
| POST | `/api/payments/subscription` | JWT | Create Razorpay subscription, return subscription ID |
| POST | `/api/payments/verify` | JWT | Verify payment signature, upgrade user plan |
| POST | `/api/payments/webhook` | Signature | Razorpay webhook (subscription events) |
| POST | `/api/payments/stripe/webhook` | Signature | Stripe webhook handler |

### 9.6 Jira Routes

All routes require JWT.

| Method | Path | Description |
|---|---|---|
| GET | `/api/jira/oauth` | Start Jira OAuth flow (redirects to Atlassian) |
| GET | `/api/jira/oauth/callback` | Handle Jira OAuth callback, store tokens |
| GET | `/api/jira/issues` | Fetch issues from user's Jira project |
| POST | `/api/jira/create-issue` | Create a new issue in Jira (Pro only) |

### 9.7 Outcomes Routes

All routes require JWT.

| Method | Path | Body | Description |
|---|---|---|---|
| GET | `/api/outcomes` | — | List outcome entries for user |
| POST | `/api/outcomes` | `{featureName, shipDate, targetMetric, status, notes}` | Log new outcome |
| PUT | `/api/outcomes/:id` | `{actualMetric, status, notes}` | Update outcome entry |
| DELETE | `/api/outcomes/:id` | — | Delete outcome entry |

### 9.8 Utility Routes

| Method | Path | Auth | Description |
|---|---|---|---|
| GET | `/health` | None | Health check (status, uptime, memory) |
| GET | `/api/usage` | JWT | Current user usage counts vs. limits |
| POST | `/api/waitlist` | None | Add email to waitlist |
| GET | `/admin/metrics` | Admin secret header | Aggregate admin metrics |

---

## 10. Database Schema

**Database Provider:** PostgreSQL via Supabase  
**ORM:** Prisma  

### 10.1 User Table

```prisma
model User {
  id                       String   @id @default(uuid())
  email                    String   @unique
  password                 String   // bcrypt hash
  plan                     String   @default("free")  // "free" | "pro"
  razorpay_subscription_id String?
  created_at               DateTime @default(now())
  updated_at               DateTime @updatedAt

  // Relations
  analyses    Analysis[]
  share_links ShareLink[]
  outcomes    Outcome[]
}
```

### 10.2 Analysis Table

```prisma
model Analysis {
  id              String   @id @default(uuid())
  user_id         String
  name            String
  feedback        String   // JSON: FeedbackItem[]
  tickets         String   // JSON: JiraTicket[]
  analysis_type   String   // "feature_requests" | "pain_points" | "comprehensive"
  result          String   // JSON: AnalysisResult
  recommendations String   // JSON: Recommendation[]
  roadmap         String   // JSON: RoadmapData
  prd             String?  // JSON: PRDDocument
  spec            String?  // JSON: ProductSpec
  handoff         String?  // JSON: HandoffData
  created_at      DateTime @default(now())
  updated_at      DateTime @updatedAt

  // Relations
  user        User        @relation(fields: [user_id], references: [id], onDelete: Cascade)
  share_links ShareLink[]
}
```

### 10.3 ShareLink Table

```prisma
model ShareLink {
  id          String   @id @default(uuid())
  token       String   @unique  // URL-safe random string
  user_id     String
  analysis_id String
  view_count  Int      @default(0)
  expires_at  DateTime
  created_at  DateTime @default(now())

  // Relations
  user     User     @relation(fields: [user_id], references: [id], onDelete: Cascade)
  analysis Analysis @relation(fields: [analysis_id], references: [id], onDelete: Cascade)
}
```

### 10.4 Outcome Table

```prisma
model Outcome {
  id             String   @id @default(uuid())
  user_id        String
  feature_name   String
  ship_date      DateTime
  target_metric  String
  actual_metric  String?
  status         String   // "on_track" | "at_risk" | "achieved" | "not_achieved"
  notes          String?
  created_at     DateTime @default(now())
  updated_at     DateTime @updatedAt

  // Relations
  user User @relation(fields: [user_id], references: [id], onDelete: Cascade)
}
```

### 10.5 Waitlist Table

```prisma
model Waitlist {
  id         String   @id @default(uuid())
  email      String   @unique
  created_at DateTime @default(now())
}
```

### 10.6 Key TypeScript Types (Frontend)

```typescript
// lib/types.ts

interface FeedbackItem {
  id: string;
  text: string;
  source: string;       // "Customer Call", "Support Ticket", "NPS Survey", etc.
  date?: string;
  priority?: "high" | "medium" | "low";
}

interface JiraTicket {
  id: string;
  key: string;          // e.g., "PROJ-123"
  summary: string;
  description: string;
  status: string;
  priority: string;
  created: string;
}

interface AnalysisResult {
  summary: string;
  themes: Theme[];
  painPoints: PainPoint[];
  featureRequests: FeatureRequest[];
  strategicInsights: string[];
}

interface Recommendation {
  id: string;
  title: string;
  description: string;
  reach: number;
  impact: number;
  confidence: number;
  effort: number;
  riceScore: number;
  priority: "critical" | "high" | "medium" | "low";
  category: string;
  successMetrics: string[];
  teamNeeded: string[];
  supportingFeedback: string[];
}

interface RoadmapItem {
  featureId: string;
  title: string;
  description: string;
  horizon: "now" | "next" | "later";
  effortWeeks: number;
  dependencies: string[];
}
```

---

## 11. State Management

### 11.1 AppContext (`contexts/AppContext.tsx`)

Global state managed via React `useReducer` pattern. All tabs read from and write to this shared state.

**State shape:**

```typescript
interface AppState {
  // Auth
  user: { id, email, plan } | null;
  accessToken: string | null;

  // Workflow data
  feedbackItems: FeedbackItem[];
  jiraTickets: JiraTicket[];
  analysisResult: AnalysisResult | null;
  analysisType: "feature_requests" | "pain_points" | "comprehensive";
  recommendations: Recommendation[];
  roadmap: RoadmapData | null;
  spec: ProductSpec | null;
  handoff: HandoffData | null;
  prd: PRDDocument | null;
  devTickets: DevTicket[];

  // App state
  activeTab: number;
  loading: boolean;
  error: string | null;

  // Saved analyses
  savedAnalyses: SavedAnalysis[];
  currentAnalysisId: string | null;
}
```

**Key actions (dispatched):**
- `SET_USER` — on login / token refresh
- `SET_FEEDBACK_ITEMS` — when user adds/removes feedback
- `SET_ANALYSIS_RESULT` — after AI analysis completes
- `SET_RECOMMENDATIONS` — after RICE scoring completes
- `SET_ROADMAP` — after roadmap generation
- `SET_ACTIVE_TAB` — navigation between tabs
- `LOAD_ANALYSIS` — load a saved analysis into all state fields
- `RESET_ALL` — clear all workflow state (start fresh)

### 11.2 WorkflowContext (`contexts/WorkflowContext.tsx`)

Tracks which workflow steps the user has completed in the current session.

```typescript
interface WorkflowState {
  completedSteps: Set<"input" | "analysis" | "recommendations" | "roadmap" | "prd" | "tickets">;
  currentStep: string;
}
```

Used by Tab 0 (Home) to show progress and by the Sidebar to show step completion badges.

### 11.3 Local Persistence (IndexedDB)

Draft data is persisted to IndexedDB via `lib/db.ts` so that a page refresh does not lose in-progress work.

| Key | Value | When written |
|---|---|---|
| `draft_feedback` | `FeedbackItem[]` | Every change in Tab 1 |
| `draft_tickets` | `JiraTicket[]` | Every change in Tab 1 |
| `draft_analysis` | `AnalysisResult` | After Tab 2 completes |
| `draft_recommendations` | `Recommendation[]` | After Tab 3 completes |

On app load, AppContext checks IndexedDB and restores draft data if no saved analysis is loaded.

---

## 12. Payments & Subscription Model

### 12.1 Razorpay (Primary)

**Market:** India (INR pricing)  
**Type:** Recurring subscriptions

**Flow:**
1. Backend creates a Razorpay Plan (monthly, INR amount) if not exists
2. `POST /api/payments/subscription` → Razorpay creates a Subscription object
3. Frontend receives `subscriptionId`, opens Razorpay modal (`razorpay.js` embedded)
4. User completes payment in modal
5. Razorpay calls `POST /api/payments/webhook` on payment events
6. On `payment.captured` webhook: verify HMAC signature, update `user.plan = 'pro'`
7. `POST /api/payments/verify` is also called from frontend as a secondary confirmation

**Webhook events handled:**
- `subscription.activated` → upgrade user to pro
- `subscription.cancelled` → downgrade user to free
- `payment.failed` → log, notify user
- `payment.captured` → primary upgrade trigger

**HMAC verification:**
```
signature = HMAC-SHA256(razorpay_subscription_id + "|" + razorpay_payment_id, RAZORPAY_KEY_SECRET)
```

### 12.2 Stripe (Secondary / International)

Stripe integration exists for international billing. Uses the same upgrade flow pattern. Webhook signature verified via `stripe.webhooks.constructEvent`.

### 12.3 Plan Enforcement

Plan state is embedded in the JWT (`plan` field). The frontend reads `user.plan` from AppContext for immediate gate enforcement. The backend re-reads `user.plan` from Supabase on every protected operation for authoritative enforcement.

---

## 13. Third-Party Integrations

### 13.1 Jira (Atlassian)

**Auth:** OAuth 2.0 (3-legged)  
**Scopes:** `read:jira-work`, `write:jira-work`, `offline_access`

**Setup:**
1. User clicks "Connect Jira" in Tab 1 or Tab 11
2. Backend redirects to Atlassian OAuth page
3. User grants permission; Atlassian redirects back with auth code
4. Backend exchanges code for access + refresh tokens, stores in Supabase for user
5. Subsequent Jira calls use stored access token (auto-refreshed when expired)

**Features:**
- Import Jira issues as feedback items (Tab 1)
- Push generated tickets to Jira project (Tab 11, Pro only)

### 13.2 Google OAuth

**Auth:** OAuth 2.0  
**Scopes:** `email`, `profile`  
**Use:** Social login/signup alternative to email+password

### 13.3 Email (SMTP/Gmail)

**Provider:** Gmail via SMTP  
**Library:** Nodemailer

**Emails sent:**
| Trigger | Subject | Content |
|---|---|---|
| New signup | "Welcome to ProdAI" | Onboarding steps, quick start link |
| Password reset | "Reset your password" | Time-limited reset link (1 hour) |
| Pro upgrade | "Welcome to ProdAI Pro!" | Feature highlights, support contact |

### 13.4 PostHog (Analytics)

**Status:** Instrumented, activation optional (set `POSTHOG_API_KEY` to enable)

**Events tracked:**
- `user_signed_up`
- `analysis_run` (type, feedback_count)
- `recommendations_generated` (count)
- `roadmap_generated`
- `prd_generated`
- `jira_tickets_pushed` (count)
- `plan_upgraded`

### 13.5 Slack (Planned)

OAuth scaffolding and webhook client (`lib/integrations/slack.ts`) are in place but not fully activated. Planned use: post analysis summaries to a Slack channel.

---

## 14. Environment Variables

### 14.1 Backend (`.env.local` in `backend/`)

```env
# ─── Database ────────────────────────────────────────────
SUPABASE_URL=https://<project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<service_role_key>
DATABASE_URL=postgresql://postgres:<password>@db.<project>.supabase.co:5432/postgres

# ─── Authentication ───────────────────────────────────────
JWT_SECRET=<64-char-random-hex>

# ─── AI ──────────────────────────────────────────────────
CEREBRAS_API_KEY=csk-<key>

# ─── Server ──────────────────────────────────────────────
PORT=3001
NODE_ENV=development   # or "production"

# ─── Admin ───────────────────────────────────────────────
ADMIN_SECRET=<admin-password>

# ─── URLs ────────────────────────────────────────────────
FRONTEND_URL=https://tryprodai.com      # or http://localhost:3000 for dev
BACKEND_URL=https://api.tryprodai.com   # or http://localhost:3001 for dev

# ─── OAuth: Google ───────────────────────────────────────
GOOGLE_CLIENT_ID=<client_id>.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=GOCSPX-<secret>

# ─── OAuth: Slack ────────────────────────────────────────
SLACK_CLIENT_ID=<client_id>
SLACK_CLIENT_SECRET=<secret>

# ─── OAuth: Jira ─────────────────────────────────────────
ATLASSIAN_CLIENT_ID=<client_id>
ATLASSIAN_CLIENT_SECRET=<secret>
ATLASSIAN_REDIRECT_URI=https://api.tryprodai.com/api/jira/oauth/callback

# ─── Email (SMTP) ────────────────────────────────────────
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your@gmail.com
SMTP_PASS=<gmail-app-password>
SMTP_FROM="ProdAI <your@gmail.com>"

# ─── Payments: Razorpay ──────────────────────────────────
RAZORPAY_KEY_ID=rzp_live_<key>
RAZORPAY_KEY_SECRET=<secret>
RAZORPAY_PLAN_ID=plan_<id>
RAZORPAY_WEBHOOK_SECRET=<webhook-secret>

# ─── Payments: Stripe ────────────────────────────────────
STRIPE_API_KEY=sk_live_<key>
STRIPE_WEBHOOK_SECRET=whsec_<secret>

# ─── Payments: LemonSqueezy ──────────────────────────────
LEMONSQUEEZY_API_KEY=<key>
LEMONSQUEEZY_WEBHOOK_SECRET=<secret>
```

### 14.2 Frontend (`.env.local` in `frontends/`)

```env
# ─── Backend Proxy ───────────────────────────────────────
NEXT_PUBLIC_BACKEND_URL=/api/backend         # public (browser)
BACKEND_INTERNAL_URL=http://localhost:3001   # server-side only

# ─── Analytics ───────────────────────────────────────────
POSTHOG_API_KEY=phc_<key>                    # leave empty to disable
POSTHOG_PROJECT_ID=<project-id>

# ─── Jira (optional: direct client-side) ─────────────────
NEXT_PUBLIC_JIRA_BASE_URL=https://your-org.atlassian.net
NEXT_PUBLIC_JIRA_API_TOKEN=<api-token>
NEXT_PUBLIC_JIRA_USER_EMAIL=pm@yourcompany.com
NEXT_PUBLIC_JIRA_PROJECT_KEY=PROD

# ─── Slack (optional) ────────────────────────────────────
NEXT_PUBLIC_SLACK_WEBHOOK_URL=https://hooks.slack.com/services/<webhook>
```

---

## 15. Deployment Architecture

### 15.1 Environments

| Environment | Frontend | Backend | Database |
|---|---|---|---|
| Development | `localhost:3000` | `localhost:3001` | Supabase (shared dev project) |
| Staging | `tryprodai-staging.vercel.app` | `api-staging.tryprodai.com` | Supabase (staging project) |
| Production | `tryprodai.com` | `api.tryprodai.com` | Supabase (production project) |

### 15.2 Frontend Deployment (Vercel)

```bash
# Build command
npm run build

# Output directory
.next/

# Node.js version
18.x

# Environment variables set in Vercel dashboard
```

**Vercel-specific notes:**
- `/app/api/backend/[...path]/route.ts` is a Next.js API route that proxies all `/api/backend/*` requests to the Express backend (avoids CORS from browser and hides backend URL)
- The share page at `/share/[token]` is rendered client-side, fetching data from the backend

### 15.3 Backend Deployment (Railway / Render)

```bash
# Build command
npm run build  # tsc → dist/

# Start command
node dist/server.js

# Health check path
GET /health

# Port
$PORT (auto-set by platform)
```

**Docker (optional):**
```dockerfile
FROM node:18-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --only=production
COPY dist/ ./dist/
ENV NODE_ENV=production
EXPOSE 3001
CMD ["node", "dist/server.js"]
```

### 15.4 Database (Supabase)

- **Provisioning:** Create new Supabase project, copy `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
- **Schema:** `cd backend && npx prisma migrate deploy` applies all migrations
- **Backups:** Supabase automatic daily backups (Pro plan)
- **RLS:** Row-Level Security configured on `analyses`, `share_links`, `outcomes` tables

### 15.5 CI/CD (Recommended)

```yaml
# .github/workflows/deploy.yml (example)
on:
  push:
    branches: [main]

jobs:
  deploy-frontend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: cd frontends && npm ci && npm run build
      - run: vercel deploy --prod   # Vercel CLI

  deploy-backend:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - run: cd backend && npm ci && npm run build
      - run: railway up             # Railway CLI
```

---

## 16. Security Model

### 16.1 Authentication Security

| Control | Implementation |
|---|---|
| Password hashing | bcryptjs, 12 salt rounds |
| JWT secret | 64-byte random hex, rotated on breach |
| Access token lifetime | 15 minutes |
| Refresh token lifetime | 30 days, rotated on each use |
| Token storage | `localStorage` (XSS risk acceptable: no payment data stored) |
| CORS policy | Whitelist: `tryprodai.com`, `*.vercel.app`, `localhost` |

### 16.2 API Security

| Control | Implementation |
|---|---|
| Rate limiting (auth) | 30 requests / 15 minutes per IP |
| Rate limiting (AI) | 20 requests / hour per user |
| Rate limiting (global) | 1000 requests / hour on AI routes |
| Input validation | Express middleware validates required fields |
| SQL injection | Prevented by Prisma ORM (parameterized queries) |
| XSS | React escapes all rendered values; no `dangerouslySetInnerHTML` |

### 16.3 Payment Security

- Card data never touches ProdAI servers; Razorpay/Stripe handle PCI compliance
- Webhook payloads verified via HMAC-SHA256 signature before processing
- Idempotent webhook handlers (re-processing the same event is safe)

### 16.4 Data Privacy

- Analysis data is scoped per user (`user_id` FK enforced)
- Share links require explicit user action; no auto-public sharing
- Share links expire (default 7 days)
- Admin metrics endpoint requires `x-admin-secret` header
- Supabase RLS rules enforce user-level isolation at the database layer

---

## 17. Developer Setup Guide

### 17.1 Prerequisites

- Node.js 18+ LTS
- npm 8+
- Git
- A Supabase account (free tier)
- A Cerebras API key (free at cerebras.ai)

### 17.2 Backend Setup

```bash
# 1. Clone and enter backend
cd backend
npm install

# 2. Create environment file
cp .env.example .env.local
# Edit .env.local with your Supabase URL, JWT_SECRET, CEREBRAS_API_KEY

# 3. Push database schema
npx prisma db push

# 4. Generate Prisma client
npx prisma generate

# 5. Start development server
npm run dev
# Backend runs at http://localhost:3001
# Test: curl http://localhost:3001/health
```

### 17.3 Frontend Setup

```bash
# 1. Enter frontend directory
cd frontends
npm install

# 2. Create environment file
cp .env.example .env.local
# Set BACKEND_INTERNAL_URL=http://localhost:3001

# 3. Start Next.js dev server
npm run dev
# Frontend runs at http://localhost:3000
```

### 17.4 Minimal .env.local (Development)

Backend minimum:
```env
SUPABASE_URL=https://<your-project>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=<key>
JWT_SECRET=dev-secret-change-in-production-32-chars-minimum
CEREBRAS_API_KEY=csk-<your-key>
FRONTEND_URL=http://localhost:3000
```

Frontend minimum:
```env
NEXT_PUBLIC_BACKEND_URL=/api/backend
BACKEND_INTERNAL_URL=http://localhost:3001
```

### 17.5 Common Development Commands

```bash
# Backend
npm run dev          # Start with hot reload (ts-node-dev)
npm run build        # Compile TypeScript → dist/
npm run db:push      # Sync schema to database
npm run db:studio    # Open Prisma Studio (DB GUI)
npm run test         # Run Jest tests
npm run test:watch   # Run tests in watch mode

# Frontend
npm run dev          # Start Next.js dev server
npm run build        # Production build
npm run start        # Start production build locally
npm run lint         # ESLint
npm run type-check   # TypeScript type check only
```

---

## 18. Monitoring & Observability

### 18.1 Health Check

```
GET /health

Response 200:
{
  "status": "ok",
  "uptime_s": 3600,
  "memory": {
    "rss_mb": 45,
    "heap_used_mb": 30
  },
  "version": "1.0.0"
}
```

Use for: uptime monitors (UptimeRobot, BetterUptime), deployment readiness checks, load balancer health probes.

### 18.2 Structured Logging

All backend logs are structured JSON. Key event log format:

```json
{
  "level": "info",
  "timestamp": "2026-06-18T10:00:00.000Z",
  "event": "analysis_created",
  "userId": "uuid",
  "analysisType": "comprehensive",
  "feedbackCount": 12,
  "durationMs": 4200
}
```

**Log levels:**
- `INFO` — normal operations (signup, analysis created, payment processed)
- `WARN` — rate limits hit, unexpected inputs, retried operations
- `ERROR` — Cerebras API failures, database errors, payment webhook failures

### 18.3 Request Timing

Requests taking longer than 5 seconds or returning status >= 500 are flagged in logs with:
```json
{
  "level": "warn",
  "method": "POST",
  "path": "/api/ai/chat",
  "status": 200,
  "durationMs": 8200
}
```

### 18.4 Admin Metrics Endpoint

```
GET /admin/metrics
Header: x-admin-secret: <ADMIN_SECRET>

Response:
{
  "totalUsers": 250,
  "proUsers": 40,
  "analysesLast30Days": 600,
  "aiCallsLast30Days": 3000,
  "revenueThisMonth": 360
}
```

---

## 19. Known Limitations & Future Work

### 19.1 Current Limitations

| Area | Limitation | Severity |
|---|---|---|
| AI cache | In-memory only; resets on backend restart | Low |
| Real-time | No WebSocket streaming — progress is simulated | Low |
| Jira rate limits | No backoff for Jira API rate limits on bulk pushes | Medium |
| Offline | App requires internet; no offline mode | Low |
| Multi-workspace | One Jira workspace per user account | Medium |
| Export formats | PDF export not yet implemented (Markdown only) | Low |

### 19.2 Engineered But Not Activated

The following systems exist in code and are ready for activation:

| Module | File | What it does |
|---|---|---|
| Revenue impact engine | `lib/revenueEngine.ts` | Models expected revenue per feature |
| Learning engine | `lib/learningEngine.ts` | Learns patterns from past analysis feedback quality |
| Root cause analysis | `lib/rootCauseEngine.ts` | Identifies root causes behind pain points |
| Confidence engine | `lib/confidenceEngine.ts` | Dynamic confidence scoring based on feedback volume |
| Simulation engine | `lib/simulationEngine.ts` | What-if scenario planning for roadmap alternatives |
| Slack integration | `lib/integrations/slack.ts` | Post analysis summaries to Slack channel |
| PostHog analytics | `lib/integrations/analytics.ts` | Product analytics tracking |

### 19.3 Planned Features

Based on infrastructure and scaffolding present in the codebase:

1. **PDF export** — Full PRD and handoff document as PDF
2. **Email onboarding sequence** — Multi-step drip emails after signup
3. **Slack integration activation** — Push analyses to Slack
4. **Multi-user workspaces** — Team plans with shared analyses
5. **Custom analysis templates** — Save prompt templates per company
6. **API access** — Developer API key for programmatic access (infrastructure hinted in profile tab)
7. **LemonSqueezy billing** — Additional international payment option

---

*End of ProdAI Product Documentation v1.0*

*For questions or corrections, file an issue in the internal repo or contact the engineering team.*
