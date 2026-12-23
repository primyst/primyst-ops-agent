import { NextResponse, type NextRequest } from "next/server";

// One shared staff password until real login is added
export function proxy(request: NextRequest) {
  const password = process.env.APP_PASSWORD;
  const header = request.headers.get("authorization");

  if (password && header === `Basic ${btoa(`staff:${password}`)}`) {
    return NextResponse.next();
  }

  return new NextResponse("Sign in required", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="Primyst Ops"' },
  });
}
