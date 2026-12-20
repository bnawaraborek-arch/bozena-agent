import { privateChatContext } from '../../../lib/private-chat';

const headers = { 'Cache-Control': 'no-store' };
export async function GET(request: Request) {
  try {
    const { db } = await privateChatContext();
    const id = new URL(request.url).searchParams.get('id');
    if (id !== null) {
      if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(Number(id))) return new Response('Nieprawidłowy identyfikator.', { status: 400, headers });
      const parent = await db.from('conversations').select('id').eq('id', Number(id)).maybeSingle();
      if (parent.error) throw new Error();
      if (!parent.data) return new Response('Nie znaleziono rozmowy.', { status: 404, headers });
      const result = await db.from('messages').select('id, role, content, created_at').eq('conversation_id', Number(id)).order('created_at').order('id');
      if (result.error) throw new Error();
      return Response.json({ messages: result.data }, { headers });
    }
    const result = await db.from('conversations').select('id, title, created_at').order('created_at', { ascending: false }).order('id', { ascending: false });
    if (result.error) throw new Error();
    return Response.json({ conversations: result.data }, { headers });
  } catch (error) { return new Response('Dostęp niedostępny.', { status: error instanceof Error && error.message === 'UNAUTHENTICATED' ? 401 : 503, headers }); }
}
