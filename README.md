# 🛡️ PayRakshak · UPIResolve AI 2.0

> **Intelligent Financial Dispute Resolution**
> *Your AI-powered financial dispute companion.*

[![Backend Pytest](https://img.shields.io/badge/Backend%20Tests-24%20Cases-brightgreen)](backend/tests/)
[![Frontend Vitest](https://img.shields.io/badge/Frontend%20Vitest-14%2F14%20Passing-brightgreen)](frontend/__tests__/)
[![Next.js](https://img.shields.io/badge/Next.js-14.2.15-blue)](https://nextjs.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.115.0-009688)](https://fastapi.tiangolo.com/)

Full-stack fintech UPI dispute companion combining a **Hybrid Intelligence Architecture** (traditional ML classifier + deterministic consistency engine + server-side **Google Gemini Flash / Groq** reasoning + advisory resolution rules) with human-in-the-loop controls.

---

## 🏛️ Hybrid Intelligence Architecture

```mermaid
graph TD
    User([Customer / Judge / Support Agent]) -->|Next.js SaaS UI| Frontend[Frontend: Next.js 14 + Tailwind]
    Frontend -->|Server-Side AI Routes| NextAPI[Next.js API: /api/analyze-dispute, /api/transaction-intelligence, /api/resolution-chat]
    Frontend -->|REST API| Backend[Backend: FastAPI + Pydantic]
    
    subgraph Hybrid Intelligence Layer
        NextAPI --> Gemini[Google Gemini Flash / Groq API - Server-Side]
        Backend --> Classifier[ML Dispute Classifier - TF-IDF + Logistic Regression]
        Backend --> Consistency[Deterministic Consistency Engine R001-R015]
        Frontend --> TSConsistency[Client-Side Mirror Consistency Rules]
        Backend --> Resolution[Advisory Resolution Matrix - ADVISORY_ONLY]
    end
    
    Gemini --> HumanReview[Structured AI Results -> Human Review & Decision]
    Classifier --> HumanReview
    Consistency --> HumanReview
    Resolution --> HumanReview
```

---

## 🔑 5 Core AI Capabilities (UPIResolve AI 2.0)

1. **AI Financial Dispute Copilot (`CopilotView` + `/api/analyze-dispute` + `/api/extract-receipt`):**
   - Accepts natural-language payment issues, multilingual voice input (`EN / HI / MR` via Web Speech API), or UPI payment screenshots (PNG/JPG/WEBP via Gemini Flash Vision) to extract amount, RRN, VPA, and status automatically.
   - Extracts category, amount, problem summary, required evidence, suggested action, priority, and explains **why** it classified the complaint that way, with safe local draft history.
2. **AI Transaction Intelligence & Indian Bank Statement Normalizer (`TransactionIntelView` + `/api/transaction-intelligence`):**
   - Auto-normalizes messy Indian bank CSV exports (SBI, HDFC, ICICI, Axis, PSP narrations) into `USER_IMPORTED` rows and exports canonical CSV.
   - Runs deterministic consistency rules (`R001_DUPLICATE_EXTERNAL_REF`, `R002_SIMILAR_TXN_WINDOW`, `R003_STATUS_CONTRADICTS_COMPLAINT`, `R010_STATUS_REVERSAL_CONFLICT`, `R016_RECURRING_AUTOPAY_PATTERN`) + UPI AutoPay mandate revoke guide.
3. **Pre-Payment UPI Scam & QR Shield (`ScamShieldView` + `/api/scam-check`):**
   - Decodes `upi://pay?...` QR deep links and flags PIN-to-receive collect traps, AnyDesk/TeamViewer remote-access scams, KYC urgency phishing, and suspicious refund VPAs with Cybercrime `1930` & Chakshu links (`ADVISORY_ONLY`).
4. **AI Complaint Generator (`ComplaintGeneratorView`):**
   - Generates structured, editable banking complaints with Copy, `.txt`, Print PDF, Email (`mailto:`), Web Share API, RBI ₹100/day TAT Compensation clause insertion, and optional 2FA export check.
5. **AI Resolution Assistant (`ResolutionAssistantView` + `/api/resolution-chat` + `TatTimelineCalculator` + `BankDirectoryCard`):**
   - Multi-turn conversational guidance separating **General NPCI/RBI Guidelines** from **Bank-Specific Policies**, paired with an interactive NPCI T+1 / T+5 / T+30 & **RBI ₹100/day compensation calculator** and official Bank/RBI/NPCI Grievance Directory.
6. **AI Financial Risk Insights (`RiskDashboardPreview`) & Installable PWA (`manifest.json`):**
   - Synthetic risk dashboard displaying transaction anomalies, duplicate reference warnings, category distribution, circular risk gauges, and AI explanations.

### Full-Stack Portal & Production Infrastructure
- **Apple-Style GSAP 2FA Verifier & 10 Micro-Interactions (`2FA & UI Craft`):** Monochrome `482–916` folding OTP verification and GSAP spring physics integrated across the UI.
- **Scalable Rate Limiting & Health Probes:** Redis-backed rate limiting (`REDIS_URL` with safe in-memory fallback) on FastAPI, per-IP sliding-window throttling on Next.js AI routes, and `/api/health`.
- **One-Click Official Dispute Dossier Export (`DossierExport.tsx`)** for Bank Ombudsman / NPCI submissions.
- **Bank SMS & WhatsApp Alert Parser (`lib/smsParser.ts`)** & **Guided 5-Step Dispute Wizard (`/disputes/new`)**.
- **User Profiles & Personalization (`/profile`, `PATCH /api/v1/auth/profile`):** Stores safe UPI preferences (VPA, primary bank, preferred PSP, masked phone last-4, language, 2FA export lock) to auto-fill complaints and tailor bank-specific AI guidance.
- **Public Case Tracker (`/track`)** & **Server-Side RBAC (`CUSTOMER`, `SUPPORT_AGENT`, `ADMIN`)**.

---

## ⚙️ Quick Start & Local Setup

### 1. Backend Server Setup

```powershell
cd backend
py -m pip install -r requirements.txt
py -m app.ml.train          # Train ML classifier model
py -m scripts.seed          # Seed synthetic demo data
py -m uvicorn app.main:app --reload
```

### 2. Frontend Setup

```powershell
cd frontend
npm install
npm run dev
```

The frontend runs at **`http://localhost:3000`** and communicates with the FastAPI backend at **`http://localhost:8000`**.

---

## 🧪 Test Suites

### Backend Unit & Integration Tests (Pytest)
```powershell
cd backend
py -m pytest -q
```
*Status:* **24 passed out of 24 tests**

### Frontend Unit Tests (Vitest)
```powershell
cd frontend
npm test
```
*Status:* **14 passed out of 14 tests**

---

## 🔑 Demo Credentials

| Role | Email | Password |
|---|---|---|
| **System Administrator** | `admin@rescuelink.com` | `AdminPass1234!` |
| **Demo Customer** | `demo.customer@example.com` | `KCbEAvgJ-YkIVuVb` |
| **Support Agent** | `demo.agent@example.com` | `T1qdLJD9F9rw8rlB` |

---

## 📜 Handover & Documentation

- [digest.txt](digest.txt) — Codebase digest, architecture overview, and API route matrix.
- [HACKATHON_DEMO.md](HACKATHON_DEMO.md) — Hackathon demonstration script and architecture details.
- [AGENTS.md](AGENTS.md) — Non-negotiable rules and safety constraints.

---

## ☁️ Vercel Deployment (Round 1 Frontend + Live AI Route)

1. Import the repository on **Vercel** and set **Root Directory** to `frontend`.
2. Add optional environment variables for Level-2 live AI:
   - `GEMINI_API_KEY` (Google Gemini Flash — prioritized if set)
   - `GROQ_API_KEY` (Groq Llama — secondary provider if Gemini key is absent)
   - `NEXT_PUBLIC_API_URL` (URL of deployed FastAPI backend, if running full-stack mode)
3. Without external keys, `/api/analyze-dispute` automatically runs the deterministic `RULE_BASED_ADVISORY` fallback so all 6 core assistant & risk dashboard capabilities work immediately.

---

## 📝 Vibe Log (Vibe-A-Thon 2026)

- **Problem Statement:** *Own Problem Statement — PayRakshak · UPIResolve AI 2.0: Intelligent Financial Dispute Resolution.*
- **Branch Strategy:** `main` / `feature/full-stack-foundation` preserved intact; competition SaaS upgrade structured for `vibeathon-2026`.
- **AI Coding Tools Used:** Antigravity AI coding agent, LLM-assisted Next.js 14 / TypeScript & FastAPI architecture design, automated Vitest & production build verification.
- **Build & Iteration Log:**
  1. **Original Foundation:** FastAPI + SQLAlchemy backend with TF-IDF + Logistic Regression classifier (`app/ml`), deterministic consistency rules (`services/consistency.py`), state-machine audit trail, and `ADVISORY_ONLY` governance (`AGENTS.md`).
  2. **UPIResolve AI 2.0 SaaS Workspace:** Built responsive fintech SaaS workspace (`SaaSWorkspace.tsx`) with sidebar navigation (`AI Copilot`, `Overview`, `Transaction Analyzer`, `Complaint Generator`, `Resolution Assistant`, `Risk Insights`) and zero-login Vercel demo readiness.
  3. **Hybrid AI Server Routes:** Created 3 server-only API routes (`/api/analyze-dispute`, `/api/transaction-intelligence`, `/api/resolution-chat`) powered by **Google Gemini Flash** / **Groq** via `lib/serverAi.ts` with deterministic fallbacks and automatic UPI PIN/OTP redaction.
  4. **Build & Stability Fixes:** Fixed TypeScript error in `LangProvider.tsx` (`mr`/`bn` locales), removed duplicate `next.config.js`, hardened backend `RateLimitMiddleware` and optional `clamdscan` handling (`utils/scan.py`), and expanded Vitest coverage to 9 passing tests.
  5. **Production Hardening & UI Craft:** Added Gemini Flash Vision receipt screenshot OCR (`/api/extract-receipt`), multi-turn Resolution Assistant with NPCI TAT deadline calculator, Redis-backed rate limiting (`services/ratelimit.py`), Apple-style GSAP folding 2FA verifier + 10 micro-interactions, and resilient `error.tsx`/`not-found.tsx` handlers.
- **Guardrails Enforced:** API keys stay strictly server-side; AI never executes refunds or overrides deterministic findings (`ADVISORY_ONLY`); synthetic demo datasets are explicitly labeled `SYNTHETIC`; CSV uploads are labeled `USER_IMPORTED`.
