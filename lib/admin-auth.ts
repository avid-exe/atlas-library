import { cookies } from 'next/headers';
import { parseAdminUsers, verifySession } from './admin-token';

export const COOKIE = 'atlas_admin';
export const adminUsers = () => parseAdminUsers(process.env.ADMIN_USERS, process.env.ADMIN_PASSWORD);
export const salt = () => process.env.IP_SALT ?? '';
// Sessions are signed with IP_SALT, so admin is only usable when both a user and a salt exist.
export const authConfigured = () => adminUsers().length > 0 && salt().length > 0;

// Username of the signed-in editor, or null.
export async function getAdmin(): Promise<string | null> {
  if (!authConfigured()) return null;
  const val = (await cookies()).get(COOKIE)?.value ?? '';
  return val ? verifySession(val, adminUsers(), salt()) : null;
}

export async function isAdmin() {
  return (await getAdmin()) !== null;
}
