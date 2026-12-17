"use client";

import React, { useState } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import {
  ShoppingBag,
  Sparkles,
  Check,
  Crown,
  Frame,
  BadgeCheck,
  Palette,
  CheckCircle2,
} from "lucide-react";

const AVATAR_COSMETIC_SLOTS = [
  {
    id: "frames",
    title: "Avatar Frames",
    description: "Animated borders and rings around your channel avatar.",
    icon: Frame,
    tag: "Coming soon",
  },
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
  const [collapsedSidebar, setCollapsedSidebar] = useState(false);
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const price = billingCycle === "monthly" ? "$4.99" : "$49.99";
  const period = billingCycle === "monthly" ? "/ month" : "/ year";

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
                  Channel membership and upcoming avatar cosmetics.
                </p>
              </div>
            </div>

            {/* Subscriptions Section */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold text-white">Subscription</h2>
              </div>

              {/* Monthly / Yearly Toggle (matching example) */}
              <div className="grid grid-cols-2 rounded-lg bg-[#111111] border border-white/[0.07] p-1">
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
                  <span className="rounded bg-emerald-500/15 text-emerald-400 px-1.5 py-0.5 text-[10px] font-semibold">
                    Save 17%
                  </span>
                </button>
              </div>

              {/* Single Subscription Card */}
              <div className="rounded-xl bg-[#111111] border border-white/[0.08] p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-4 max-w-xl">
                  <div className="flex items-center gap-2.5">
                    <div className="h-9 w-9 rounded-lg bg-white/[0.06] flex items-center justify-center">
                      <Crown className="h-4 w-4 text-white" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-base font-bold text-white">Entropy+</h3>
                        <span className="rounded bg-white/[0.07] text-zinc-300 px-2 py-0.5 text-[10px] font-medium">
                          Membership
                        </span>
                      </div>
                      <p className="text-xs text-zinc-400">
                        Support Entropy and unlock creator & profile perks.
                      </p>
                    </div>
                  </div>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SUBSCRIPTION_PERKS.map((perk) => (
                      <li key={perk} className="flex items-start gap-2 text-xs text-zinc-300">
                        <Check className="h-3.5 w-3.5 text-white shrink-0 mt-0.5" />
                        <span>{perk}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="flex flex-col items-start md:items-end gap-3 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-white/[0.06]">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-2xl font-extrabold text-white tabular-nums">{price}</span>
                    <span className="text-xs text-zinc-400">{period}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => showToast("Entropy+ subscriptions will be available soon!")}
                    className="btn-white px-5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Coming Soon
                  </button>
                </div>
              </div>
            </section>

            {/* Avatar & Profile Cosmetics Section (Coming Soon) */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-base font-bold text-white">Avatar & Profile Items</h2>
                  <p className="text-xs text-zinc-400 mt-0.5">
                    Customizable avatar cosmetics and profile flair — arriving in a future update.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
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
