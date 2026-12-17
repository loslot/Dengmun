import { NextRequest, NextResponse } from "next/server";
import { locales } from "@/lib/i18n";

const ADMIN_COOKIE = "dm_admin";

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const headers = new Headers(req.headers);

  if (pathname === "/admin" || pathname.startsWith("/admin/")) {
    // Cheap redirect only. The API checks the signed cookie on every admin request.
    const hasCookie = req.cookies.has(ADMIN_COOKIE);
    const url = req.nextUrl.clone();
    if (!hasCookie && pathname !== "/admin/login") {
      url.pathname = "/admin/login";
      return NextResponse.redirect(url);
    }
    if (hasCookie && pathname === "/admin/login") {
      url.pathname = "/admin";
      return NextResponse.redirect(url);
    }
    headers.set("x-locale", "en");
    return NextResponse.next({ request: { headers } });
  }

  const first = pathname.split("/")[1];
  if (!(locales as readonly string[]).includes(first)) {
    const url = req.nextUrl.clone();
    url.pathname = `/km${pathname === "/" ? "" : pathname}`; // Khmer is the default language
    return NextResponse.redirect(url);
  }
  headers.set("x-locale", first);
  return NextResponse.next({ request: { headers } });
}

export const config = { matcher: ["/((?!api|_next|.*\\..*).*)"] };
