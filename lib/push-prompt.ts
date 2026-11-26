// Rules for the in-app "soft prompt" that asks before the browser permission dialog. Pure, so it can be unit tested.
export const PROMPT_KEY = 'atlas-push-prompt';
export const VIEWS_KEY = 'atlas-views';
export const SNOOZE_DAYS = 14;
export const ENGAGE_MS = 20_000;
export const ENGAGE_VIEWS = 2;

export type PromptChoice = 'yes' | 'later' | 'never';
export type Stored = { choice: PromptChoice; at: number } | null;

export function parseStored(raw: string | null): Stored {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    if (v && (v.choice === 'yes' || v.choice === 'later' || v.choice === 'never') && Number.isFinite(v.at)) return { choice: v.choice, at: v.at };
  } catch {}
  return null;
}

// Never asked: ask. Said yes or no thanks: never again. Said not now: ask again once 14 days have passed.
export function canAsk(stored: Stored, now: number): boolean {
  if (!stored) return true;
  if (stored.choice !== 'later') return false;
  return now - stored.at >= SNOOZE_DAYS * 86_400_000;
}

// Real engagement only: the second page view, or 20 seconds on the site. Never on page load.
export const engaged = (views: number, elapsedMs: number) => views >= ENGAGE_VIEWS || elapsedMs >= ENGAGE_MS;

// Pages where the prompt would be out of place.
export const skipPath = (path: string) => /^\/(admin|notifications|settings|install|offline)(\/|$)/.test(path);
