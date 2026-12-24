import { NextRequest, NextResponse } from "next/server";
import { getKvUserByHandle, saveKvUser, getAllKvUsers, UserRecord } from "@/lib/kv-users";

export const dynamic = "force-dynamic";

function sanitizePublicUser(user: UserRecord, includeEmail = false) {
  const { twoFactorSecret: _secret, email, ...rest } = user;
  if (includeEmail && email !== undefined) {
    return { ...rest, email };
  }
  return rest;
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const handle = searchParams.get("handle");

    if (handle) {
      const user = await getKvUserByHandle(handle);
      if (!user) {
        return NextResponse.json({ success: false, error: "User not found" }, { status: 404 });
      }
      return NextResponse.json(
        { success: true, user: sanitizePublicUser(user, true) },
        { headers: { "Cache-Control": "no-store" } }
      );
    }

    const users = (await getAllKvUsers()).map((u) => sanitizePublicUser(u, false));
    return NextResponse.json(
      { success: true, users },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error fetching users";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, name, handle, email, bio, country, avatarUrl, avatarPosition, avatarDecoration, nameColor, bannerUrl, bannerPosition } = body;

    if (!handle) {
      return NextResponse.json({ success: false, error: "Handle is required" }, { status: 400 });
    }

    const cleanHandle = handle.replace(/^%40|^@/, "").trim().toLowerCase();
    const existing = await getKvUserByHandle(cleanHandle);

    const userToSave: UserRecord = {
      id: id ?? existing?.id ?? `u-${Date.now()}`,
      name: name !== undefined ? (name || cleanHandle) : (existing?.name || cleanHandle),
      email: email !== undefined ? email : existing?.email,
      handle: cleanHandle,
      bio: bio !== undefined ? bio : existing?.bio,
      country: country !== undefined ? country : existing?.country,
      avatarUrl: avatarUrl !== undefined ? avatarUrl : existing?.avatarUrl,
      avatar: body.avatar !== undefined ? body.avatar : existing?.avatar,
      avatarPosition: avatarPosition !== undefined ? avatarPosition : existing?.avatarPosition,
      avatarDecoration: avatarDecoration !== undefined ? avatarDecoration : existing?.avatarDecoration,
      nameColor: nameColor !== undefined ? nameColor : existing?.nameColor,
      bannerUrl: bannerUrl !== undefined ? bannerUrl : existing?.bannerUrl,
      bannerPosition: bannerPosition !== undefined ? bannerPosition : existing?.bannerPosition,
      joinedAt: body.joinedAt || existing?.joinedAt || "Joined recently",
      twoFactorEnabled: existing?.twoFactorEnabled,
      twoFactorSecret: existing?.twoFactorSecret,
    };

    await saveKvUser(userToSave);

    return NextResponse.json({ success: true, user: sanitizePublicUser(userToSave, true) });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Error saving user";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
