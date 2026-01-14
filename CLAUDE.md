# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

**VidiFlow Optimizer** (YT-Opti) is a full-stack YouTube content strategy and automation dashboard. It provides AI-powered optimization for YouTube video metadata (titles, descriptions, tags) and content planning capabilities.

### Tech Stack
- **Frontend**: React 19 + Vite, React Router, Framer Motion, Lucide Icons
- **Backend**: Express.js (Node.js), SQLite3
- **AI Integration**: Google Gemini AI and OpenAI for content optimization
- **Deployment**: Docker (multi-architecture support for x86_64 and ARM64)

## Development Commands

### Local Development (without Docker)
```bash
# Install all dependencies (root, client, and server)
npm run install-all

# Run both client and server concurrently
npm start

# Run client only (Vite dev server on port 5173)
npm run client
# or
cd client && npm run dev

# Run server only (Express on port 3001)
npm run server
# or
cd server && node index.js

# Lint client code
cd client && npm run lint

# Build client for production
cd client && npm run build

# Preview production build
cd client && npm run preview
```

### Docker Deployment
```bash
# Build and run with Docker Compose
docker-compose up -d --build

# Stop containers
docker-compose down

# View logs
docker-compose logs -f

# Access application
# Frontend: http://localhost:5173
# Backend API: http://localhost:3001
```

## Architecture

### Application Structure
```
.
├── client/              # React frontend (Vite)
│   ├── src/
│   │   ├── App.jsx     # Main app with routing and sidebar navigation
│   │   ├── pages/      # Page components
│   │   │   ├── Dashboard.jsx      # Video queue management
│   │   │   ├── Optimizer.jsx      # Upload and optimize videos
│   │   │   ├── ContentPlanner.jsx # AI content recommendations
│   │   │   ├── ABTesting.jsx      # Title A/B testing
│   │   │   └── Settings.jsx       # AI persona, credentials, languages
│   │   └── index.css   # Global styles (dark mode, glassmorphism)
│   └── package.json
│
├── server/             # Express backend
│   ├── index.js        # Main server file (all routes and logic)
│   ├── database.sqlite # SQLite database (auto-created)
│   └── uploads/        # Uploaded video files
│
├── document/
│   └── feature1.1.md   # Feature requirements for v1.1
│
├── docker-compose.yml  # Production deployment config
├── Dockerfile.backend  # Backend container
└── Dockerfile.frontend # Frontend container (Nginx)
```

### Data Flow

1. **Video Upload Path ("NEW" videos)**:
   - User uploads video via Optimizer page → stored in `server/uploads/`
   - Video added to `videos` table with `source='NEW'`, `status='PENDING'`
   - User triggers optimization → AI generates optimized metadata
   - Status changes: `PENDING` → `GENERATING` → `AWAITING_REVIEW`
   - User reviews and can save or update optimization
   - Final publish/schedule updates status to `DEPLOYED` or `SCHEDULED`

2. **YouTube Draft Import Path ("OLD" videos)**:
   - Fetch drafts from YouTube API via OAuth2
   - Import videos with `source='OLD'`, `youtube_id` populated
   - Similar optimization workflow as NEW videos

### Database Schema (SQLite)

**`settings` table**:
- Stores configuration as key-value pairs
- Important keys:
  - `ai_persona`, `persona_description`: AI optimization behavior
  - `ai_provider`: "gemini" or "openai"
  - `ai_gemini_key`, `ai_gemini_model`
  - `ai_openai_key`, `ai_openai_model`
  - `yt_client_id`, `yt_client_secret`: YouTube OAuth2 credentials
  - `yt_refresh_token`, `yt_channel_id`
  - `schedule_rules`: JSON with scheduling preferences
  - `languages`: JSON array of target languages

**`videos` table**:
- `id`: Primary key
- `youtube_id`: YouTube video ID (for OLD videos)
- `title`, `filename`, `thumbnail`
- `video_type`: 'VIDEO' or 'SHORT'
- `source`: 'NEW' (uploaded) or 'OLD' (from YouTube drafts)
- `status`: 'PENDING', 'GENERATING', 'AWAITING_REVIEW', 'SCHEDULED', 'DEPLOYED'
- `original_title`, `original_description`, `original_tags`: Before optimization
- `optimized_title`, `optimized_description`, `optimized_tags`: After AI processing
- `scheduled_at`: Scheduled publish time
- `created_at`: Timestamp

### Backend API Endpoints (server/index.js)

All endpoints are in a single file (`server/index.js`). Key endpoints:

- **Settings**: `GET/POST /api/settings`, `GET /api/settings/:key`
- **Videos**: `GET/POST/PUT/DELETE /api/videos`, `POST /api/videos/bulk`
- **Upload**: `POST /api/upload` (multer for file uploads)
- **AI Optimization**: `POST /api/optimize-video` (calls Gemini/OpenAI)
- **YouTube OAuth**: `GET /api/youtube/auth`, `POST /api/youtube/callback`, `GET /api/youtube/drafts`, `POST /api/youtube/publish`
- **Content Planning**: `POST /api/content-recommendations`
- **A/B Testing**: `POST /api/ab-title-generate`, `POST /api/ab-youtube-create`

### Frontend Pages

- **Dashboard** (`Dashboard.jsx`): Main video queue with filters (NEW/OLD, VIDEO/SHORT), bulk actions, status management
- **Optimizer** (`Optimizer.jsx`): Upload videos, trigger AI optimization, review before/after metadata
- **Content Planner** (`ContentPlanner.jsx`): AI-powered "What Next?" recommendations based on existing videos
- **A/B Testing** (`ABTesting.jsx`): Generate title variants and create YouTube A/B tests
- **Settings** (`Settings.jsx`): Configure AI persona, provider credentials, YouTube OAuth, target languages

### AI Persona System

The app uses "AI Persona Core" to define optimization behavior:
- **SEO Logic**: For metadata optimization (titles, descriptions, tags)
- **Creative Director Logic**: For content planning recommendations
- **A/B Testing Logic**: For generating title variants

Persona is configured in Settings and stored in the `settings` table. The persona description guides AI prompts across all features.

### YouTube API Integration

- Uses OAuth2 flow with credentials from `settings` table
- Redirect URI: `http://localhost:5173/settings`
- OAuth client is dynamically created from DB on each request
- Supports fetching drafts, publishing videos, and creating A/B tests
- Refresh token stored in DB for persistent access

### Content Strategy

Two scheduling modes (from feature1.1.md):
- **Friday Batch**: Schedule videos for Friday at 19:00
- **Daily Sync**: Schedule videos for daily at 12:00

Target languages support multiple regions (stored as JSON array in settings).

## Development Notes

- **Single-file backend**: All server logic is in `server/index.js`. Consider refactoring into routes/ directory if it grows beyond current size.
- **Database migrations**: Migration logic is inline in `initializeDatabase()`. Uses `ALTER TABLE` with error suppression for existing columns.
- **File uploads**: Videos stored in `server/uploads/`, with multer handling multipart/form-data.
- **AI provider abstraction**: Check `ai_provider` setting to route to Gemini or OpenAI. Both use similar prompt structures.
- **Environment variables**: Server uses dotenv, but most config is database-driven (settings table). Docker uses environment variables for NODE_ENV, PORT, DATABASE_PATH.
- **CORS**: Backend allows all origins via `cors()` middleware.
- **Error handling**: Most endpoints return `{ error: message }` on failure. Frontend should handle these gracefully.

## Current Version

v1.1.0 - Includes Dashboard enhancements, separate VIDEO/SHORT handling, optimization review workflow, Content Planner, and A/B Testing features.
