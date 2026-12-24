import { NextResponse, type NextRequest } from 'next/server';

const BACKEND_URL = process.env.BACKEND_URL ?? 'http://localhost:8000';

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // ABSOLUTE FIRST CHECK — webhooks must never be rewritten by Next.js.
  // nginx routes them directly to FastAPI. Any rewrite re-serializes the
  // body and breaks Meta's HMAC signature verification.
  if (pathname.startsWith('/api/v1/webhooks/')) {
    return NextResponse.next();
  }

  if (pathname.startsWith('/api/v1/')) {
    return NextResponse.rewrite(new URL(pathname + search, BACKEND_URL));
  }

  const hasSession = req.cookies.has('ns_session');
  const isLogin = pathname === '/login';
  // Facebook, Instagram and connectIPS always return to /?…: open the page that shows the outcome.
  const back = /[?&](fb|ig|payment)[_=]/.exec(search)?.[1];
  // ?ig_connected is also how every "Log in with Instagram" ends: only someone who left from Channels (cookie set there) goes back to it.
  const loggedIn = search.includes('ig_connected=') && !req.cookies.has('ns_channels');
  if (pathname === '/' && hasSession && back && !loggedIn) {
    const res = NextResponse.redirect(new URL((back === 'payment' ? '/dashboard' : '/channels') + search, req.url));
    res.cookies.delete('ns_channels');
    return res;
  }
  if (pathname === '/' && hasSession) return NextResponse.redirect(new URL('/conversations', req.url)); // the dashboard opens on the inbox
  if (/^\/new(\/|$)/.test(pathname)) return NextResponse.redirect(new URL((pathname.slice(4) || '/') + search, req.url)); // the dashboard lived under /new until Dec 2026
  if (pathname === '/register') return NextResponse.redirect(new URL('/login?mode=signup', req.url));
  if (pathname === '/verify') return NextResponse.next(); // emailed link; works with or without a session
  if (pathname === '/landing') return NextResponse.redirect(new URL('/', req.url), 308); // the landing page lives at / only (the rewrite below doesn't pass through here)
  if (!hasSession && pathname === '/' && !search) return NextResponse.rewrite(new URL('/landing', req.url)); // logged-out visitors see the landing page at /
  if (pathname === '/privacy' || pathname === '/terms') return NextResponse.next(); // public legal pages: app review needs them without a login
  if (!hasSession && !isLogin) return NextResponse.redirect(new URL('/login' + search, req.url)); // keep ?ig_error= from the OAuth callback
  if (hasSession && isLogin) return NextResponse.redirect(new URL('/', req.url));
  return NextResponse.next();
}

export const config = {
  // .svg/.png: public/ logos and landing images must load on the logged-out login page (the 3D bubble draws sanchar-mailbox.svg)
  matcher: ['/((?!api|_next|favicon.ico|.*\\.(?:svg|png|jpg)$).*)', '/api/v1/:path*'],
};