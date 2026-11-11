// Audience targeting by faculty and department. Pure helpers with no imports, so they can be unit tested.
// An item (guide or update) is for everyone when both lists are empty. This is a convenience filter for students,
// not access control: every page stays reachable by link.
export const ID_RE = /^[a-z0-9-]{1,60}$/;

export type Audience = { audience_faculties?: string[] | null; audience_departments?: string[] | null };
// What a student chose on their device. Empty strings mean "not chosen".
export type Choice = { faculty: string; department: string };
export const NO_CHOICE: Choice = { faculty: '', department: '' };

export const forEveryone = (a: Audience) => !a.audience_faculties?.length && !a.audience_departments?.length;
export const hasChoice = (c: Choice) => !!(c.faculty || c.department);

export type Match = 'department' | 'faculty' | null;

// Why an item is "for you": the student's department is named, or the student's whole faculty is.
export function matchOf(a: Audience, c: Choice): Match {
  if (c.department && a.audience_departments?.includes(c.department)) return 'department';
  if (c.faculty && a.audience_faculties?.includes(c.faculty)) return 'faculty';
  return null;
}

export const matchLabel = (m: Match) => (m === 'department' ? 'For your department' : m === 'faculty' ? 'For your faculty' : null);

// Nothing chosen: show everything. Otherwise: items for everyone, plus the student's faculty and department.
export const visibleFor = (a: Audience, c: Choice) => !hasChoice(c) || forEveryone(a) || matchOf(a, c) !== null;

// Stable sort: items for the student's faculty or department first, everything else keeps its order.
export function audienceFirst<T extends Audience>(list: T[], c: Choice): T[] {
  if (!hasChoice(c)) return list;
  return [...list.filter((i) => matchOf(i, c)), ...list.filter((i) => !matchOf(i, c))];
}

// Server-side clean-up for an id array coming from a client.
export function cleanIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return Array.from(new Set(v.filter((x): x is string => typeof x === 'string' && ID_RE.test(x)))).slice(0, 100);
}

// Keep only faculties and departments that exist. A department is dropped when its whole faculty is already
// selected, because the faculty already covers it.
export function normalizeAudience(
  faculties: unknown, departments: unknown, knownFaculties: string[], knownDepartments: { id: string; faculty_id: string }[],
): { audience_faculties: string[]; audience_departments: string[] } {
  const fs = cleanIds(faculties).filter((id) => knownFaculties.includes(id));
  const ds = cleanIds(departments).filter((id) => {
    const d = knownDepartments.find((x) => x.id === id);
    return !!d && !fs.includes(d.faculty_id);
  });
  return { audience_faculties: fs, audience_departments: ds };
}

// Swap one id for another in a list, without duplicates. Used when a faculty or department is reassigned before deleting.
export function replaceId(list: string[] | null | undefined, from: string, to: string): string[] {
  return Array.from(new Set((list ?? []).map((x) => (x === from ? to : x))));
}

// How many guides and updates name this faculty or department in their audience.
export function audienceUsage(kind: 'faculty' | 'department', id: string, guides: Audience[], updates: Audience[]) {
  const uses = (a: Audience) => !!(kind === 'faculty' ? a.audience_faculties : a.audience_departments)?.includes(id);
  const ng = guides.filter(uses).length;
  const na = updates.filter(uses).length;
  const parts = [ng && `${ng} guide${ng === 1 ? '' : 's'}`, na && `${na} update${na === 1 ? '' : 's'}`].filter(Boolean).join(' and ');
  return { guides: ng, updates: na, inUse: ng + na > 0, parts };
}

// Short description for admin lists: "Everyone", or the names of what is targeted.
type Named = { id: string; name?: string } | Record<string, any>;
export function audienceText(a: Audience, faculties: Named[], departments: Named[]): string {
  const names = [
    ...(a.audience_faculties ?? []).map((id) => `${faculties.find((f) => f.id === id)?.name ?? id} (whole faculty)`),
    ...(a.audience_departments ?? []).map((id) => departments.find((d) => d.id === id)?.name ?? id),
  ];
  return names.length ? names.join(', ') : 'Everyone';
}
