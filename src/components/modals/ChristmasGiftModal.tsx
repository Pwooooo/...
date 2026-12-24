"use client";

import React, { useEffect, useState } from "react";
import { Gift, Snowflake, Sparkles, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { getNameColorClass } from "@/lib/name-colors";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";

const GIFT_CLAIMED_KEY = "entropy_christmas_gift_2026_claimed";

export default function ChristmasGiftModal() {
  const { user, updateUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [cursorGlow, setCursorGlow] = useState<{ x: number; y: number; active: boolean }>({
    x: 50,
    y: 30,
    active: false,
  });
  const [btnGlow, setBtnGlow] = useState<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  const isOwner =
    Boolean(user) &&
    ((user?.handle || "").replace(/^@/, "").trim().toLowerCase() === "0" ||
      (user?.name || "").trim().toLowerCase() === "0" ||
      (user?.id || "").trim().toLowerCase() === "u-1792083556851");

  useEffect(() => {
    if (!isOwner) {
      setOpen(false);
      return;
    }
    try {
      const claimed = localStorage.getItem(GIFT_CLAIMED_KEY) === "true";
      if (!claimed) {
        setOpen(true);
      }
    } catch {
      setOpen(true);
    }
  }, [isOwner]);

  if (!open || !user) return null;

  const handleClaim = () => {
    try {
      localStorage.setItem(GIFT_CLAIMED_KEY, "true");
    } catch {}
    updateUser({ nameColor: "frost" });
    setOpen(false);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-200">
      <div
        className="fixed inset-0"
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <div
        className="relative z-10 w-full max-w-sm rounded-lg overflow-hidden shadow-[0_28px_90px_rgba(0,0,0,0.65)] text-center p-6 animate-in zoom-in-95 duration-200 border-0"
        style={{
          background:
            "radial-gradient(ellipse 95% 65% at 50% 0%, rgba(224,242,254,0.34) 0%, rgba(125,211,252,0.16) 42%, transparent 72%), linear-gradient(165deg, #1b3656 0%, #0f2238 48%, #091524 100%)",
        }}
        onClick={(e) => e.stopPropagation()}
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          setCursorGlow({
            x: e.clientX - rect.left,
            y: e.clientY - rect.top,
            active: true,
          });
        }}
        onMouseLeave={() => setCursorGlow((prev) => ({ ...prev, active: false }))}
      >
        {/* Interactive cursor spotlight glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: cursorGlow.active ? 1 : 0,
            background: `radial-gradient(240px circle at ${cursorGlow.x}px ${cursorGlow.y}px, rgba(224, 242, 254, 0.24), rgba(125, 211, 252, 0.08) 45%, transparent 75%)`,
          }}
        />
        {/* Subtle dreamy white-blue shimmer */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-sky-200/15 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -left-12 h-44 w-44 rounded-full bg-white/15 blur-3xl"
        />

        <button
          type="button"
          onClick={() => setOpen(false)}
          className="absolute top-3 right-3 p-1.5 rounded-lg text-sky-200/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          aria-label="Close gift popup"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Custom Gift Icon */}
        <div className="relative mx-auto mb-3 h-24 w-24 flex items-center justify-center">
          <img
            src="/christmas-gift.png"
            alt="Christmas Gift"
            draggable={false}
            className="h-full w-full object-contain drop-shadow-[0_10px_28px_rgba(186,230,253,0.45)] select-none"
          />
        </div>

        <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-sky-300 mb-1">
          <img
            src="/christmas-star.png"
            alt=""
            aria-hidden="true"
            draggable={false}
            className="h-4 w-4 object-contain select-none"
          />
          <span>Christmas 2026 Gift</span>
        </div>

        <h2 className="text-xl font-bold text-white tracking-tight">
          Merry Christmas!
        </h2>
        <p className="text-xs text-sky-100/75 mt-1.5 leading-relaxed">
          You&apos;ve unlocked an exclusive animated{" "}
          <span className="font-semibold text-white">Christmas Frost</span> name color.
        </p>

        {/* Live Profile Header Preview */}
        <div className="mt-5 py-2 px-1 flex items-center justify-center gap-3.5 text-left">
          <div className="relative h-14 w-14 flex-shrink-0">
            <div className="h-full w-full rounded-full overflow-hidden bg-[#102034]">
              <img
                src={user.avatarUrl || user.avatar || "/default-avatar.png"}
                alt={user.name || "User"}
                className="h-full w-full object-cover"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                }}
              />
            </div>
            <AvatarDecorationOverlay decorationId={user.avatarDecoration} />
          </div>

          <div className="min-w-0 flex-1">
            <p
              className={`text-lg font-bold tracking-tight leading-tight ${getNameColorClass(
                "frost",
                "text-white"
              )}`}
            >
              {user.name || "Creator"}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] flex-wrap">
              <span
                className={`font-semibold font-mono ${getNameColorClass(
                  "frost",
                  "text-sky-200"
                )}`}
              >
                @{user.handle || "0"}
              </span>
              <span className="text-sky-200/40">•</span>
              <span className="text-sky-200/60">
                {user.subscribersCount ?? 0} subscribers
              </span>
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={handleClaim}
          onMouseMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setBtnGlow({
              x: e.clientX - rect.left,
              y: e.clientY - rect.top,
              active: true,
            });
          }}
          onMouseLeave={() => setBtnGlow((prev) => ({ ...prev, active: false }))}
          className="btn-white !border-0 relative overflow-hidden w-full mt-5 py-2.5 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute -inset-px transition-opacity duration-200"
            style={{
              opacity: btnGlow.active ? 1 : 0,
              background: `radial-gradient(120px circle at ${btnGlow.x}px ${btnGlow.y}px, rgba(56, 189, 248, 0.55), rgba(14, 165, 233, 0.22) 48%, transparent 78%)`,
            }}
          />
          <Gift className="relative z-10 h-3.5 w-3.5" />
          <span className="relative z-10">Claim Gift</span>
        </button>
      </div>
    </div>
  );
}
