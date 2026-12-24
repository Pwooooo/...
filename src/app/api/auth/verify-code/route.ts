import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { Redis } from "@upstash/redis";

export const dynamic = "force-dynamic";

interface StoredCode {
  hash: string;
  expiresAt: number;
}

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
    const code = String(body?.code || "").trim();

    if (!email || !/^\d{6}$/.test(code)) {
      return NextResponse.json(
        { success: false, error: "Enter the 6-digit verification code." },
        { status: 400 }
      );
    }

    const redis = getRedisClient();
    if (!redis) {
      return NextResponse.json(
        { success: false, error: "Verification store is not configured." },
        { status: 500 }
      );
    }

    const stored = await redis.get<StoredCode>(`entropy:verify:${email}`);
    if (!stored || !stored.hash || Date.now() > stored.expiresAt) {
      return NextResponse.json(
        { success: false, error: "Code expired or not found. Please resend." },
        { status: 400 }
      );
    }

    const submittedHash = crypto.createHash("sha256").update(code).digest("hex");
    if (submittedHash !== stored.hash) {
      return NextResponse.json(
        { success: false, error: "Incorrect verification code." },
        { status: 400 }
      );
    }

    await redis.del(`entropy:verify:${email}`);
    return NextResponse.json({ success: true, verified: true });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error verifying code";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
