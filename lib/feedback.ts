// General site feedback. Pure validation with no value imports, so it can be unit tested.
export const FEEDBACK_TYPES = [
  { id: 'incorrect', label: 'Incorrect answer' },
  { id: 'outdated', label: 'Outdated information' },
  { id: 'missing', label: 'Missing information' },
  { id: 'usability', label: 'Usability issue' },
  { id: 'other', label: 'Other' },
] as const;

export const FEEDBACK_MAX = 400;
export const FEEDBACK_PAGE_MAX = 120;
export const FEEDBACK_MIN = 5;

export type Feedback = { kind: string; message: string; page: string | null };

// `hasContact` is passed in (lib/guard.ts) so this file stays free of imports.
export function parseFeedback(raw: unknown, hasContact: (t: string) => boolean): { ok: true; value: Feedback } | { ok: false; error: string } {
  const b = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const kind = String(b.kind ?? '');
  if (!FEEDBACK_TYPES.some((t) => t.id === kind)) return { ok: false, error: 'Choose what kind of feedback this is.' };
  const message = String(b.message ?? '').trim();
  if (message.length < FEEDBACK_MIN) return { ok: false, error: 'Write a short message so we know what to fix.' };
  if (message.length > FEEDBACK_MAX) return { ok: false, error: `Keep your message under ${FEEDBACK_MAX} characters.` };
  const page = String(b.page ?? '').trim().slice(0, FEEDBACK_PAGE_MAX);
  if (hasContact(message) || (page && hasContact(page))) return { ok: false, error: 'Please remove links, phone numbers and email addresses.' };
  return { ok: true, value: { kind, message, page: page || null } };
}
