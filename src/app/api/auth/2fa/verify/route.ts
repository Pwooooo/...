import { NextRequest, NextResponse } from "next/server";
import { getKvUserByHandle, saveKvUser } from "@/lib/kv-users";
import { verifyTotpToken } from "@/lib/totp";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawHandle = typeof body?.handle === "string" ? body.handle : "";
    const cleanHandle = rawHandle.replace(/^%40|^@/, "").trim().toLowerCase();
    const code = typeof body?.code === "string" ? body.code.trim() : "";
    const mode = body?.mode === "disable" ? "disable" : "enable";
    const secret = typeof body?.secret === "string" ? body.secret.trim() : "";

    if (!cleanHandle) {
      return NextResponse.json({ success: false, error: "Handle is required." }, { status: 400 });
    }

    if (!/^\d{6}$/.test(code)) {
      return NextResponse.json({ success: false, error: "Enter a valid 6-digit code." }, { status: 400 });
    }

    const existing = await getKvUserByHandle(cleanHandle);

    if (mode === "enable") {
      if (!secret) {
        return NextResponse.json({ success: false, error: "Setup secret is missing." }, { status: 400 });
      }
      if (!verifyTotpToken(secret, code)) {
        return NextResponse.json(
          { success: false, error: "Invalid code. Check your authenticator app and try again." },
          { status: 400 }
        );
      }

      await saveKvUser({
        id: existing?.id || `u-${Date.now()}`,
        name: existing?.name || cleanHandle,
        handle: cleanHandle,
        email: existing?.email,
        avatarUrl: existing?.avatarUrl,
        avatar: existing?.avatar,
        avatarPosition: existing?.avatarPosition,
        avatarDecoration: existing?.avatarDecoration,
        nameColor: existing?.nameColor,
        bannerUrl: existing?.bannerUrl,
        bannerPosition: existing?.bannerPosition,
        bio: existing?.bio,
        country: existing?.country,
        joinedAt: existing?.joinedAt || "Joined recently",
        twoFactorEnabled: true,
        twoFactorSecret: secret,
      });

      return NextResponse.json({ success: true, twoFactorEnabled: true });
    }

    // Disable flow
    if (!existing?.twoFactorSecret) {
      return NextResponse.json(
        { success: false, error: "Two-factor authentication is not enabled for this account." },
        { status: 400 }
      );
    }

    if (!verifyTotpToken(existing.twoFactorSecret, code)) {
      return NextResponse.json(
        { success: false, error: "Invalid authenticator code." },
        { status: 400 }
      );
    }

    await saveKvUser({
      ...existing,
      twoFactorEnabled: false,
      twoFactorSecret: undefined,
    });

    return NextResponse.json({ success: true, twoFactorEnabled: false });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to verify 2FA code";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
