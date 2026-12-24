import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { Redis } from "@upstash/redis";
import { sendVerificationEmail } from "@/lib/email";

export const dynamic = "force-dynamic";

interface StoredCode {
  hash: string;
  expiresAt: number;
}

const memoryCodes = new Map<string, StoredCode>();

function getRedisClient(): Redis | null {
  const url =
    process.env.UPSTASH_REDIS_REST_URL ||
    process.env.KV_REST_API_URL ||
    "";
  const token =
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    process.env.KV_REST_API_TOKEN ||
    "";
  if (!url || !token) return null;
  try {
    return new Redis({ url, token });
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body?.email || "").trim().toLowerCase();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json(
        { success: false, error: "Please enter a valid email address." },
        { status: 400 }
      );
    }

    const code = String(crypto.randomInt(100000, 999999));
    const hash = crypto.createHash("sha256").update(code).digest("hex");
    const expiresAt = Date.now() + 10 * 60 * 1000;

    memoryCodes.set(email, { hash, expiresAt });
    const redis = getRedisClient();
    if (redis) {
      try {
        await redis.set(`entropy:verify:${email}`, { hash, expiresAt }, { ex: 600 });
      } catch (err) {
        console.warn("Redis set verification code failed:", err);
      }
    }

    const result = await sendVerificationEmail(email, code);
    if (!result.success) {
      return NextResponse.json(
        { success: false, error: result.error || "Failed to send verification email." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error sending verification code";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
