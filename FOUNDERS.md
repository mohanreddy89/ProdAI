# Cursor for PM — Founders Document
> Internal reference: tech stack, architecture, product vision, and build decisions.

---

## 1. What We're Building

**Cursor for PM** is an AI-powered product management workstation. It takes raw customer feedback (interviews, surveys, support tickets, Jira) and turns it into a full PM workflow in one tool:

```
Feedback → Analysis → Recommendations (RICE) → Roadmap → Product Spec → Coding Agent Handoff
```

The key insight: every PM spends hours synthesising feedback, writing specs, and briefing engineers. We compress that to minutes. And the output isn't prose — it's structured, exportable artefacts that slot directly into engineering workflows (Cursor, Claude Code).

---

## 2. Product Principles

| Principle | What it means in practice |
|-----------|--------------------------|
| **Grounded, not hallucinated** | Every AI output cites specific customer feedback. The Ask tab refuses to answer questions the data doesn't support. |
| **Deterministic by default** | temperature=0.0 on all analysis/generation calls. Same input = same output. PMs can trust repeatable results. |
| **Artefact-first** | Every output is exportable (Markdown, JSON, CSV). Nothing is locked inside the app. |
| **Zero handoff friction** | The Handoff tab produces a prompt you paste into Cursor or Claude Code with zero editing. |
| **Multi-user, private** | Each user's data is isolated. JWT auth. No cross-user data leakage. |

---

## 3. Tech Stack

### Frontend
| Layer | Technology | Why |
|-------|-----------|-----|
| UI Framework | **Streamlit 1.28** (Python) | Fastest path to a rich data app. No React boilerplate. PMs can read/modify the code. |
| HTTP client | **requests** | Simple, synchronous. Matches Streamlit's execution model. |
| State | `st.session_state` | Per-session in-memory store. Survives reruns, cleared on logout. |

### Backend
| Layer | Technology | Why |
|-------|-----------|-----|
| Web framework | **Express 4** (TypeScript/Node.js) | Lightweight, well-understood. Easy to deploy anywhere. |
| Runtime | **tsx** (no compile step in dev) | Hot reload without a build pipeline. Ship faster. |
| Auth | **JWT + bcryptjs** | Stateless tokens. 7-day expiry. Passwords hashed with cost factor 12. |
| ORM | **Prisma 5** | Type-safe queries. Schema-first. Migration story built in. |
| DB (dev) | **SQLite** (`dev.db`) | Zero-config local dev. One file. |
| DB (prod) | **PostgreSQL** | Change one env var — Prisma handles the rest. |
| Package manager | **npm** | |

### AI
| Layer | Technology | Why |
|-------|-----------|-----|
| Provider | **Cerebras API** | 10x cheaper than OpenAI. Comparable quality for structured JSON tasks. Fast. |
| Model | **llama-3.1-8b** | Good at following structured JSON instructions. Free tier available. |
| Temperature | **0.0** (analysis, spec, handoff) / **0.3** (chat) | Deterministic for artefacts; slightly creative for conversational responses. |

---

## 4. Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        USER BROWSER                         │
│                   http://localhost:8501                      │
└───────────────────────────┬─────────────────────────────────┘
                            │ HTTP (Streamlit serves UI)
┌───────────────────────────▼─────────────────────────────────┐
│               STREAMLIT APP  (streamlit/app.py)              │
│                                                              │
│  Tab 1: Input Data        Tab 6: Handoff (→ Cursor/Claude)  │
│  Tab 2: Analysis          Tab 7: Ask (chat grounded in data) │
│  Tab 3: Recommendations   Tab 8: Your Analyses               │
│  Tab 4: Roadmap           Tab 9: Shared Links                │
│  Tab 5: Spec                                                 │
│                                                              │
│  st.session_state (in-memory per user session)               │
│  ├── feedback_items, jira_tickets                            │
│  ├── analysis_result, recommendations, roadmap               │
│  ├── product_spec, handoff_prompt                            │
│  └── chat_history                                            │
└───────┬──────────────────────────┬──────────────────────────┘
        │ REST (JSON)              │ HTTPS (Cerebras API)
        │ localhost:3001           │ api.cerebras.ai
┌───────▼──────────────┐  ┌───────▼──────────────────────────┐
│  EXPRESS BACKEND     │  │  CEREBRAS AI  (llama-3.1-8b)     │
│  (backend/server.ts) │  │                                   │
│                      │  │  • Analysis (temp=0.0)            │
│  /auth/signup        │  │  • Recommendations (temp=0.0)     │
│  /auth/login         │  │  • Spec generator (temp=0.0)      │
│  /api/analyses       │  │  • Handoff generator (temp=0.0)   │
│  /api/share          │  │  • Chat/Ask (temp=0.3)            │
│  /share/:token       │  └───────────────────────────────────┘
└───────┬──────────────┘
        │ Prisma ORM
┌───────▼──────────────┐
│  SQLITE / POSTGRESQL │
│                      │
│  User                │
│  Analysis            │
│  ShareLink           │
└──────────────────────┘
```

### Request flow (Analysis example)
1. User adds feedback in Streamlit UI → stored in `st.session_state.feedback_items`
2. User clicks "Run Analysis" → Streamlit calls Cerebras API directly (not via backend)
3. Cerebras returns structured JSON → parsed, stored in `st.session_state.analysis_result`
4. User clicks "Save" → Streamlit POSTs to `/api/analyses` (Express backend)
5. Backend writes to SQLite via Prisma

> **Note:** AI calls go directly from Streamlit → Cerebras (no proxy through the backend). This keeps latency low and the backend thin. The backend only handles persistence and auth.

---

## 5. Database Schema

```prisma
model User {
  id        String     @id @default(uuid())
  email     String     @unique
  password  String     // bcrypt hash
  createdAt DateTime   @default(now())
  analyses   Analysis[]
  shareLinks ShareLink[]
}

model Analysis {
  id              String   @id @default(uuid())
  userId          String
  name            String
  feedback        String   // JSON array of feedback items
  analysisType    String   // "feature_requests" | "pain_points" | "comprehensive"
  result          String   // JSON: summary, themes, pain points, etc.
  recommendations String   // JSON array of RICE-scored recs
  roadmap         String   // JSON array of roadmap items
  createdAt       DateTime @default(now())
}

model ShareLink {
  id         String   @id @default(uuid())
  token      String   @unique   // random UUID, used in public URL
  userId     String
  analysisId String
  viewCount  Int      @default(0)
  expiresAt  DateTime // 30 days from creation
  createdAt  DateTime @default(now())
}
```

---

## 6. File Structure

```
prodai/
├── streamlit/
│   └── app.py                  # Entire frontend (single file, ~900 lines)
│                               # 9 tabs, all AI logic, all UI
│
├── frontend/
│   └── requirements.txt        # streamlit, requests, python-dotenv
│
├── backend/
│   ├── server.ts               # Express setup, CORS, route mounting, share page HTML
│   ├── auth.ts                 # POST /auth/signup, POST /auth/login
│   ├── analyses.ts             # GET/POST/DELETE /api/analyses
│   ├── share.ts                # POST/GET/DELETE /api/share, GET /api/share/view/:token
│   ├── middleware.ts           # JWT authenticateToken middleware
│   ├── schema.prisma           # Prisma schema (User, Analysis, ShareLink)
│   ├── tsconfig.json           # TypeScript config
│   ├── package.json            # Node deps + npm scripts
│   └── .env.local              # DATABASE_URL, JWT_SECRET, PORT
│
├── README.md                   # Quick start
├── SETUP_GUIDE.md              # Detailed setup instructions
└── FOUNDERS.md                 # This document
```

---

## 7. AI Tab Design (the core product)

| Tab | AI call | Temperature | Input | Output |
|-----|---------|-------------|-------|--------|
| Analysis | Cerebras | 0.0 | Feedback + type | JSON: summary, themes, pain points, features |
| Recommendations | Cerebras | 0.0 | Analysis result | JSON array of RICE-scored recs |
| Roadmap | Cerebras | 0.0 | Recs + team config | JSON array of quarterly roadmap items |
| Spec | Cerebras | 0.0 | Selected rec + feedback | JSON: UI changes, data model, workflow, AC |
| Handoff | Cerebras | 0.0 | Product spec + feedback | JSON: atomic tasks with customer justification |
| Ask | Cerebras | 0.3 | Chat history + feedback (system) | Grounded conversational answer with citations |

### Why the Spec → Handoff pipeline matters
Most AI coding tools (Cursor, Claude Code) accept a prompt and generate code. The problem is that a raw feature idea makes a terrible prompt. Our Handoff tab produces a prompt with:
- Atomic task breakdown (so the agent doesn't over-scope)
- File-level specificity (so it edits the right file)
- Customer justification per task (so the agent understands *why*)
- Acceptance criteria (so it knows when it's done)

This is the core IP of the product.

---

## 8. Auth & Security

- Passwords: bcrypt, cost factor 12
- Tokens: JWT signed with `JWT_SECRET`, 7-day expiry
- Route protection: `authenticateToken` middleware on all `/api/*` routes
- User isolation: every DB query filters by `userId` from the JWT
- Share links: public (no auth), token is a random UUID, 30-day expiry, view-counted
- CORS: restricted to `localhost:8501` and `localhost:3000` in dev; configure for your domain in prod

---

## 9. Deployment Plan

### MVP (local / demo)
- Backend: run locally with `npm run dev`
- Frontend: run locally with `streamlit run streamlit/app.py`
- DB: SQLite (`backend/dev.db`)

### Production v1
| Component | Platform | Steps |
|-----------|----------|-------|
| Backend | **Railway.app** | Connect GitHub repo, set root to `backend/`, add env vars |
| Frontend | **Streamlit Community Cloud** | Connect GitHub, set main file to `streamlit/app.py`, add `BACKEND_URL` env var |
| Database | **Railway PostgreSQL** or **Supabase** | Change `DATABASE_URL` in backend env, run `npm run db:push` |

### Environment variables needed in prod
```
# Backend (Railway)
DATABASE_URL=postgresql://...
JWT_SECRET=long-random-string-min-32-chars
PORT=3001

# Frontend (Streamlit Cloud)
BACKEND_URL=https://your-railway-app.up.railway.app
```

---

## 10. What's Built vs What's Next

### ✅ Built
- [x] Customer feedback input (manual + bulk import)
- [x] Jira ticket input
- [x] AI analysis (3 types, deterministic)
- [x] RICE-scored recommendations
- [x] Quarterly roadmap with export (JSON, CSV, Markdown)
- [x] Product Spec Generator (UI, data model, workflow, AC)
- [x] Coding Agent Handoff (atomic tasks, customer justification, copy/export)
- [x] Conversational Discovery Chat (grounded, cited, multi-turn)
- [x] Multi-user auth (JWT + bcrypt)
- [x] Save & load analyses (backend + SQLite)
- [x] Public share links (30-day, view-counted)

### 🔜 Next priorities
- [ ] Jira OAuth integration (import tickets directly)
- [ ] Notion export (push spec to Notion page)
- [ ] GitHub Issues import
- [ ] Team collaboration (share analyses with teammates, not just public links)
- [ ] Spec versioning (v1 → v2 when recs change)
- [ ] Slack/email import connector
- [ ] Analytics dashboard (which features get specced, shipped, dropped)
- [ ] Custom RICE weights per team

---

## 11. Key Decisions Log

| Decision | Rationale | Trade-off |
|----------|-----------|-----------|
| Streamlit (not React) | Ship fast, PMs can modify it | Less control over UI, harder to go native mobile |
| AI calls direct from frontend | Lower latency, simpler code | API key exposed client-side (acceptable for MVP; move to backend proxy for prod) |
| SQLite for dev | Zero config | Must migrate to Postgres before multi-user prod |
| Cerebras over OpenAI | 10x cheaper, fast, free tier | Smaller ecosystem, fewer model options |
| Single app.py | Simpler to read and deploy | Will need splitting as features grow |
| temperature=0.0 for artefacts | Repeatable, trustworthy outputs | Less creative variation (intentional) |
| JSON as DB storage for feedback/recs | Flexible schema evolution | No querying inside JSON fields |

---

*Last updated: 2026-04-03*
*Author: Saimohan*
