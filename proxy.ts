import { NextResponse, type NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  if (process.env.NODE_ENV === "production" && !process.env.DATABASE_URL &&
      !["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    return NextResponse.json({ error: "database_unavailable" }, { status: 503 });
  }
  return NextResponse.next();
}

export const config = { matcher: "/api/:path*" };
