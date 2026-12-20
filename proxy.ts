import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Dotychczasowe API używa uprzywilejowanego klienta i pozostaje wyłączone.
export async function proxy(request: NextRequest) {
  const path = request.nextUrl.pathname;
  const authRoutes = ['/api/auth/login', '/api/auth/register', '/api/auth/logout', '/api/auth/session'];
  if (path === '/login' || path === '/auth/google' || path === '/auth/callback' || authRoutes.includes(path)) return NextResponse.next();
  const isApi = path === '/api' || path.startsWith('/api/');
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_PUBLISHABLE_KEY?.trim();
  let response = NextResponse.next({ request });
  let authenticated = false;
  if (url && key) {
    try {
      const client = createServerClient(url, key, { cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: changes => {
          for (const { name, value } of changes) request.cookies.set(name, value);
          response = NextResponse.next({ request });
          for (const { name, value, options } of changes) response.cookies.set(name, value, options);
        },
      } });
      const { data, error } = await client.auth.getUser();
      authenticated = !error && Boolean(data.user);
    } catch { authenticated = false; }
  }
  if (!authenticated) {
    if (isApi) return new NextResponse('Brak dostępu. Zaloguj się.', { status: 401, headers: { 'Cache-Control': 'no-store' } });
    return NextResponse.redirect(new URL('/login', request.url));
  }
  const privateRoutes = ['/api/private-chat', '/api/private-conversations', '/api/private-profile'];
  if (isApi && path !== '/api/temporary-chat' && !(process.env.PRIVATE_CHAT_READY === 'true' && privateRoutes.includes(path))) return new NextResponse('Funkcja jest tymczasowo niedostępna.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  response.headers.set('Cache-Control', 'no-store');
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
