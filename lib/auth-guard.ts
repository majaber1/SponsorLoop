import { NextResponse } from "next/server";
import { getSession } from "./session";
import { databaseEnabled } from "./db";

export async function requireAuth() {
  const user = await getSession();
  if (!user) {
    if (process.env.NODE_ENV === "production" || databaseEnabled) {
      return { user: null, error: NextResponse.json({ error: "Authentication required" }, { status: 401 }) };
    }
  }
  return { user, error: null };
}
