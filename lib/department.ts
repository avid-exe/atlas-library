// Department targeting. An empty or missing list means "all students".
// This is a convenience filter for students, not access control: every page stays reachable by link.
export const forEveryone = (item: { departments?: string[] | null }) => !item.departments?.length;

export const isForDepartment = (item: { departments?: string[] | null }, dept: string) =>
  !!dept && !!item.departments?.includes(dept);

// With no department chosen, show everything. With one chosen, show items for everyone plus that department's.
export const visibleFor = (item: { departments?: string[] | null }, dept: string) =>
  !dept || forEveryone(item) || isForDepartment(item, dept);

// Stable sort: the chosen department's items first, everything else keeps its order.
export function deptFirst<T extends { departments?: string[] | null }>(list: T[], dept: string): T[] {
  if (!dept) return list;
  return [...list.filter((i) => isForDepartment(i, dept)), ...list.filter((i) => !isForDepartment(i, dept))];
}

export const DEPT_RE = /^[a-z0-9-]{1,60}$/;

type Tagged = { departments?: string[] | null };

// What deleting a department would affect. Items that only had this department become visible to everyone.
export function departmentUsage(key: string, guides: Tagged[], updates: Tagged[]) {
  const becomePublic = [...guides, ...updates].filter((x) => (x.departments ?? []).every((d) => d === key)).length;
  const ng = guides.length;
  const na = updates.length;
  const parts = [ng && `${ng} guide${ng === 1 ? '' : 's'}`, na && `${na} update${na === 1 ? '' : 's'}`].filter(Boolean).join(' and ');
  return { guides: ng, updates: na, becomePublic, inUse: ng + na > 0, parts };
}

// The department list of an item once `key` is removed.
export const withoutDepartment = (item: Tagged, key: string): string[] => (item.departments ?? []).filter((d) => d !== key);

// Server-side clean-up for a departments array coming from a client.
export function cleanDepartmentIds(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return Array.from(new Set(v.filter((x): x is string => typeof x === 'string' && DEPT_RE.test(x)))).slice(0, 100);
}
