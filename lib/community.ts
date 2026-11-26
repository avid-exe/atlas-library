// Official Atlas Library WhatsApp community channel.
export const COMMUNITY_URL = 'https://whatsapp.com/channel/0029Vb9303PLY6czypOJq71Y';
export const COMMUNITY_PROMPT_KEY = 'atlas-community-prompt';

export type CommunityChoice = 'joined' | 'dismissed';

export function communityPromptSeen(): boolean {
  try { return !!localStorage.getItem(COMMUNITY_PROMPT_KEY); } catch { return false; }
}

export function rememberCommunityChoice(choice: CommunityChoice): void {
  try { localStorage.setItem(COMMUNITY_PROMPT_KEY, JSON.stringify({ choice, at: Date.now() })); } catch {}
}
