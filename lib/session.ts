import { randomUUID } from "node:crypto";
import { cookies } from "next/headers";
import { SignJWT, jwtVerify } from "jose";
import { databaseEnabled, query } from "./db";
import type { SessionUser } from "./types";

const COOKIE_NAME = "sponsorloop_session";

function secret() {
  const value = process.env.SESSION_SECRET || (process.env.NODE_ENV === "production" ? "" : "sponsorloop-demo-session-secret-change-in-production");
  if (value.length < 32) throw new Error("SESSION_SECRET must be configured with at least 32 characters");
  return new TextEncoder().encode(value);
}

async function createSessionToken(user: SessionUser, sessionId: string) {
  return new SignJWT({ user })
    .setProtectedHeader({ alg: "HS256" })
    .setJti(sessionId)
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secret());
}

export async function setSession(user: SessionUser) {
  const sessionId = randomUUID();
  const token = await createSessionToken(user, sessionId);
  if (databaseEnabled) {
    await query(
      "INSERT INTO web_sessions (id, user_id, organization_id, expires_at) VALUES ($1,$2,$3,now()+interval '2 hours')",
      [sessionId, user.id, user.organizationId],
    );
  }
  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 2
  });
}

export async function clearSession() {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (token && databaseEnabled) {
    const claims = await jwtVerify(token, secret()).catch(() => null);
    if (claims?.payload.jti) await query("DELETE FROM web_sessions WHERE id=$1", [claims.payload.jti]);
  }
  store.set(COOKIE_NAME, "", { httpOnly: true, path: "/", maxAge: 0 });
}

export async function getSession(): Promise<SessionUser | null> {
  const store = await cookies();
  const token = store.get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const claims = payload.user as SessionUser | undefined;
    if (!claims) return null;
    if (!databaseEnabled) return process.env.NODE_ENV === "production" ? null : claims;
    if (!payload.jti) return null;
    const { rows: [current] } = await query<SessionUser>(
      `SELECT u.id, u.email, u.display_name AS name, u.locale, m.role,
              o.id AS "organizationId", o.name_en AS "organizationName"
       FROM users u JOIN memberships m ON m.user_id=u.id JOIN organizations o ON o.id=m.organization_id
       JOIN web_sessions s ON s.user_id=u.id AND s.organization_id=o.id
       WHERE u.id=$1 AND o.id=$2 AND s.id=$3 AND s.expires_at>now()`,
      [claims.id, claims.organizationId, payload.jti],
    );
    return current ?? null;
  } catch {
    return null;
  }
}
