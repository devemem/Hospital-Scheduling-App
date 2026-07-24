import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { getToken } from "next-auth/jwt";

export async function middleware(request: NextRequest) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  const { pathname } = request.nextUrl;

  // Let API endpoints and static assets pass through to their route handlers
  if (
    pathname.startsWith("/api") ||
    pathname.startsWith("/_next") ||
    pathname.includes(".") ||
    pathname === "/"
  ) {
    return NextResponse.next();
  }

  // 1. Not logged in
  if (!token) {
    if (pathname === "/login") {
      return NextResponse.next();
    }
    return NextResponse.redirect(new URL("/login", request.url));
  }

  const role = token.role;
  const hasProfile = token.hasProfile;

  // 2. Already logged in, trying to access login page
  if (pathname === "/login") {
    if (role === "PATIENT") {
      return NextResponse.redirect(new URL(hasProfile ? "/patient" : "/onboarding", request.url));
    }
    if (role === "DOCTOR") return NextResponse.redirect(new URL("/doctor", request.url));
    if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", request.url));
  }

  // 3. Onboarding validation for Patients
  if (role === "PATIENT") {
    if (!hasProfile && pathname !== "/onboarding") {
      return NextResponse.redirect(new URL("/onboarding", request.url));
    }
    if (hasProfile && pathname === "/onboarding") {
      return NextResponse.redirect(new URL("/patient", request.url));
    }
  }

  // 4. Role namespace protection
  if (pathname.startsWith("/patient") && role !== "PATIENT") {
    const dest = role === "DOCTOR" ? "/doctor" : "/admin";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  if (pathname.startsWith("/doctor") && role !== "DOCTOR") {
    const dest = role === "PATIENT" ? (hasProfile ? "/patient" : "/onboarding") : "/admin";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  if (pathname.startsWith("/admin") && role !== "ADMIN") {
    const dest = role === "PATIENT" ? (hasProfile ? "/patient" : "/onboarding") : "/doctor";
    return NextResponse.redirect(new URL(dest, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for assets and API routes.
     */
    "/((?!api|_next/static|_next/image|favicon.ico|vercel.svg|next.svg).*)",
  ],
};
