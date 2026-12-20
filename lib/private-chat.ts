import 'server-only';
import { createAuthClient } from './auth-client';

export const privateChatEnabled = () => process.env.PRIVATE_CHAT_READY === 'true';
export async function privateChatContext() {
  if (!privateChatEnabled()) throw new Error('DISABLED');
  const db = await createAuthClient();
  const { data, error } = await db.auth.getUser();
  if (error || !data.user) throw new Error('UNAUTHENTICATED');
  return { db, user: data.user };
}
