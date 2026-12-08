# CareerSetu AI 2.0

**Your Career. Your AI Agent. Your Future.**

AI-First Career Operating System combining conversational Gemini AI, persistent personal memory, Gujarat IT job discovery, official Gujarat/Indian government recruitment tracking, deterministic eligibility evaluation, custom recurring AI agents, and approval-bound Gmail application automation.

## Architecture
- **Frontend (`frontend/`)**: React 19, Vite, Tailwind CSS, Zustand, TanStack Query, React Hook Form + Zod, React Router, Recharts, React Markdown (`rehype-sanitize`).
- **Backend (`backend/`)**: Node.js 22 ESM, Express.js, Mongoose (MongoDB Atlas), `@google/genai`, Gmail OAuth2 (`gmail.send` + AES-256-GCM encrypted refresh tokens), Cheerio + `pdf-parse`, Telegram Bot API, Vercel Cron (`/api/cron/daily`).
- **Shared (`packages/shared/`)**: Zod schemas, domain constants, skill synonym normalizer.
- **Skills**:
  - `backend/skills/*/SKILL.md`: 26 runtime Agent Skills.
  - `.agents/skills/*/SKILL.md`: 20 frontend engineering & UI/UX skills.

## Local Startup
1. Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`.
2. Ensure MongoDB is running (local `mongod` or MongoDB Atlas URI in `MONGODB_URI`).
3. Install dependencies and start both services:
   ```bash
   npm install
   npm run seed   # Optional: creates local demo user & clearly-marked [DEMO] records
   npm run dev
   ```
4. Run verification:
   ```bash
   npm run lint
   npm run test
   npm run build
   ```
