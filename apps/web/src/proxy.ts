// Next 16 proxy (formerly middleware). Optimistic check only: real authorization happens in use cases.
import { NextResponse, type NextRequest } from 'next/server';

const SESSION_COOKIE = 'nl_session';

export function proxy(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = '/sign-in';
  url.search = `?next=${encodeURIComponent(request.nextUrl.pathname)}`;
  return NextResponse.redirect(url);
}

export const config = { matcher: ['/orders/:path*'] };
