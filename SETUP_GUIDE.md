# Setup Guide — Cursor for PM

## Prerequisites
- Node.js 16+ (https://nodejs.org)
- Python 3.8+ (https://python.org)
- npm or yarn

## Step 1: Backend Setup

```bash
cd backend

# Install dependencies
npm install

# Generate Prisma client + create SQLite DB
npm run db:push

# Start development server
npm run dev
```

You should see: `Server running on http://localhost:3001`

Test it: `curl http://localhost:3001/health`

## Step 2: Frontend Setup

```bash
# From the project root
python -m venv venv

# Activate venv
# Linux/Mac:
source venv/bin/activate
# Windows:
venv\Scripts\activate

# Install Python packages
pip install -r frontend/requirements.txt

# Run Streamlit
streamlit run streamlit/app.py
```

App opens at http://localhost:8501

## Step 3: Cerebras API Key

1. Go to https://console.cerebras.ai
2. Create a free account
3. Navigate to API Keys → Create Key
4. Copy the key (starts with `csk-`)
5. In the Streamlit app, open the sidebar (⚙️) and paste your key

## Step 4: Test the App

1. Sign up with any email + password
2. Go to **Input Data** tab → add some feedback
3. Go to **Analysis** tab → click Run Analysis
4. Go to **Recommendations** tab → Generate Recommendations
5. Go to **Roadmap** tab → Generate Roadmap
6. Go to **Your Analyses** → Save it
7. Create a share link and test the public URL

## Environment Variables

The backend `.env.local` file contains:

```env
DATABASE_URL="file:./dev.db"    # SQLite path
JWT_SECRET="change-me-in-prod"  # Secret for JWT signing
PORT=3001                        # Server port
```

For production, update `JWT_SECRET` to a long random string.

## Switching to PostgreSQL (Production)

1. Set up a PostgreSQL database (e.g., Supabase, Railway, Neon)
2. Update `backend/.env.local`:
   ```
   DATABASE_URL="postgresql://user:password@host:5432/dbname"
   ```
3. Update `backend/schema.prisma` provider:
   ```prisma
   datasource db {
     provider = "postgresql"
     url      = env("DATABASE_URL")
   }
   ```
4. Run `npm run db:push` again

## Deployment

### Backend (Railway)
1. Push code to GitHub
2. Create new project on railway.app
3. Connect your repo, select `backend/` as root
4. Add environment variables
5. Deploy

### Frontend (Streamlit Cloud)
1. Push code to GitHub
2. Go to share.streamlit.io
3. Connect repo, set main file to `streamlit/app.py`
4. Add `BACKEND_URL` environment variable pointing to your Railway URL
5. Deploy

## Troubleshooting

**Backend won't start:**
- Make sure you ran `npm run db:push` first
- Check Node.js version: `node --version` (need 16+)

**Prisma errors:**
- Delete `backend/dev.db` and run `npm run db:push` again

**Streamlit can't connect to backend:**
- Ensure backend is running on port 3001
- Check CORS settings in `backend/server.ts`

**Cerebras API errors:**
- Verify your API key is correct
- Check you have credits/quota at console.cerebras.ai
