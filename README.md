# Vinxa Web

> **Evokes Hackathon — Track 01:** A browser app that records from your microphone or a shared meeting tab, streams live transcription with speaker labels and timestamps, and produces shareable read-only meeting notes the moment the call ends. No install required.

---

## Features

### Working End-to-End
- **Microphone recording** (`navigator.mediaDevices.getUserMedia`) with permission, busy-mic, and unsupported-browser error handling.
- **Shared browser-tab recording** (`navigator.mediaDevices.getDisplayMedia`) with guidance to select a browser tab and enable **Share tab audio**, plus automatic cleanup when stopping from either Vinxa or the browser's own **Stop sharing** bar.
- **Live streaming transcription** via **AssemblyAI Streaming v3** (`assemblyai-stt-3-7-realtime`) using short-lived server-issued tokens, raw 16 kHz PCM audio via a browser `AudioWorklet`, separate interim (draft) vs. finalized lines, duplicate protection, speaker diarization labels (`Speaker 1`, `Speaker 2`, …), word timestamps (`mm:ss`), approximate lag readout, and multilingual support.
- **AI meeting notes** via **Google Gemini** (`gemini-3.5-flash-lite`) with structured JSON output (`title`, `summary`, `decisions`, `actionItems`), strict server-side validation, `"Not specified"` fallbacks so nothing is invented, save-transcript-first durability, and a **Retry generating notes** flow if AI fails.
- **Shareable read-only links** (`/s/[token]`) using cryptographically random 32-character server tokens (`crypto.randomBytes(24)`), copy-link feedback, invalid-link handling, and server-side stripping of internal fields.
- **Meeting Highlights (stretch goal):** bookmark important moments live during recording with a timestamp and optional label, then click any highlight on the notes or shared page to smoothly jump to and flash the closest transcript line.
- **Ask Vinxa — AI Q&A across past meetings (stretch goal):** ask natural-language questions (*"What did we decide on pricing?"*) on the Dashboard or inside any meeting; Gemini answers strictly from saved transcripts and returns clickable meeting + timestamp citations.
- **Multi-language transcription (stretch goal):** auto-detects and code-switches across languages (`assemblyai-stt-3-7-realtime`) and generates clean English meeting notes.
- **Jira / Azure DevOps Webhook Sender (stretch goal):** push structured Action Items JSON from the server to Jira Automation Incoming Webhooks, Azure DevOps / Power Automate HTTP triggers, Slack, or `webhook.site`, with public-HTTPS validation, JSON payload preview, and real HTTP status feedback.
- **Dashboard overview & search:** tracks total recorded meetings, transcript lines, action items, and highlights, with instant keyword filtering and 1-click Markdown export.

### Known Limitations (Honest Scope)
- **No user login / auth:** built for a hackathon demo without accounts. Anyone who can access the local/owner app can create a share link, and anyone with the random share link can read that meeting. Production would add authentication, ownership checks, and link revocation.
- **Local JSON storage:** saved meetings are stored on the server in `data/meetings.json` (git-ignored). Production would use a managed database.
- **No audio playback:** Vinxa streams audio live for transcription and does not store audio files, so Meeting Highlights jump to the matching transcript line rather than playing audio.
- **Best-effort diarization & language script:** speaker labels depend on AssemblyAI's real-time diarization (very short turns show `"Speaker (not detected)"`), and spoken Hindi may occasionally transcribe in Urdu script while Gemini still summarizes accurately in English.
- **Latency:** "Under 2 seconds" is a target; Vinxa displays the actual measured approximate lag on screen rather than guaranteeing it.

---

## Setup

### Prerequisites
- **Node.js 20+** (tested on Node 22)
- Desktop **Chrome** or **Edge**

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
Create a `.env.local` file in the project root (already ignored by git — never commit secrets):

```env
ASSEMBLYAI_API_KEY=your_assemblyai_api_key
GEMINI_API_KEY=your_gemini_api_key
```

- Get a free **AssemblyAI** key at https://www.assemblyai.com/
- Get a free **Gemini** key at https://aistudio.google.com/

### 3. Run the development server
```bash
npm run dev
```
Open http://localhost:3000 in desktop Chrome or Edge.

---

## Simple Architecture

```
Browser (Chrome / Edge)
  ├── Mic (getUserMedia) or Shared Tab (getDisplayMedia)
  ├── Web Audio API + public/pcm-worklet.js (16 kHz raw PCM, 100 ms chunks)
  ├── 1. POST /api/assemblyai-token  ──► Server uses ASSEMBLYAI_API_KEY ──► 60s temp token
  ├── 2. WebSocket (wss://streaming.assemblyai.com/v3/ws) ──► Live interim & final turns
  └── 3. On Stop:
        ├── POST /api/meetings ──► Saves transcript + highlights to data/meetings.json
        ├── POST /api/meetings/[id]/generate-notes ──► Server calls Gemini (GEMINI_API_KEY)
        │                                               ──► Validates JSON & saves notes
        └── POST /api/meetings/[id]/share ──► Server generates random token ──► /s/[token]
```

### Key Files
- `app/page.tsx` — Dashboard (real recorded meeting stats + previews, plus clearly labeled sample meetings)
- `app/record/page.tsx` & `app/record/live/page.tsx` — Source selection and live recording screen
- `app/meetings/[id]/page.tsx` — Owner notes page (with Share and Retry controls)
- `app/s/[token]/page.tsx` — Public read-only shared notes page
- `app/api/assemblyai-token/route.ts` — Issues temporary AssemblyAI streaming tokens (keeps key on server)
- `app/api/meetings/route.ts` — Lists and saves recorded meetings
- `app/api/meetings/[id]/generate-notes/route.ts` — Generates & validates AI notes via Gemini
- `app/api/meetings/[id]/share/route.ts` — Generates random read-only share tokens
- `lib/useAudioRecorder.ts` & `public/pcm-worklet.js` — Real browser audio capture & PCM conversion
- `lib/useLiveTranscript.ts` — AssemblyAI streaming WebSocket, diarization, deduplication, lag measurement
- `lib/generate-notes.ts` — Gemini REST call + strict JSON validation
- `lib/meetings-store.ts` — Server-side JSON persistence and public field sanitization

---

## Demo Instructions (Desktop Chrome / Edge)

1. Open http://localhost:3000 to show the Dashboard and stats.
2. Click **+ New recording**, select **Microphone** (or **Browser tab** with a YouTube/Meet tab and **Share tab audio** checked), and click **Continue**.
3. Click **Start recording** and speak 2–3 sentences with a decision and an action item (e.g., *"Let's launch the new onboarding page on Friday. Riya will fix the login bug by Thursday."*).
4. Mid-sentence, type `"Launch decision"` and click **★ Highlight moment** to bookmark the timestamp.
5. Click **Stop & generate notes** — watch the processing state open the finished notes page with **Summary**, **Decisions**, **Action items**, **Highlights**, and **Transcript**.
6. Click the highlight chip to jump to and flash the matching transcript line.
7. Click **Share read-only link**, paste the copied URL into an **Incognito** window to prove read-only access, then change one letter in the URL to show the invalid-link state.
