"use client";

import React, { useState } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAuth } from "@/context/AuthContext";
import {
  ShoppingBag,
  Sparkles,
  Check,
  BadgeCheck,
  Palette,
  CheckCircle2,
} from "lucide-react";

const AVATAR_COSMETIC_SLOTS = [
  {
    id: "badges",
    title: "Profile Badges",
    description: "Collectible badges displayed next to your name and comments.",
    icon: BadgeCheck,
    tag: "Coming soon",
  },
  {
    id: "effects",
    title: "Avatar Effects",
    description: "Subtle hover particles and seasonal overlays for your profile.",
    icon: Sparkles,
    tag: "Coming soon",
  },
  {
    id: "themes",
    title: "Channel Accents",
    description: "Custom accent colors and header styles for your channel page.",
    icon: Palette,
    tag: "Coming soon",
  },
];

const SUBSCRIPTION_PERKS = [
  "Ad-free viewing across all videos and Shorts",
  "Supporter badge on your channel, comments, and forum posts",
  "Animated MP4/WebM avatar and channel banner support",
  "Early access to new creator & community features",
];

export default function ShopPage() {
  const { user } = useAuth();
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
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
          <div className="max-w-5xl mx-auto w-full space-y-10">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white flex items-center gap-2.5">
                  <ShoppingBag className="h-6 w-6 text-zinc-300" />
                  <span>Shop</span>
                </h1>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                  Avatar cosmetics and channel membership.
                </p>
              </div>
            </div>

            {/* Avatar & Profile Cosmetics Section (Coming Soon) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">Avatar & Profile Items</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Customizable avatar cosmetics and profile flair.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {/* First Avatar Decoration: Entropy Decoration */}
                <div
                  onClick={() => showToast("Entropy Decoration equipping is coming soon!")}
                  onContextMenu={(e) => e.preventDefault()}
                  className="rounded-xl bg-[#111111] hover:bg-[#151515] border border-white/[0.07] p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer group select-none"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="relative h-20 w-20 flex-shrink-0">
                      <div className="absolute left-[49.66%] top-[46.75%] -translate-x-1/2 -translate-y-1/2 h-[46px] w-[46px] rounded-full bg-[#1a1a1a] overflow-hidden flex items-center justify-center">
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
                        src="/decorations/entropy-decoration.gif"
                        alt="Entropy Decoration"
                        draggable={false}
                        className="absolute inset-0 h-20 w-20 object-contain pointer-events-none select-none"
                      />
                    </div>
                    <span className="rounded bg-white/[0.08] text-zinc-200 px-2 py-0.5 text-[10px] font-medium">
                      Avatar Deco
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-semibold text-white">Entropy Decoration</h3>
                    <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                      Animated Entropy avatar decoration frame.
                    </p>
                  </div>
                </div>

                {AVATAR_COSMETIC_SLOTS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.id}
                      onClick={() => showToast(`${item.title} are coming soon!`)}
                      className="rounded-xl bg-[#111111] hover:bg-[#151515] border border-white/[0.07] p-4 flex flex-col justify-between gap-4 transition-colors cursor-pointer group"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="h-10 w-10 rounded-lg bg-[#181818] flex items-center justify-center text-zinc-300 group-hover:text-white transition-colors">
                          <Icon className="h-5 w-5" />
                        </div>
                        <span className="rounded bg-white/[0.06] text-zinc-400 px-2 py-0.5 text-[10px] font-medium">
                          {item.tag}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-sm font-semibold text-white">{item.title}</h3>
                        <p className="text-xs text-zinc-400 mt-1 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Subscriptions Section (at bottom, styled like example card) */}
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
                {/* Free Card */}
                <div className="rounded-xl bg-[#111111] border border-white/[0.08] overflow-hidden flex flex-col">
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
                    <span className="absolute bottom-3 right-3 rounded-md bg-[#0a0a0a]/85 border border-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-zinc-300">
                      Free. Forever.
                    </span>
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
                <div className="rounded-xl bg-[#111111] border border-white/[0.08] overflow-hidden flex flex-col">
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
                    <span className="absolute bottom-3 right-3 rounded-md bg-[#0a0a0a]/85 border border-white/[0.08] px-2.5 py-1 text-[11px] font-medium text-zinc-200">
                      Supporter
                    </span>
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
