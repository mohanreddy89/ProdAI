# 🚀 Cursor for PM

AI-powered product management tool — turn customer feedback into prioritized roadmaps.

## Quick Start

### Backend (Terminal 1)
```bash
cd backend
npm install
npm run db:push
npm run dev
# Server on http://localhost:3001
```

### Frontend (Terminal 2)
```bash
python -m venv venv
source venv/bin/activate   # Windows: venv\Scripts\activate
pip install -r frontend/requirements.txt
streamlit run streamlit/app.py
# App on http://localhost:8501
```

### Get Cerebras API Key
1. Go to https://console.cerebras.ai
2. Sign up (free)
3. Copy API key → paste in Streamlit sidebar

## Features
- 📥 Add customer feedback + Jira tickets
- 🔍 AI analysis (feature requests, pain points, comprehensive)
- 💡 RICE-scored recommendations
- 📅 Visual roadmap with export (JSON, CSV, Markdown)
- 👤 Multi-user auth (JWT)
- 💾 Save & load analyses
- 🔗 Create public share links

## Tech Stack
| Layer | Tech |
|-------|------|
| Frontend | Streamlit (Python) |
| Backend | Express + TypeScript |
| Database | SQLite (Prisma ORM) |
| AI | Cerebras API (llama-3.1-8b) |
| Auth | JWT + bcryptjs |

## Deployment
- Frontend → Streamlit Cloud
- Backend → Railway.app or Render
- Database → PostgreSQL for production (change DATABASE_URL)
