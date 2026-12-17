import { Capacitor } from "@capacitor/core";
import packageJson from "../../package.json";

// Anonymous product analytics (PostHog), used to see where players drop off
// before buying: how many finish the free stories, see the paywall, buy.
//
// - Disabled until POSTHOG_PROJECT_KEY is set. That key is a public,
//   write-only project key (like the RevenueCat keys), safe to ship in the app.
// - Only runs inside the native apps, never on the web preview.
// - No personal data: a random id per install, no names, emails or device ids.
// - Offline-first: events that can't be sent are kept (capped) and sent on the
//   next app start. Analytics never blocks or breaks gameplay.
const POSTHOG_PROJECT_KEY = "";
const POSTHOG_HOST = "https://eu.i.posthog.com";

const ID_KEY = "bible-journey-analytics-id";
const QUEUE_KEY = "bible-journey-analytics-queue";
const MAX_QUEUE = 300;

export type AnalyticsEvent =
  | "app_opened"
  | "story_started"
  | "story_completed"
  | "paywall_shown"
  | "paywall_closed"
  | "purchase_started"
  | "purchase_completed"
  | "purchase_cancelled"
  | "purchase_failed"
  | "restore_completed"
  | "restore_failed";

type Props = Record<string, string | number | boolean | null | undefined>;

interface QueuedEvent {
  event: string;
  properties: Props;
  timestamp: string;
}

const enabled = () => POSTHOG_PROJECT_KEY !== "" && Capacitor.isNativePlatform();

function installId(): string {
  try {
    let id = localStorage.getItem(ID_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(ID_KEY, id);
    }
    return id;
  } catch {
    return "unknown";
  }
}

function readQueue(): QueuedEvent[] {
  try {
    return JSON.parse(localStorage.getItem(QUEUE_KEY) ?? "[]");
  } catch {
    return [];
  }
}

function writeQueue(queue: QueuedEvent[]) {
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(queue.slice(-MAX_QUEUE)));
  } catch {
    // Storage full or unavailable: drop analytics rather than break the game.
  }
}

let flushing = false;

async function flush() {
  if (flushing) return;
  const batch = readQueue();
  if (batch.length === 0) return;
  flushing = true;
  try {
    const res = await fetch(`${POSTHOG_HOST}/batch/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: POSTHOG_PROJECT_KEY,
        batch: batch.map((e) => ({
          event: e.event,
          timestamp: e.timestamp,
          properties: { ...e.properties, distinct_id: installId(), $process_person_profile: false },
        })),
      }),
    });
    if (res.ok) {
      // Keep anything queued while this request was in flight.
      writeQueue(readQueue().slice(batch.length));
    }
  } catch {
    // Offline: the events stay queued for the next try.
  } finally {
    flushing = false;
  }
}

export function track(event: AnalyticsEvent, props: Props = {}) {
  if (!enabled()) return;
  let language: string | null = null;
  try {
    // Same key as useSettings.
    language = JSON.parse(localStorage.getItem("sacred-quest-settings-v1") ?? "{}").language ?? null;
  } catch {
    // ignore
  }
  writeQueue([
    ...readQueue(),
    {
      event,
      timestamp: new Date().toISOString(),
      properties: {
        ...props,
        platform: Capacitor.getPlatform(),
        app_version: packageJson.version,
        language,
      },
    },
  ]);
  void flush();
}
