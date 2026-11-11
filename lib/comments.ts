// Only publish replies connected to a visible root. Hidden parents hide their whole thread.
export function visibleComments<T extends { id: string; parent_id: string | null }>(rows: T[]): T[] {
  const visible = new Set(rows.filter((c) => !c.parent_id).map((c) => c.id));
  let changed = true;
  while (changed) {
    changed = false;
    for (const c of rows) if (c.parent_id && visible.has(c.parent_id) && !visible.has(c.id)) {
      visible.add(c.id);
      changed = true;
    }
  }
  return rows.filter((c) => visible.has(c.id));
}
