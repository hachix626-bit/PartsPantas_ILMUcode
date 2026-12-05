import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";

// Routes that don't require a session. /quote/[token] lets partner shops
// submit quotes from the Telegram link without logging in, and the Telegram
// webhook is authenticated by its own secret header.
const PUBLIC_PAGES = [/^\/login$/, /^\/quote\/[^/]+$/];
const PUBLIC_APIS = [
  /^\/api\/auth\/login$/,
  /^\/api\/quote\/[^/]+$/,
  /^\/api\/telegram$/,
];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isPublicPage = PUBLIC_PAGES.some((re) => re.test(pathname));
  const isPublicApi = PUBLIC_APIS.some((re) => re.test(pathname));
  if (isPublicPage || isPublicApi) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const secret = process.env.SESSION_SECRET;
  const authenticated =
    !!secret && (await verifySessionToken(token, secret));

  if (authenticated) {
    return NextResponse.next();
  }

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const loginUrl = new URL("/login", request.url);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: ["/((?!_next|favicon.ico).*)"],
};
