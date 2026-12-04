// Server-side only. Saves and reads real meetings from a local JSON file
// (data/meetings.json) so your recordings survive page reloads without needing
// an external database for the hackathon.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Meeting } from "./sample-data";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "meetings.json");

async function readAll(): Promise<Meeting[]> {
  try {
    const raw = await readFile(DATA_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as Meeting[]) : [];
  } catch {
    // File does not exist yet on first run.
    return [];
  }
}

async function writeAll(meetings: Meeting[]): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  // Write to a temp file then rename, so a crash mid-write can never leave a
  // half-written (corrupted) meetings.json behind.
  const tmp = `${DATA_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(tmp, JSON.stringify(meetings, null, 2), "utf-8");
  await rename(tmp, DATA_FILE);
}

// Serializes read-modify-write operations so two requests that finish at the
// same time (e.g. generate-notes + share) can't overwrite each other's changes.
let writeQueue: Promise<unknown> = Promise.resolve();
function withWriteLock<T>(fn: () => Promise<T>): Promise<T> {
  const run = writeQueue.then(fn, fn);
  writeQueue = run.catch(() => undefined);
  return run;
}

export async function listMeetings(): Promise<Meeting[]> {
  return readAll();
}

export async function getMeeting(id: string): Promise<Meeting | undefined> {
  const meetings = await readAll();
  return meetings.find((m) => m.id === id);
}

export async function saveMeeting(meeting: Meeting): Promise<Meeting> {
  return withWriteLock(async () => {
    const meetings = await readAll();
    // Put the newest meeting at the top of the list.
    const next = [meeting, ...meetings.filter((m) => m.id !== meeting.id)];
    await writeAll(next);
    return meeting;
  });
}

export async function updateMeeting(
  id: string,
  patch: Partial<Meeting>,
): Promise<Meeting | undefined> {
  return withWriteLock(async () => {
    const meetings = await readAll();
    const idx = meetings.findIndex((m) => m.id === id);
    if (idx === -1) return undefined;
    const updated: Meeting = { ...meetings[idx], ...patch };
    meetings[idx] = updated;
    await writeAll(meetings);
    return updated;
  });
}

// Strict check so random garbage or path characters are rejected immediately.
const VALID_TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;

// Finds a meeting by its secret random share token and returns ONLY the fields
// safe for public read-only viewing (no internal IDs, errors, or tokens).
export async function getPublicMeetingByToken(
  token: string,
): Promise<Meeting | undefined> {
  if (!VALID_TOKEN_RE.test(token)) return undefined;
  const meetings = await readAll();
  const match = meetings.find((m) => m.shareToken === token);
  if (!match) return undefined;

  return {
    id: "",
    title: match.title,
    date: match.date,
    duration: match.duration,
    source: match.source,
    summary: match.summary,
    keyPoints: match.keyPoints,
    decisions: match.decisions,
    actionItems: match.actionItems,
    highlights: match.highlights,
    transcript: match.transcript,
  };
}
