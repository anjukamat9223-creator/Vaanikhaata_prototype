# VaaniKhata — KiranaVoice Counter Cockpit

**Built with Google Gemini** · Problem Statement: *Voice-Driven Agentic Workflow Automation*

A voice-first ledger and stock-reorder assistant for India's kirana (neighbourhood grocery) stores. A shopkeeper speaks naturally in Hinglish or Kanglish — e.g. *"Ramesh anna ge 2 kg basmati mattu 4 Biscuit add maadi"* — and the app understands the request, validates it against real business rules (credit limits, duplicate entries, stock thresholds), executes the ledger update and inventory reorder, and reads the outcome back by voice before committing.

It targets the ~13M Indian kirana/MSME owners who currently track udhaar (customer credit) and stock by hand or in typing-heavy apps, losing time and accuracy at a noisy, hands-busy counter.

## What it does

- **Voice-to-voice commands**: push-to-talk capture → Gemini audio transcription → structured intent parsing → spoken Gemini TTS read-back, with a true **barge-in**: speaking again mid-readback instantly interrupts the agent.
- **Multi-step agentic workflow from one sentence**: a single utterance can match a customer, price line items, check the credit limit, update the ledger, decrement stock, and queue a supplier reorder — all before confirmation.
- **Business-rule validation & human-in-the-loop approval**: credit-limit breaches and high-risk actions are routed to an Owner Approvals queue instead of silently executing.
- **Daily voice summary**: "Aaj ka hisaab sunao" gives a one-command spoken recap of today's sales, outstanding udhaar, and low-stock alerts.
- **Proactive credit-risk flagging**: customers with poor repayment history are flagged "High risk" or "Watch", independent of just their current balance.
- **WhatsApp integration**: owner-side payment reminders, plus a simulated customer self-service flow where a customer can text to check their own balance.
- **Judge-auditable tool-execution trace**: every step (ASR, business-rule checks, ledger/inventory writes, approvals) is logged with latency and status, and is exportable as JSON/CSV.
- **5-minute undo** on every committed write.
- **Vernacular & code-switched fluency**: toggle between Hinglish (Hindi+English) and Kanglish (Kannada+English).
- **Resilient by design**: if Gemini is unreachable (billing, network, no key), the app silently falls back to a deterministic local NLU parser and the browser's own speech APIs, so the demo never dead-ends.

## Architecture

```
Browser (React + Vite)
  ├─ MediaRecorder (audio capture) ──┐
  └─ Web Speech API (client ASR) ────┤
                                     ▼
                        Express server (server.ts)
                                     │
                    ┌────────────────┴─────────────────┐
                    ▼                                   ▼
          Gemini (transcription,                 Local fallback
          structured intent parse,          (src/mockNlu.ts + browser
          TTS) — tried first                   speechSynthesis)
```

- `server.ts` — Express API (`/api/voice/parse`, `/api/voice/tts`); tries real Gemini first, falls back to the local mock automatically.
- `src/mockNlu.ts` — deterministic keyword/regex NLU used as the fallback, mirroring Gemini's own structured-output schema.
- `src/App.tsx` — all client state, voice capture, barge-in, street-noise simulation, and business-rule/ledger logic.
- `src/components/` — UI: voice console, ledger/inventory, owner approvals, trace drawer, WhatsApp modal, transaction history.

## Tech stack

React 19 · Vite · TypeScript · Express · `@google/genai` (Gemini Live transcription, structured intent parsing, TTS) · Tailwind CSS

## Run locally

**Prerequisites:** Node.js 20+

1. Install dependencies: `npm install --legacy-peer-deps`
2. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` (optional — the app works without it via the local fallback)
3. Run the app: `npm run dev`
4. Open `http://localhost:8080`

## Deploy

A `Dockerfile` is included for container-based hosting (e.g. Google Cloud Run). The app listens on port **8080** by default (respects the `PORT` env var if set, matching Cloud Run's convention) — no container-port override needed.
