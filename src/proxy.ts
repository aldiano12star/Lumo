import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/lib/auth.config";

const { auth } = NextAuth(authConfig);

function isPublicPath(pathname: string): boolean {
  if (pathname === "/login") return true;
  if (pathname.startsWith("/api/auth/passkey/")) {
    return (
      pathname === "/api/auth/passkey/login/options" ||
      pathname === "/api/auth/passkey/login/verify"
    );
  }
  if (pathname.startsWith("/api/auth/")) return true;
  if (pathname === "/api/health/db") return true;
  if (pathname === "/api/cron/dispatch") return true;
  if (pathname === "/api/telegram/webhook") return true;
  if (pathname === "/manifest.json" || pathname === "/sw.js") return true;
  if (pathname.startsWith("/icons/")) return true;
  if (pathname.startsWith("/_next/")) return true;
  if (pathname === "/favicon.ico") return true;
  return false;
}

export default auth((req) => {
  const { pathname } = req.nextUrl;
  const isLoggedIn = Boolean(req.auth);

  if (pathname === "/login" && isLoggedIn) {
    return NextResponse.redirect(new URL("/", req.nextUrl));
  }

  if (!isLoggedIn && !isPublicPath(pathname)) {
    if (pathname.startsWith("/api/")) {
      return NextResponse.json(
        { error: "Akses ditolak: Sesi tidak sah." },
        { status: 401 }
      );
    }
    return NextResponse.redirect(new URL("/login", req.nextUrl));
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    "/((?!api/auth/(?!passkey/(?:register|credentials))|api/health/db|api/telegram/webhook|sw\\.js|manifest\\.json|icons/|_next/static|_next/image|favicon\\.ico).*)",
  ],
};
