import { clientAddress, limitRequest } from "@/lib/request-rate-limit";
import { NextResponse } from "next/server";
import { z } from "zod";
import { databaseEnabled, pool } from "@/lib/db";
import { setSession } from "@/lib/session";
import { writeAuditLog } from "@/lib/audit";
import bcrypt from "bcryptjs";
import type { SessionUser } from "@/lib/types";

const sponsorSchema = z.object({
  type: z.literal("sponsor"),
  companyName: z.string().min(2),
  companyNameAr: z.string().optional(),
  industry: z.string().min(1),
  countryCode: z.string().length(2).default("SA"),
  city: z.string().optional(),
  website: z.string().url().optional().or(z.literal("")),
  contactName: z.string().min(2),
  contactEmail: z.string().email(),
  contactPhone: z.string().optional(),
  crNumber: z.string().optional(),
  description: z.string().optional(),
  password: z.string().min(8),
  locale: z.enum(["ar", "en"]).default("ar"),
});

const creatorSchema = z.object({
  type: z.literal("creator"),
  name: z.string().min(2),
  email: z.string().email(),
  contentType: z.string().min(1),
  primaryPlatform: z.string().min(1),
  followerRange: z.string().optional(),
  demographics: z.string().optional(),
  topCities: z.string().optional(),
  portfolioLinks: z.array(z.string()).optional(),
  password: z.string().min(8),
  locale: z.enum(["ar", "en"]).default("ar"),
});

const schema = z.discriminatedUnion("type", [sponsorSchema, creatorSchema]);

export async function POST(request: Request) {
  const ipLimit = await limitRequest("register:ip", clientAddress(request), 15, 600);
  if (ipLimit) return ipLimit;

  const body = await request.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid registration data", details: parsed.error.flatten() }, { status: 400 });
  }

  if (!databaseEnabled) {
    return NextResponse.json({ error: "Registration is not available yet. Database is not configured." }, { status: 503 });
  }

  if (!pool) {
    return NextResponse.json({ error: "Database unavailable" }, { status: 503 });
  }

  const data = parsed.data;

  if (data.type === "sponsor") {
    const emailLimit = await limitRequest("register:email", data.contactEmail.toLowerCase(), 5, 600);
    if (emailLimit) return emailLimit;

    const client = await pool.connect();
    try {
      await client.query("BEGIN");

      const existing = await client.query("SELECT id FROM users WHERE email=$1", [data.contactEmail.toLowerCase()]);
      if (existing.rows.length > 0) {
        await client.query("ROLLBACK");
        return NextResponse.json({ error: "Email already registered" }, { status: 409 });
      }

      const org = await client.query<{ id: string; name_en: string }>(
        `INSERT INTO organizations (name_en, name_ar, org_type, country_code, city, commercial_registration)
         VALUES ($1, $2, 'brand', $3, $4, $5)
         RETURNING id, name_en`,
        [data.companyName, data.companyNameAr || data.companyName, data.countryCode, data.city || null, data.crNumber || null],
      );

      const hash = await bcrypt.hash(data.password, 12);
      const user = await client.query<{ id: string; email: string; display_name: string; locale: string }>(
        `INSERT INTO users (email, display_name, locale, password_hash)
         VALUES ($1, $2, $3, $4)
         RETURNING id, email, display_name, locale`,
        [data.contactEmail.toLowerCase(), data.contactName, data.locale, hash],
      );

      await client.query(
        "INSERT INTO memberships (organization_id, user_id, role) VALUES ($1, $2, 'advertiser')",
        [org.rows[0].id, user.rows[0].id],
      );

      await client.query("COMMIT");

      const sessionUser: SessionUser = {
        id: user.rows[0].id,
        email: user.rows[0].email,
        name: user.rows[0].display_name,
        locale: data.locale,
        role: "advertiser",
        organizationId: org.rows[0].id,
        organizationName: org.rows[0].name_en,
      };
      await setSession(sessionUser);
      await writeAuditLog(sessionUser, "sponsor_registered", "user", sessionUser.id, null, { industry: data.industry });
      return NextResponse.json({ user: sessionUser }, { status: 201 });
    } catch (error) {
      await client.query("ROLLBACK");
      const message = error instanceof Error ? error.message : "Registration failed";
      return NextResponse.json({ error: message }, { status: 500 });
    } finally {
      client.release();
    }
  }

  // Creator registration
  const emailLimit = await limitRequest("register:email", data.email.toLowerCase(), 5, 600);
  if (emailLimit) return emailLimit;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const existing = await client.query("SELECT id FROM users WHERE email=$1", [data.email.toLowerCase()]);
    if (existing.rows.length > 0) {
      await client.query("ROLLBACK");
      return NextResponse.json({ error: "Email already registered" }, { status: 409 });
    }

    const org = await client.query<{ id: string; name_en: string }>(
      `INSERT INTO organizations (name_en, name_ar, org_type)
       VALUES ($1, $1, 'creator')
       RETURNING id, name_en`,
      [data.name],
    );

    const hash = await bcrypt.hash(data.password, 12);
    const user = await client.query<{ id: string; email: string; display_name: string; locale: string }>(
      `INSERT INTO users (email, display_name, locale, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id, email, display_name, locale`,
      [data.email.toLowerCase(), data.name, data.locale, hash],
    );

    await client.query(
      "INSERT INTO memberships (organization_id, user_id, role) VALUES ($1, $2, 'owner')",
      [org.rows[0].id, user.rows[0].id],
    );

    await client.query("COMMIT");

    const sessionUser: SessionUser = {
      id: user.rows[0].id,
      email: user.rows[0].email,
      name: user.rows[0].display_name,
      locale: data.locale,
      role: "owner",
      organizationId: org.rows[0].id,
      organizationName: org.rows[0].name_en,
    };
    await setSession(sessionUser);
    await writeAuditLog(sessionUser, "creator_registered", "user", sessionUser.id, null, { contentType: data.contentType, platform: data.primaryPlatform });
    return NextResponse.json({ user: sessionUser }, { status: 201 });
  } catch (error) {
    await client.query("ROLLBACK");
    const message = error instanceof Error ? error.message : "Registration failed";
    return NextResponse.json({ error: message }, { status: 500 });
  } finally {
    client.release();
  }
}
