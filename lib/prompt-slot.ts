// One invitation per tab session, even if both prompts become eligible together.
// Keeping the slot after dismissal avoids immediately replacing one popup with another.
let claimed = false;
let lastPath: string | null = null;
let views = 0;

// Both invitations observe navigation; count it once, not once per component.
export function recordPromptVisit(path: string): number {
  if (lastPath === path) return views;
  lastPath = path;
  try { views = Number(localStorage.getItem('atlas-views')) || 0; } catch {}
  views = Math.min(views + 1, 1000);
  try { localStorage.setItem('atlas-views', String(views)); } catch {}
  return views;
}

export function claimPromptSlot(): boolean {
  if (claimed) return false;
  try {
    if (sessionStorage.getItem('atlas-invite-shown')) return false;
    sessionStorage.setItem('atlas-invite-shown', '1');
  } catch { /* The in-memory guard still works when storage is blocked. */ }
  claimed = true;
  return true;
}
