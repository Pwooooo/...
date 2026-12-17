"use client";

import React, { useState } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAuth } from "@/context/AuthContext";
import { AVATAR_DECORATIONS } from "@/lib/decorations";
import { NAME_COLORS } from "@/lib/name-colors";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import {
  Check,
  CheckCircle2,
} from "lucide-react";

const SUBSCRIPTION_PERKS = [
  "Ad-free viewing across all videos and Shorts",
  "Supporter badge on your channel, comments, and forum posts",
  "Animated MP4/WebM avatar and channel banner support",
  "Early access to new creator & community features",
];

export default function ShopPage() {
  const { user, updateUser, openAuthModal } = useAuth();
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
  const [activeTab, setActiveTab] = useState<"featured" | "decorations" | "subscriptions" | "name-colors">("featured");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const price = billingCycle === "monthly" ? "$4.99" : "$49.99";
  const period = billingCycle === "monthly" ? "/month" : "/year";

  return (
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col">
      <Navbar onToggleSidebar={() => setCollapsedSidebar(!collapsedSidebar)} />

      <div className="flex flex-1">
        <Sidebar collapsed={collapsedSidebar} />

        <main className="flex-1 min-w-0 px-4 md:px-8 lg:px-12 py-8">
          <div className="max-w-3xl mx-auto w-full space-y-8">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  Shop
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  Avatar cosmetics and channel membership.
                </p>
              </div>
            </div>

            {/* Shop Category Tabs */}
            <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
              {[
                { id: "featured", label: "Featured" },
                { id: "decorations", label: "Avatar Decorations" },
                { id: "subscriptions", label: "Subscriptions" },
                { id: "name-colors", label: "Name Colors" },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id as typeof activeTab)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none ${
                      isActive
                        ? "bg-[#1b1b1b] text-white"
                        : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Avatar Decorations Section */}
            {(activeTab === "featured" || activeTab === "decorations") && (
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">Avatar & Profile Items</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Customizable avatar cosmetics and profile flair.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {AVATAR_DECORATIONS.map((deco) => {
                  const isEquipped = user?.avatarDecoration === deco.id;
                  return (
                  <div
                    key={deco.id}
                    onClick={() => {
                      if (!user) {
                        openAuthModal();
                        return;
                      }
                      const next = isEquipped ? "" : deco.id;
                      updateUser({ avatarDecoration: next });
                      showToast(next ? `Equipped ${deco.title}!` : `Unequipped ${deco.title}`);
                    }}
                    onContextMenu={(e) => e.preventDefault()}
                    className={`rounded-xl p-3.5 flex flex-col justify-between gap-3 transition-colors cursor-pointer group select-none ${
                      isEquipped ? "bg-[#171717]" : "bg-[#111111] hover:bg-[#151515]"
                    }`}
                  >
                    <div className="flex items-center justify-center py-1.5">
                      <div className="relative h-24 w-24 flex-shrink-0">
                        <div
                          className={`absolute ${deco.avatarPosClass} -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#1a1a1a] overflow-hidden flex items-center justify-center`}
                        >
                          {user?.avatarUrl &&
                          (user.avatarUrl.startsWith("data:video/") ||
                            /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
                            <video
                              src={user.avatarUrl}
                              autoPlay
                              loop
                              muted
                              playsInline
                              className="h-full w-full object-cover pointer-events-none select-none"
                              style={
                                user.avatarPosition
                                  ? {
                                      objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                                      transform: `scale(${user.avatarPosition.zoom})`,
                                    }
                                  : undefined
                              }
                            />
                          ) : (
                            <img
                              src={user?.avatarUrl || "/default-avatar.png"}
                              alt="Your avatar preview"
                              draggable={false}
                              className="h-full w-full object-cover pointer-events-none select-none"
                              style={
                                user?.avatarPosition
                                  ? {
                                      objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                                      transform: `scale(${user.avatarPosition.zoom})`,
                                    }
                                  : undefined
                              }
                              onError={(e) => {
                                (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                              }}
                            />
                          )}
                        </div>
                        <img
                          src={deco.src}
                          alt={deco.title}
                          draggable={false}
                          className={`absolute inset-0 h-24 w-24 object-contain pointer-events-none select-none ${deco.decoClass}`}
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-semibold text-white">{deco.title}</h3>
                        <p className="text-xs font-bold text-white mt-0.5">{deco.price}</p>
                      </div>
                      {isEquipped && (
                        <span className="rounded bg-white/[0.1] text-white px-2 py-0.5 text-[10px] font-medium">
                          Equipped
                        </span>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
            </section>
            )}

            {/* Name Colors Section */}
            {activeTab === "name-colors" && (
              <section className="space-y-6">
                <div>
                  <h2 className="text-base font-bold text-white">Name Colors</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Solid colors, custom gradients, and animated styles for your display name and handle.
                  </p>
                </div>

                {(
                  [
                    { key: "solid", heading: "Solid Colors" },
                    { key: "gradient", heading: "Gradients" },
                    { key: "animated", heading: "Animated" },
                  ] as const
                ).map((group) => {
                  const items = NAME_COLORS.filter((c) => c.category === group.key);
                  return (
                    <div key={group.key} className="space-y-3">
                      <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                        {group.heading}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {items.map((color) => {
                          const isEquipped = user?.nameColor === color.id;
                          return (
                            <div
                              key={color.id}
                              onClick={() => {
                                if (!user) {
                                  openAuthModal();
                                  return;
                                }
                                const next = isEquipped ? "" : color.id;
                                updateUser({ nameColor: next });
                                showToast(next ? `Equipped ${color.title}!` : `Unequipped ${color.title}`);
                              }}
                              className={`rounded-xl p-3.5 flex flex-col justify-between gap-3 transition-colors cursor-pointer select-none ${
                                isEquipped ? "bg-[#171717]" : "bg-[#111111] hover:bg-[#151515]"
                              }`}
                            >
                              <div className="flex items-center gap-3 px-3 py-3.5 rounded-lg bg-[#0a0a0a]">
                                <div className="relative h-9 w-9 flex-shrink-0">
                                  <div className="h-9 w-9 rounded-full bg-[#1a1a1a] overflow-hidden flex items-center justify-center">
                                    {user?.avatarUrl &&
                                    (user.avatarUrl.startsWith("data:video/") ||
                                      /\.(mp4|webm|mov)(\?|$)/i.test(user.avatarUrl)) ? (
                                      <video
                                        src={user.avatarUrl}
                                        autoPlay
                                        loop
                                        muted
                                        playsInline
                                        className="h-full w-full object-cover pointer-events-none select-none"
                                        style={
                                          user.avatarPosition
                                            ? {
                                                objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                                                transform: `scale(${user.avatarPosition.zoom})`,
                                              }
                                            : undefined
                                        }
                                      />
                                    ) : (
                                      <img
                                        src={user?.avatarUrl || "/default-avatar.png"}
                                        alt="Avatar preview"
                                        draggable={false}
                                        className="h-full w-full object-cover pointer-events-none select-none"
                                        style={
                                          user?.avatarPosition
                                            ? {
                                                objectPosition: `${user.avatarPosition.x}% ${user.avatarPosition.y}%`,
                                                transform: `scale(${user.avatarPosition.zoom})`,
                                              }
                                            : undefined
                                        }
                                        onError={(e) => {
                                          (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                                        }}
                                      />
                                    )}
                                  </div>
                                  <AvatarDecorationOverlay decorationId={user?.avatarDecoration} />
                                </div>
                                <div className="min-w-0">
                                  <p className={`text-xs font-bold leading-tight truncate ${color.textClass}`}>
                                    {user?.name || "Entropy"}
                                  </p>
                                  <p className={`text-[11px] font-semibold leading-tight truncate mt-0.5 ${color.textClass}`}>
                                    @{user?.handle || "entropy"}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="h-2.5 w-2.5 rounded-full shrink-0"
                                    style={{ background: color.swatchStyle }}
                                  />
                                  <div className="min-w-0">
                                    <h4 className="text-xs font-semibold text-white truncate">{color.title}</h4>
                                    <p className="text-xs font-bold text-white mt-0.5">{color.price}</p>
                                  </div>
                                </div>
                                {isEquipped && (
                                  <span className="rounded bg-white/[0.1] text-white px-2 py-0.5 text-[10px] font-medium shrink-0">
                                    Equipped
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </section>
            )}

            {/* Subscriptions Section (only on Subscriptions tab) */}
            {activeTab === "subscriptions" && (
            <section className="space-y-4">
              <h2 className="text-base font-bold text-white">Subscriptions</h2>

              {/* Monthly / Yearly Toggle */}
              <div className="grid grid-cols-2 rounded-lg bg-[#111111] p-1">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`py-2 rounded-md text-xs font-medium transition-colors cursor-pointer outline-none focus:outline-none ${
                    billingCycle === "monthly"
                      ? "bg-[#1b1b1b] text-white font-semibold"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("yearly")}
                  className={`py-2 rounded-md text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-2 outline-none focus:outline-none ${
                    billingCycle === "yearly"
                      ? "bg-[#1b1b1b] text-white font-semibold"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <span>Yearly</span>
                  <span className="rounded bg-[#10b981] text-white px-1.5 py-0.5 text-[10px] font-semibold">
                    Save 17%
                  </span>
                </button>
              </div>

              {/* Subscription Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Free Card */}
                <div className="rounded-xl bg-[#111111] overflow-hidden flex flex-col">
                  <div
                    onContextMenu={(e) => e.preventDefault()}
                    className="relative h-52 bg-[#181818] flex items-center justify-center overflow-hidden select-none"
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.06),transparent_70%)]" />
                    <img
                      src="/entropy-normal-spin.webp"
                      alt="Free"
                      draggable={false}
                      className="h-52 w-52 scale-[1.22] object-contain relative z-10 pointer-events-none select-none"
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-6">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold text-white">Free</h3>
                        <div className="flex items-baseline gap-1">
                          <span className="text-base font-bold text-white tabular-nums">$0.00</span>
                          <span className="text-xs text-zinc-500">/month</span>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">No subscription required</p>

                      <ul className="space-y-2.5 mt-4">
                        <li className="flex items-center gap-2 text-xs text-zinc-200">
                          <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span>Core Entropy features</span>
                        </li>
                        <li className="flex items-center gap-2 text-xs text-zinc-200">
                          <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                          <span>Standard account limits</span>
                        </li>
                      </ul>
                    </div>

                    <div className="pt-2 text-center">
                      <span className="text-xs font-medium text-zinc-500">Your current plan</span>
                    </div>
                  </div>
                </div>

                {/* Entropy+ Paid Card */}
                <div className="rounded-xl bg-[#111111] overflow-hidden flex flex-col">
                  <div
                    onContextMenu={(e) => e.preventDefault()}
                    className="relative h-52 bg-[#181818] flex items-center justify-center overflow-hidden select-none"
                  >
                    <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(255,255,255,0.12),transparent_70%)]" />
                    <img
                      src="/entropy-vip-spin.webp"
                      alt="Entropy+"
                      draggable={false}
                      className="h-52 w-52 scale-[1.22] object-contain relative z-10 pointer-events-none select-none"
                    />
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-6">
                    <div>
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-bold text-white">Entropy+</h3>
                        <div className="flex items-baseline gap-1">
                          <span className="text-base font-bold text-white tabular-nums">{price}</span>
                          <span className="text-xs text-zinc-500">{period}</span>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-400 mt-1">Unlock supporter & profile perks</p>

                      <ul className="space-y-2.5 mt-4">
                        {SUBSCRIPTION_PERKS.map((perk) => (
                          <li key={perk} className="flex items-start gap-2 text-xs text-zinc-200">
                            <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0 mt-0.5" />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => showToast("Entropy+ subscriptions will be available soon!")}
                      className="btn-white w-full py-2 text-xs font-semibold cursor-pointer"
                    >
                      Coming Soon
                    </button>
                  </div>
                </div>
              </div>
            </section>
            )}
          </div>
        </main>
      </div>

      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-white text-black px-4 py-2.5 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
