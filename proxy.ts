import { getSessionCookie } from "better-auth/cookies";
import { NextRequest, NextResponse } from "next/server";

export function proxy(request: NextRequest) {
  const protectedPaths = ["/dashboard", "/api/agent", "/api/approvals"];
  const shouldProtect = protectedPaths.some((path) =>
    request.nextUrl.pathname.startsWith(path),
  );

  if (!shouldProtect) {
    return NextResponse.next();
  }

  if (!getSessionCookie(request)) {
    if (request.nextUrl.pathname.startsWith("/api/")) {
      return Response.json({ error: "Unauthorized." }, { status: 401 });
    }

    return NextResponse.redirect(new URL("/sign-in", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/api/agent/:path*", "/api/approvals/:path*"],
};
