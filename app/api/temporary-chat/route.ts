import { createOpenRouter } from '@openrouter/ai-sdk-provider';
import { convertToModelMessages, streamText, validateUIMessages } from 'ai';
import { createAuthClient } from '../../../lib/auth-client';

export const runtime = 'nodejs';
export const maxDuration = 60;
const headers = { 'Cache-Control': 'no-store' };

export async function POST(request: Request) {
  let userId: string;
  try {
    const client = await createAuthClient();
    const { data, error } = await client.auth.getUser();
    if (error || !data.user) throw new Error();
    userId = data.user.id;
  } catch { return new Response('Brak dostępu. Zaloguj się.', { status: 401, headers }); }

  const url = new URL(request.url);
  if (request.headers.get('origin') !== `${url.protocol}//${request.headers.get('host') ?? url.host}`)
    return new Response('Brak dostępu.', { status: 403, headers });

  let messages;
  try {
    const body = await request.json();
    if (!body || Object.keys(body).some(key => !['messages', 'sessionUserId'].includes(key)) || body.sessionUserId !== userId || !Array.isArray(body.messages) || body.messages.length > 100) throw new Error();
    messages = await validateUIMessages({ messages: body.messages });
    if (!messages.length || messages[messages.length - 1].role !== 'user' || messages.some(message =>
      !['user', 'assistant'].includes(message.role) || !message.parts.length || message.parts.some(part => part.type !== 'text' || part.text.length > 12000))) throw new Error();
    const last = messages[messages.length - 1];
    if (!last.parts.some(part => part.type === 'text' && part.text.trim())) throw new Error();
  } catch { return new Response('Nieprawidłowa rozmowa lub zmienione konto. Odśwież stronę.', { status: 400, headers }); }

  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  const model = process.env.OPENROUTER_MODEL?.trim();
  if (!apiKey || !model) return new Response('Brak konfiguracji czatu na serwerze.', { status: 503, headers });
  try {
    const result = streamText({
      model: createOpenRouter({ apiKey })(model),
      system: 'Jesteś BONA.AI, osobistym asystentem AI. Odpowiadaj jasno i uprzejmie.',
      messages: await convertToModelMessages(messages),
      abortSignal: request.signal,
      onError: () => {},
    });
    return result.toUIMessageStreamResponse({ headers, onError: () => 'Nie udało się uzyskać odpowiedzi modelu.' });
  } catch { return new Response('Nie udało się uzyskać odpowiedzi modelu.', { status: 502, headers }); }
}
