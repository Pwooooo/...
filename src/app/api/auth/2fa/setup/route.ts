import { NextRequest, NextResponse } from "next/server";
import { buildOtpAuthUri, generateBase32Secret } from "@/lib/totp";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const rawHandle = typeof body?.handle === "string" ? body.handle : "";
    const cleanHandle = rawHandle.replace(/^%40|^@/, "").trim().toLowerCase();

    if (!cleanHandle) {
      return NextResponse.json({ success: false, error: "Handle is required." }, { status: 400 });
    }

    const secret = generateBase32Secret(20);
    const otpauthUri = buildOtpAuthUri(`@${cleanHandle}`, secret, "Entropy");
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(
      otpauthUri
    )}`;

    return NextResponse.json(
      {
        success: true,
        secret,
        otpauthUri,
        qrUrl,
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to initialize 2FA setup";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
