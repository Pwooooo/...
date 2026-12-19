"use client";

import React, { useState } from "react";
import Link from "next/link";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAuth } from "@/context/AuthContext";
import { AVATAR_DECORATIONS } from "@/lib/decorations";
import { NAME_COLORS, getNameColorById } from "@/lib/name-colors";
import AvatarDecorationOverlay from "@/components/common/AvatarDecorationOverlay";
import {
  Check,
  CheckCircle2,
  ChevronDown,
} from "lucide-react";

const SUBSCRIPTION_PERKS = [
  "Ad-free viewing across all videos and Shorts",
  "Supporter badge on your channel, comments, and forum posts",
  "Animated MP4/WebM avatar and channel banner support",
  "Early access to new creator & community features",
];

export default function ShopPage() {
  const { user, updateUser, openAuthModal } = useAuth();
  const isTester = Boolean(
    user && (user.handle?.toLowerCase() === "0" || user.name === "0")
  );
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
  const [activeTab, setActiveTab] = useState<"featured" | "decorations" | "subscriptions" | "name-colors">("featured");
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [hoveredNameColor, setHoveredNameColor] = useState<string | null>(null);
  const [openColorGroups, setOpenColorGroups] = useState<Record<string, boolean>>({
    solid: true,
    gradient: false,
    animated: false,
  });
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
          {!isTester ? (
            <div className="max-w-md mx-auto mt-20 rounded-xl bg-[#111111] p-8 text-center space-y-3">
              <span className="inline-block rounded bg-white/[0.08] text-zinc-200 px-2.5 py-0.5 text-[11px] font-semibold">
                Tester Only
              </span>
              <h1 className="text-lg font-bold text-white">Shop Access Restricted</h1>
              <p className="text-xs text-zinc-400 leading-relaxed">
                The Entropy Shop is currently only available to testers.
              </p>
              <div className="pt-2">
                <Link
                  href="/"
                  className="btn-white inline-block px-5 py-2 text-xs font-semibold"
                >
                  Back to Home
                </Link>
              </div>
            </div>
          ) : (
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
            {activeTab === "name-colors" && (() => {
              const previewColor = getNameColorById(hoveredNameColor ?? user?.nameColor);
              return (
              <section className="space-y-6">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <h2 className="text-base font-bold text-white">Name Colors</h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Solid colors, custom gradients, and animated styles for your display name and handle.
                    </p>
                  </div>
                  {user?.nameColor && (
                    <button
                      type="button"
                      onClick={() => {
                        updateUser({ nameColor: "" });
                        showToast("Reset name color to default");
                      }}
                      className="px-3 py-1.5 rounded-lg bg-[#151515] hover:bg-[#1c1c1c] text-xs font-medium text-zinc-300 hover:text-white transition-colors cursor-pointer shrink-0"
                    >
                      Reset
                    </button>
                  )}
                </div>

                {/* Single Live Profile Preview Banner */}
                <div className="rounded-xl bg-[#111111] p-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="relative h-12 w-12 flex-shrink-0">
                      <div className="h-12 w-12 rounded-full bg-[#1a1a1a] overflow-hidden flex items-center justify-center">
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
                      <p className={`text-sm font-bold leading-tight truncate ${previewColor?.textClass || "text-white"}`}>
                        {user?.name || "Entropy"}
                      </p>
                      <p className={`text-xs font-semibold leading-tight truncate mt-0.5 ${previewColor?.textClass || "text-zinc-400"}`}>
                        @{user?.handle || "entropy"}
                      </p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p className="text-[11px] text-zinc-500">
                      {hoveredNameColor ? "Previewing" : user?.nameColor ? "Equipped" : "Default"}
                    </p>
                    <p className="text-xs font-semibold text-white">
                      {previewColor?.title || "White"}
                    </p>
                  </div>
                </div>

                <div className="space-y-3">
                  {(
                    [
                      { key: "solid", heading: "Solid Colors", cols: "grid-cols-2 sm:grid-cols-4" },
                      { key: "gradient", heading: "Gradients", cols: "grid-cols-2 sm:grid-cols-5" },
                      { key: "animated", heading: "Animated", cols: "grid-cols-1 sm:grid-cols-2" },
                    ] as const
                  ).map((group) => {
                    const items = NAME_COLORS.filter((c) => c.category === group.key);
                    const isOpen = Boolean(openColorGroups[group.key]);
                    const hasEquippedInGroup = items.some((c) => c.id === user?.nameColor);
                    return (
                      <div key={group.key} className="rounded-xl bg-[#111111] overflow-hidden">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenColorGroups((prev) => ({ ...prev, [group.key]: !prev[group.key] }))
                          }
                          className="w-full px-4 py-3 flex items-center justify-between gap-3 hover:bg-[#151515] transition-colors cursor-pointer text-left outline-none focus:outline-none"
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-xs font-semibold text-white">
                              {group.heading}
                            </span>
                            <span className="text-[11px] text-zinc-500">
                              {items.length}
                            </span>
                            {hasEquippedInGroup && (
                              <span className="rounded bg-white/[0.1] text-white px-1.5 py-0.5 text-[10px] font-medium">
                                Equipped
                              </span>
                            )}
                          </div>
                          <ChevronDown
                            className={`h-4 w-4 text-zinc-400 transition-transform duration-150 ${
                              isOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        {isOpen && (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 p-4 pt-2">
                            {items.map((color) => {
                              const isEquipped = user?.nameColor === color.id;
                              const isAnimated = color.category === "animated";
                              return (
                                <button
                                  key={color.id}
                                  type="button"
                                  onMouseEnter={() => setHoveredNameColor(color.id)}
                                  onMouseLeave={() => setHoveredNameColor(null)}
                                  onClick={() => {
                                    if (!user) {
                                      openAuthModal();
                                      return;
                                    }
                                    const next = isEquipped ? "" : color.id;
                                    updateUser({ nameColor: next });
                                    showToast(next ? `Equipped ${color.title}!` : `Unequipped ${color.title}`);
                                  }}
                                  className="group flex flex-col items-center gap-2 cursor-pointer select-none outline-none focus:outline-none text-left"
                                >
                                  <div
                                    className={`relative w-full rounded-xl bg-[#0a0a0a] p-3 transition-all duration-150 overflow-hidden ${
                                      isEquipped
                                        ? "ring-2 ring-white"
                                        : "ring-1 ring-white/[0.07] group-hover:ring-white/20"
                                    }`}
                                  >
                                    {/* Top-right selection radio dot */}
                                    <span
                                      className={`absolute top-2.5 right-2.5 h-3.5 w-3.5 rounded-full flex items-center justify-center transition-colors ${
                                        isEquipped
                                          ? "bg-white"
                                          : "bg-[#141414] border border-white/10"
                                      }`}
                                    >
                                      {isEquipped && <span className="h-1.5 w-1.5 rounded-full bg-black" />}
                                    </span>

                                    {/* Mini Profile Wireframe */}
                                    <div className="flex items-center gap-2 mb-2.5 pr-4">
                                      <div className="h-6 w-6 rounded-full bg-[#1a1a1a] shrink-0" />
                                      <div className="flex-1 space-y-1 min-w-0">
                                        <div
                                          className={`h-2 w-14 rounded-full ${isAnimated ? "animate-name-gradient" : ""}`}
                                          style={{
                                            background: color.swatchStyle,
                                            backgroundSize: isAnimated ? "200% 200%" : undefined,
                                          }}
                                        />
                                        <div
                                          className={`h-1.5 w-9 rounded-full opacity-75 ${isAnimated ? "animate-name-gradient" : ""}`}
                                          style={{
                                            background: color.swatchStyle,
                                            backgroundSize: isAnimated ? "200% 200%" : undefined,
                                          }}
                                        />
                                      </div>
                                    </div>

                                    {/* Mini Skeleton Content */}
                                    <div className="grid grid-cols-2 gap-1.5">
                                      <div className="h-7 rounded bg-[#141414]" />
                                      <div className="h-7 rounded bg-[#141414]" />
                                    </div>
                                  </div>

                                  <span className="text-xs font-semibold text-zinc-200 group-hover:text-white transition-colors">
                                    {color.title}
                                  </span>
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
              );
            })()}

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
          )}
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
