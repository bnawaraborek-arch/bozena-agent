import { privateChatContext } from '../../../lib/private-chat';
import { loadUserProfile, saveUserProfile } from '../../../lib/user-profile';
const headers = { 'Cache-Control': 'no-store' };
export async function GET() {
  try { await privateChatContext(); return Response.json(await loadUserProfile(), { headers }); }
  catch { return new Response('Profil niedostępny.', { status: 503, headers }); }
}
export async function POST(request: Request) {
  try {
    const { user } = await privateChatContext();
    const url = new URL(request.url);
    if (request.headers.get('origin') !== `${url.protocol}//${request.headers.get('host') ?? url.host}`) return new Response('Brak dostępu.', { status: 403, headers });
    const body = await request.json();
    if (body.sessionUserId !== user.id || typeof body.source !== 'string' || !body.update || typeof body.update !== 'object' || Array.isArray(body.update) || Object.keys(body.update).some(k => !['name', 'preferences'].includes(k)) || (body.update.name !== undefined && typeof body.update.name !== 'string') || (body.update.preferences !== undefined && (!body.update.preferences || typeof body.update.preferences !== 'object' || Array.isArray(body.update.preferences) || Object.values(body.update.preferences).some(value => typeof value !== 'string')))) return new Response('Nieprawidłowe dane.', { status: 400, headers });
    if (!await saveUserProfile(body.update, body.source)) return new Response('Nie zapisano profilu.', { status: 400, headers });
    return new Response(null, { status: 204, headers });
  } catch { return new Response('Profil niedostępny.', { status: 503, headers }); }
}
