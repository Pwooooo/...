"use client";

import React, { useState, useEffect, useRef } from "react";
import Navbar from "@/components/navigation/Navbar";
import Sidebar from "@/components/navigation/Sidebar";
import { useAuth } from "@/context/AuthContext";
import {
  Settings,
  User,
  Sliders,
  Shield,
  Bell,
  Camera,
  Trash2,
  CheckCircle2,
  Save,
  Sparkles,
  ExternalLink,
  History,
  Eye,
  ChevronDown,
  Check,
} from "lucide-react";
import Link from "next/link";
import { validateDisplayName, validateHandle } from "@/lib/user-validation";
import { useChristmasMode } from "@/lib/christmas-mode";

const QUALITY_OPTIONS = [
  { value: "Auto", label: "Auto (Adaptive)" },
  { value: "1080p", label: "1080p (Full HD)" },
  { value: "720p", label: "720p (HD)" },
  { value: "480p", label: "480p (Standard)" },
];

function QualitySelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (val: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  const activeOption = QUALITY_OPTIONS.find((opt) => opt.value === value) || QUALITY_OPTIONS[0];

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex items-center justify-between gap-2.5 min-w-[164px] rounded-xl bg-[#212121] hover:bg-[#2a2a2a] border border-white/[0.08] px-3 py-1.5 text-xs font-semibold text-[#f1f1f1] transition-colors cursor-pointer"
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        <span>{activeOption.label}</span>
        <ChevronDown
          className={`h-3.5 w-3.5 text-[#aaaaaa] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          className="absolute right-0 top-full mt-1.5 w-48 rounded-2xl bg-[#212121] border border-white/[0.08] p-1.5 shadow-2xl z-30 space-y-0.5"
        >
          {QUALITY_OPTIONS.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs font-medium transition-colors text-left cursor-pointer ${
                  isSelected
                    ? "bg-[#2e2e2e] text-[#f1f1f1] font-semibold"
                    : "text-[#aaaaaa] hover:bg-[#2a2a2a] hover:text-[#f1f1f1]"
                }`}
              >
                <span>{opt.label}</span>
                {isSelected && <Check className="h-3.5 w-3.5 text-[#f1f1f1]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function BoxToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`h-6 w-6 rounded-lg flex items-center justify-center transition-all cursor-pointer border-2 ${
        checked
          ? "border-white bg-black shadow-sm ring-1 ring-white/10"
          : "border-white/20 bg-[#181818] hover:border-white/40"
      }`}
    >
      <span
        className={`h-3 w-3 rounded-xs bg-white transition-all duration-150 ${
          checked ? "scale-100 opacity-100" : "scale-50 opacity-0"
        }`}
      />
    </button>
  );
}

interface EntropySettings {
  defaultQuality: string;
  autoplay: boolean;
  chapterMarkers: boolean;
  ambientGlow: boolean;
  privateSubscriptions: boolean;
  privatePlaylists: boolean;
  notifyUploads: boolean;
  notifyComments: boolean;
}

const DEFAULT_SETTINGS: EntropySettings = {
  defaultQuality: "Auto",
  autoplay: true,
  chapterMarkers: true,
  ambientGlow: true,
  privateSubscriptions: false,
  privatePlaylists: false,
  notifyUploads: true,
  notifyComments: true,
};

const SETTINGS_SECTIONS = [
  { id: "profile", label: "Profile & Identity", icon: User },
  { id: "playback", label: "Playback & Player", icon: Sliders },
  { id: "privacy", label: "Privacy & Data", icon: Shield },
  { id: "notifications", label: "Notifications", icon: Bell },
];

export default function SettingsPage() {
  const { user, openAuthModal, updateUser } = useAuth();
  const [activeSection, setActiveSection] = useState("profile");
  const [christmasMode, setChristmasMode] = useChristmasMode();

  // Profile form state
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // App settings state
  const [settings, setSettings] = useState<EntropySettings>(DEFAULT_SETTINGS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setHandle(user.handle || "");
      setBio(user.bio || "");
      setCountry(user.country || "");
      setAvatarUrl(user.avatarUrl || "");
    }
  }, [user]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("entropy_settings");
      if (stored) {
        setSettings({ ...DEFAULT_SETTINGS, ...JSON.parse(stored) });
      }
    } catch {
      // ignore
    }

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab") || params.get("section");
      if (tab && ["profile", "playback", "privacy", "notifications"].includes(tab)) {
        setActiveSection(tab);
      }
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const handleImageFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const MAX_SIZE = 512;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height = Math.round((height * MAX_SIZE) / width);
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width = Math.round((width * MAX_SIZE) / height);
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const compressed = canvas.toDataURL("image/jpeg", 0.9);
          setAvatarUrl(compressed);
        } else {
          setAvatarUrl(event.target?.result as string);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();

    const nameVal = validateDisplayName(name);
    if (!nameVal.valid) {
      showToast(nameVal.error || "Invalid display name (3–20 characters)");
      return;
    }

    const handleVal = validateHandle(handle, user?.id);
    if (!handleVal.valid) {
      showToast(handleVal.error || "Invalid handle");
      return;
    }

    updateUser({
      name: name.trim(),
      handle: handleVal.cleanHandle,
      bio: bio.trim(),
      country: country.trim(),
      avatarUrl: avatarUrl.trim(),
    });

    showToast("Profile identity saved");
  };

  const updateSetting = <K extends keyof EntropySettings>(key: K, value: EntropySettings[K]) => {
    setSettings((prev) => {
      const updated = { ...prev, [key]: value };
      try {
        localStorage.setItem("entropy_settings", JSON.stringify(updated));
      } catch {
        // ignore
      }
      return updated;
    });
    showToast("Preference updated");
  };

  const handleClearHistory = () => {
    try {
      localStorage.removeItem("entropy_history");
      showToast("Watch history cleared");
    } catch {
      // ignore
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="rounded-3xl bg-[#141414] border border-white/[0.08] p-10 max-w-md w-full text-center flex flex-col items-center shadow-2xl">
              <div className="h-16 w-16 rounded-full bg-white/[0.05] flex items-center justify-center text-white mb-4">
                <Settings className="h-8 w-8 text-zinc-300" />
              </div>
              <h2 className="text-xl font-bold text-white mb-2">Sign in for Account Settings</h2>
              <p className="text-xs text-zinc-400 mb-6">
                Sign in to customize your Entropy channel, video player preferences, and privacy controls.
              </p>
              <button
                type="button"
                onClick={openAuthModal}
                className="rounded-full bg-white hover:bg-zinc-200 text-black px-6 py-2.5 text-xs font-bold transition-all cursor-pointer shadow-lg"
              >
                Sign In
              </button>
            </div>
          </main>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100 flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 overflow-x-hidden p-4 md:p-8 max-w-5xl mx-auto w-full">
          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-2">
              <img src="/entropy-icon.png" alt="Entropy" className="h-9 w-9 object-contain flex-shrink-0" />
              <div>
                <h1 className="text-2xl font-bold text-white tracking-tight">Account Settings</h1>
                <p className="text-xs text-zinc-400">
                  Manage your Entropy identity, player preferences, and security options.
                </p>
              </div>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1.5 mt-6 overflow-x-auto scrollbar-none pb-1">
              {SETTINGS_SECTIONS.map((section) => {
                const Icon = section.icon;
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setActiveSection(section.id)}
                    className={`flex items-center gap-2 px-3.5 py-[7px] rounded-md text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      isActive
                        ? "bg-white/[0.1] text-white shadow-sm"
                        : "text-zinc-400 hover:text-white hover:bg-white/[0.05]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{section.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 1: Profile & Identity */}
          {activeSection === "profile" && (
            <div className="space-y-6">
              <form onSubmit={handleSaveProfile} className="rounded-2xl bg-[#141414] border border-white/[0.08] p-6 space-y-6 shadow-xl">
                <div className="flex flex-wrap items-start justify-between gap-3 pb-1">
                  <div>
                    <h3 className="text-base font-bold text-white">Channel Identity</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Your public appearance on Entropy video streams and comments.
                    </p>
                  </div>
                  <Link
                    href="/profile"
                    className="text-xs text-white/90 hover:text-white font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <span>View public channel</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>

                {/* Main 2-column layout: Avatar on left, Identity fields on right */}
                <div className="grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
                  {/* Left: Compact Avatar Card */}
                  <div className="flex flex-col items-center text-center p-4 rounded-2xl bg-[#0a0a0a] border border-white/[0.08] space-y-3">
                    <div className="relative h-24 w-24 rounded-full overflow-hidden bg-[#181818] flex items-center justify-center text-white font-bold text-2xl shadow-inner">
                      <img
                        src={avatarUrl || "/default-avatar.png"}
                        alt="Avatar"
                        className="h-full w-full object-cover"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).src = "/default-avatar.png";
                        }}
                      />
                    </div>

                    <input
                      type="file"
                      ref={fileInputRef}
                      onChange={handleImageFileSelect}
                      accept="image/*"
                      className="hidden"
                    />

                    <div className="flex flex-col w-full gap-2">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="flex items-center justify-center gap-1.5 rounded-lg bg-white hover:bg-zinc-200 text-black px-3 py-2 text-xs font-bold transition-all cursor-pointer shadow-sm w-full"
                      >
                        <Camera className="h-3.5 w-3.5" />
                        <span>Import Image</span>
                      </button>

                      {avatarUrl && (
                        <button
                          type="button"
                          onClick={() => setAvatarUrl("")}
                          className="flex items-center justify-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] text-zinc-300 hover:text-red-400 border border-white/[0.08] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer w-full"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Remove</span>
                        </button>
                      )}
                    </div>

                    <p className="text-[10px] text-zinc-500 leading-relaxed">
                      PNG, JPG, WebP. Scaled automatically.
                    </p>
                  </div>

                  {/* Right: Identity Fields */}
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-semibold text-zinc-300">
                            Display Name
                          </label>
                          <span className="text-[11px] font-mono text-zinc-500">
                            {name.length}/20
                          </span>
                        </div>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={20}
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full rounded-xl bg-[#0a0a0a] border border-white/[0.08] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors"
                        />
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1.5">
                          <label className="block text-xs font-semibold text-zinc-300">
                            Channel Handle
                          </label>
                          <span className="text-[11px] font-mono text-zinc-500">
                            {handle.replace(/^@/, "").length}/30
                          </span>
                        </div>
                        <div className="flex items-center rounded-xl bg-[#0a0a0a] border border-white/[0.08] px-3.5 py-2.5 focus-within:border-white/20 transition-colors">
                          <span className="text-zinc-500 text-xs font-mono select-none">@</span>
                          <input
                            type="text"
                            required
                            minLength={3}
                            maxLength={30}
                            value={handle.replace(/^@/, "")}
                            onChange={(e) => setHandle(e.target.value)}
                            className="w-full bg-transparent text-xs text-white placeholder-zinc-500 outline-none ml-1 font-mono"
                          />
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-1">
                          3–30 chars (letters, numbers, _ - . ·).
                        </p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        Country / Location
                      </label>
                      <input
                        type="text"
                        value={country}
                        onChange={(e) => setCountry(e.target.value)}
                        placeholder="e.g. United States, United Kingdom, Greece..."
                        className="w-full rounded-xl bg-[#0a0a0a] border border-white/[0.08] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        About / Bio
                      </label>
                      <textarea
                        rows={3}
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        placeholder="Tell your audience about yourself or your channel..."
                        className="w-full rounded-xl bg-[#0a0a0a] border border-white/[0.08] px-3.5 py-2.5 text-xs text-white placeholder-zinc-500 outline-none focus:border-white/20 transition-colors resize-none leading-relaxed"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-end pt-2">
                  <button
                    type="submit"
                    className="flex items-center gap-2 rounded-lg bg-white hover:bg-zinc-200 text-black px-5 py-2.5 text-xs font-bold transition-all cursor-pointer shadow-md"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save Profile</span>
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Section 2: Playback & Player */}
          {activeSection === "playback" && (
            <div className="rounded-2xl bg-[#141414] border border-white/[0.08] p-6 space-y-6 shadow-xl">
              <div>
                <h3 className="text-base font-bold text-white">Player & Playback Preferences</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Tune video streaming performance, automatic actions, and visual fidelity.
                </p>
              </div>

              {/* Default Quality */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Default Video Quality</p>
                  <p className="text-xs text-zinc-400">Choose preferred resolution for new video playbacks</p>
                </div>
                <QualitySelect
                  value={settings.defaultQuality}
                  onChange={(val) => updateSetting("defaultQuality", val)}
                />
              </div>

              {/* Autoplay Next */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Autoplay Next Video</p>
                  <p className="text-xs text-zinc-400">Automatically play next recommended video when one ends</p>
                </div>
                <BoxToggle
                  checked={settings.autoplay}
                  onChange={() => updateSetting("autoplay", !settings.autoplay)}
                  label="Autoplay Next Video"
                />
              </div>

              {/* Chapter Jump Markers */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">In-Player Chapter Markers</p>
                  <p className="text-xs text-zinc-400">Display chapter segments and timestamps on the progress bar</p>
                </div>
                <BoxToggle
                  checked={settings.chapterMarkers}
                  onChange={() => updateSetting("chapterMarkers", !settings.chapterMarkers)}
                  label="In-Player Chapter Markers"
                />
              </div>

              {/* Ambient Glow */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Ambient Glow Lighting</p>
                  <p className="text-xs text-zinc-400">Cast subtle light reflections from video player into the page</p>
                </div>
                <BoxToggle
                  checked={settings.ambientGlow}
                  onChange={() => updateSetting("ambientGlow", !settings.ambientGlow)}
                  label="Ambient Glow Lighting"
                />
              </div>

              {/* Christmas Mode */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Christmas Mode</p>
                  <p className="text-xs text-zinc-400">Show winter snowfall in the sidebar and Christmas Entropy logo</p>
                </div>
                <BoxToggle
                  checked={christmasMode}
                  onChange={() => setChristmasMode(!christmasMode)}
                  label="Christmas Mode"
                />
              </div>
            </div>
          )}

          {/* Section 3: Privacy & Data */}
          {activeSection === "privacy" && (
            <div className="rounded-2xl bg-[#141414] border border-white/[0.08] p-6 space-y-6 shadow-xl">
              <div>
                <h3 className="text-base font-bold text-white">Privacy & Channel Visibility</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Control what viewers and other creators see on your profile.
                </p>
              </div>

              {/* Private Subscriptions */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Keep Subscriptions Private</p>
                  <p className="text-xs text-zinc-400">Do not display subscribed channels on your public profile</p>
                </div>
                <BoxToggle
                  checked={settings.privateSubscriptions}
                  onChange={() => updateSetting("privateSubscriptions", !settings.privateSubscriptions)}
                  label="Keep Subscriptions Private"
                />
              </div>

              {/* Private Playlists */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Keep Saved Playlists Private</p>
                  <p className="text-xs text-zinc-400">Hide your created playlists tab from public visitors</p>
                </div>
                <BoxToggle
                  checked={settings.privatePlaylists}
                  onChange={() => updateSetting("privatePlaylists", !settings.privatePlaylists)}
                  label="Keep Saved Playlists Private"
                />
              </div>

              {/* Clear History Actions */}
              <div className="pt-2">
                <p className="text-sm font-semibold text-white mb-2">History & Storage</p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="flex items-center gap-2 rounded-xl bg-[#181818] hover:bg-[#222222] border border-white/[0.08] px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white transition-colors cursor-pointer"
                  >
                    <History className="h-3.5 w-3.5" />
                    <span>Clear Watch History</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Section 4: Notifications */}
          {activeSection === "notifications" && (
            <div className="rounded-2xl bg-[#141414] border border-white/[0.08] p-6 space-y-6 shadow-xl">
              <div>
                <h3 className="text-base font-bold text-white">Notifications & Alerts</h3>
                <p className="text-xs text-zinc-400 mt-0.5">
                  Choose how and when Entropy alerts you to activity.
                </p>
              </div>

              {/* Uploads Notifications */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">New Upload Notifications</p>
                  <p className="text-xs text-zinc-400">Get notified when channels you subscribe to post new videos</p>
                </div>
                <BoxToggle
                  checked={settings.notifyUploads}
                  onChange={() => updateSetting("notifyUploads", !settings.notifyUploads)}
                  label="New Upload Notifications"
                />
              </div>

              {/* Comments & Replies */}
              <div className="flex items-center justify-between py-3">
                <div>
                  <p className="text-sm font-semibold text-white">Comments & Replies</p>
                  <p className="text-xs text-zinc-400">Notify me about activity on my comments and videos</p>
                </div>
                <BoxToggle
                  checked={settings.notifyComments}
                  onChange={() => updateSetting("notifyComments", !settings.notifyComments)}
                  label="Comments & Replies"
                />
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Floating Save Toast */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-white text-black px-4 py-2.5 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
