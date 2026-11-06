// One place for admin route plumbing: sign-in check, database check and the audit trail.
// Every admin route is wrapped in adminRead (no changes) or adminWrite (changes something).
// adminWrite handlers MUST say what they did, so a route cannot silently skip the audit log.
import { getAdmin } from './admin-auth';
import { dbOn, sb } from './db';

export type AuditAction = 'create' | 'update' | 'delete' | 'verify' | 'approve' | 'import' | 'upload';
export type AuditEntry = { action: AuditAction; table: string; target?: string | null; summary: string };
export type Written = { response: Response; audit: AuditEntry | AuditEntry[] | null };

type Args<P> = { req: Request; actor: string; params: P };
type RouteCtx<P> = { params: Promise<P> };

const json = (error: string, status: number) => Response.json({ error }, { status });

async function gate(): Promise<{ actor: string } | Response> {
  const actor = await getAdmin();
  if (!actor) return json('Not signed in.', 401);
  if (!dbOn) return json('Supabase is not configured.', 503);
  return { actor };
}

export async function writeAudit(actor: string, entries: AuditEntry[]) {
  if (!entries.length) return;
  const rows = entries.map((e) => ({ actor, action: e.action, table_name: e.table, target: e.target ?? null, summary: e.summary.slice(0, 300) }));
  try {
    const r = await sb('audit_log', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify(rows) });
    if (!r.ok) console.error('[audit] could not write audit_log. Did you re-run supabase.sql?', r.status);
  } catch (e) {
    console.error('[audit] could not write audit_log', e);
  }
}

export function adminRead<P = Record<string, string>>(fn: (a: Args<P>) => Promise<Response>) {
  return async (req: Request, ctx: RouteCtx<P>): Promise<Response> => {
    const g = await gate();
    if (g instanceof Response) return g;
    return fn({ req, actor: g.actor, params: await ctx.params });
  };
}

export function adminWrite<P = Record<string, string>>(fn: (a: Args<P>) => Promise<Written>) {
  return async (req: Request, ctx: RouteCtx<P>): Promise<Response> => {
    const g = await gate();
    if (g instanceof Response) return g;
    const { response, audit } = await fn({ req, actor: g.actor, params: await ctx.params });
    if (response.ok) {
      const entries = audit ? (Array.isArray(audit) ? audit : [audit]) : [];
      if (!entries.length) {
        // Safety net: a successful change must always leave a trace.
        console.error('[audit] a successful admin change returned no audit entry:', new URL(req.url).pathname);
        entries.push({ action: 'update', table: 'unknown', target: new URL(req.url).pathname, summary: `${req.method} ${new URL(req.url).pathname}` });
      }
      await writeAudit(g.actor, entries);
    }
    return response;
  };
}
