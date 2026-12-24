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
        className="relative z-10 w-full max-w-sm rounded-2xl overflow-hidden bg-[#0b1726] border border-sky-200/20 shadow-[0_24px_80px_rgba(0,0,0,0.65)] text-center p-6 animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Subtle frosty glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-32 bg-[radial-gradient(ellipse_at_top,rgba(125,211,252,0.28),transparent_70%)]"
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
            className="h-full w-full object-contain drop-shadow-[0_10px_24px_rgba(125,211,252,0.35)] select-none"
          />
        </div>

        <div className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-widest text-sky-300 mb-1">
          <Sparkles className="h-3 w-3" />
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
          className="btn-white w-full mt-5 py-2.5 text-xs font-semibold cursor-pointer flex items-center justify-center gap-2"
        >
          <Gift className="h-3.5 w-3.5" />
          <span>Claim Gift</span>
        </button>
      </div>
    </div>
  );
}
