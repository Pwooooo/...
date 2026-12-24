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
  Pencil,
  Copy,
  Check,
  ShieldCheck,
  ShieldOff,
  LogOut,
  Eye,
  EyeOff,
} from "lucide-react";
import Link from "next/link";
import StudioDropdown from "@/components/ui/StudioDropdown";
import { validateDisplayName, validateHandle } from "@/lib/user-validation";
import { useChristmasMode } from "@/lib/christmas-mode";
import { EntropyTheme, getSavedTheme, applyTheme } from "@/lib/theme";

const QUALITY_OPTIONS = [
  { value: "Auto", label: "Auto (Adaptive)" },
  { value: "1080p", label: "1080p (Full HD)" },
  { value: "720p", label: "720p (HD)" },
  { value: "480p", label: "480p (Standard)" },
];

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
  { id: "profile", label: "Account" },
  { id: "security", label: "Security" },
  { id: "appearance", label: "Appearance" },
  { id: "playback", label: "Playback" },
  { id: "privacy", label: "Privacy" },
  { id: "notifications", label: "Notifications" },
];

const THEME_OPTIONS: {
  id: EntropyTheme;
  label: string;
  sidebarBg: string;
  mainBg: string;
  cardBg: string;
  barBg: string;
  border: string;
}[] = [
  {
    id: "system",
    label: "System",
    sidebarBg: "#121212",
    mainBg: "#0b0b0b",
    cardBg: "#171717",
    barBg: "#242424",
    border: "rgba(255,255,255,0.08)",
  },
  {
    id: "light",
    label: "Light",
    sidebarBg: "#ffffff",
    mainBg: "#f3f4f6",
    cardBg: "#ffffff",
    barBg: "#dcdfe4",
    border: "rgba(0,0,0,0.08)",
  },
  {
    id: "dark",
    label: "Dark",
    sidebarBg: "#111111",
    mainBg: "#0a0a0a",
    cardBg: "#161616",
    barBg: "#242424",
    border: "rgba(255,255,255,0.08)",
  },
  {
    id: "darker",
    label: "Darker",
    sidebarBg: "#050505",
    mainBg: "#000000",
    cardBg: "#0d0d0d",
    barBg: "#1c1c1c",
    border: "rgba(255,255,255,0.07)",
  },
  {
    id: "christmas2026",
    label: "Christmas 2026",
    sidebarBg: "#091119",
    mainBg: "#070d14",
    cardBg: "#112030",
    barBg: "#1d354c",
    border: "rgba(255,255,255,0.09)",
  },
];

function maskEmail(email: string): string {
  const clean = (email || "").trim();
  const atIdx = clean.indexOf("@");
  if (atIdx <= 0) return clean;
  const local = clean.slice(0, atIdx);
  const domain = clean.slice(atIdx);
  if (local.length <= 1) return `${local}****${domain}`;
  return `${local[0]}${"*".repeat(Math.min(Math.max(local.length - 1, 3), 6))}${domain}`;
}

export default function SettingsPage() {
  const { user, openAuthModal, updateUser, logout } = useAuth();
  const [activeSection, setActiveSection] = useState("profile");
  const [christmasMode, setChristmasMode] = useChristmasMode();
  const [selectedTheme, setSelectedTheme] = useState<EntropyTheme>("dark");

  // Profile form state
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [bio, setBio] = useState("");
  const [country, setCountry] = useState("");
  const [birthday, setBirthday] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // App settings state
  const [settings, setSettings] = useState<EntropySettings>(DEFAULT_SETTINGS);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Two-Factor Authentication (2FA) state
  const [twoFactorBusy, setTwoFactorBusy] = useState(false);
  const [twoFactorError, setTwoFactorError] = useState<string | null>(null);
  const [twoFactorSetup, setTwoFactorSetup] = useState<{
    secret: string;
    otpauthUri: string;
    qrUrl: string;
  } | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState("");
  const [twoFactorDisableMode, setTwoFactorDisableMode] = useState(false);
  const [secretCopied, setSecretCopied] = useState(false);

  // Email visibility & edit state (Security tab)
  const [showFullEmail, setShowFullEmail] = useState(false);
  const [editingEmail, setEditingEmail] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [sessionInfo, setSessionInfo] = useState<{ ua: string; signedInAt: string }>({
    ua: "",
    signedInAt: "",
  });

  useEffect(() => {
    if (user) {
      setName(user.name || "");
      setHandle(user.handle || "");
      setBio(user.bio || "");
      setCountry(user.country || "");
      setBirthday(user.birthday || "");
      setAvatarUrl(user.avatarUrl || "");
      setEmailDraft(user.email || "");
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
      setSelectedTheme(getSavedTheme());
      const onThemeChanged = () => setSelectedTheme(getSavedTheme());
      window.addEventListener("entropy_theme_changed", onThemeChanged);
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab") || params.get("section");
      if (tab && ["profile", "security", "appearance", "playback", "privacy", "notifications"].includes(tab)) {
        setActiveSection(tab);
      }

      const nowLabel = new Date().toLocaleString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
        hour: "numeric",
        minute: "2-digit",
      });
      setSessionInfo({
        ua: navigator.userAgent || "Web Browser",
        signedInAt: nowLabel,
      });

      return () => {
        window.removeEventListener("entropy_theme_changed", onThemeChanged);
      };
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

    if (birthday) {
      const birthDate = new Date(birthday + "T00:00:00");
      if (isNaN(birthDate.getTime())) {
        showToast("Please enter a valid birthday");
        return;
      }
      const today = new Date();
      let age = today.getFullYear() - birthDate.getFullYear();
      const monthDiff = today.getMonth() - birthDate.getMonth();
      if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
        age--;
      }
      if (age < 13) {
        showToast("You must be at least 13 years old");
        return;
      }
    }

    updateUser({
      name: name.trim(),
      handle: handleVal.cleanHandle,
      bio: bio.trim(),
      country: country.trim(),
      birthday: birthday || undefined,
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
      localStorage.removeItem("entropy_watch_history");
      localStorage.removeItem("entropy_history");
      showToast("Watch history cleared");
    } catch {
      // ignore
    }
  };

  const handleStart2FASetup = async () => {
    if (!user?.handle) return;
    setTwoFactorBusy(true);
    setTwoFactorError(null);
    setTwoFactorCode("");
    try {
      const res = await fetch("/api/auth/2fa/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ handle: user.handle }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setTwoFactorError(data?.error || "Could not start 2FA setup.");
        return;
      }
      setTwoFactorSetup({
        secret: data.secret,
        otpauthUri: data.otpauthUri,
        qrUrl: data.qrUrl,
      });
    } catch {
      setTwoFactorError("Network error while starting 2FA setup.");
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleCopySecret = async () => {
    if (!twoFactorSetup?.secret) return;
    try {
      await navigator.clipboard.writeText(twoFactorSetup.secret);
      setSecretCopied(true);
      showToast("Secret key copied");
      setTimeout(() => setSecretCopied(false), 2000);
    } catch {
      showToast("Could not copy secret key");
    }
  };

  const handleVerifyEnable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.handle || !twoFactorSetup?.secret) return;
    const cleanCode = twoFactorCode.replace(/\D/g, "").slice(0, 6);
    if (cleanCode.length !== 6) {
      setTwoFactorError("Enter the 6-digit code from your authenticator app.");
      return;
    }
    setTwoFactorBusy(true);
    setTwoFactorError(null);
    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: user.handle,
          code: cleanCode,
          mode: "enable",
          secret: twoFactorSetup.secret,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setTwoFactorError(data?.error || "Invalid verification code.");
        return;
      }
      updateUser({ twoFactorEnabled: true });
      setTwoFactorSetup(null);
      setTwoFactorCode("");
      showToast("Two-factor authentication enabled");
    } catch {
      setTwoFactorError("Network error while verifying 2FA code.");
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleVerifyDisable2FA = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user?.handle) return;
    const cleanCode = twoFactorCode.replace(/\D/g, "").slice(0, 6);
    if (cleanCode.length !== 6) {
      setTwoFactorError("Enter your current 6-digit authenticator code.");
      return;
    }
    setTwoFactorBusy(true);
    setTwoFactorError(null);
    try {
      const res = await fetch("/api/auth/2fa/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: user.handle,
          code: cleanCode,
          mode: "disable",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setTwoFactorError(data?.error || "Invalid authenticator code.");
        return;
      }
      updateUser({ twoFactorEnabled: false });
      setTwoFactorDisableMode(false);
      setTwoFactorCode("");
      showToast("Two-factor authentication disabled");
    } catch {
      setTwoFactorError("Network error while disabling 2FA.");
    } finally {
      setTwoFactorBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col">
        <Navbar />
        <div className="flex flex-1">
          <Sidebar />
          <main className="flex-1 flex items-center justify-center p-6">
            <div className="rounded-xl bg-[#111111] border border-white/[0.08] p-10 max-w-md w-full text-center flex flex-col items-center shadow-2xl">
              <div className="h-14 w-14 rounded-xl bg-white/[0.05] flex items-center justify-center text-white mb-4">
                <Settings className="h-7 w-7 text-zinc-300" />
              </div>
              <h2 className="text-lg font-bold text-white mb-2">Sign in for Account Settings</h2>
              <p className="text-xs text-zinc-400 mb-6">
                Sign in to customize your Entropy channel, video player preferences, and privacy controls.
              </p>
              <button
                type="button"
                onClick={openAuthModal}
                className="btn-white px-6 py-2 text-xs font-semibold cursor-pointer"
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
    <div className="min-h-screen bg-[#0a0a0a] text-zinc-100 flex flex-col">
      <Navbar />

      <div className="flex flex-1">
        <Sidebar />

        <main className="flex-1 min-w-0 px-4 md:px-10 py-6">
          <div className="max-w-4xl w-full">
            {/* Top Navigation Tabs */}
            <div className="flex items-center gap-1.5 mb-7 overflow-x-auto scrollbar-none">
              {SETTINGS_SECTIONS.map((section) => {
                const isActive = activeSection === section.id;
                return (
                  <button
                    key={section.id}
                    type="button"
                    onClick={() => setActiveSection(section.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap outline-none focus:outline-none ${
                      isActive
                        ? "bg-[#1b1b1b] text-white"
                        : "text-zinc-400 hover:text-white hover:bg-white/[0.04]"
                    }`}
                  >
                    {section.label}
                  </button>
                );
              })}
            </div>

            {/* Section 1: Account / Profile */}
            {activeSection === "profile" && (
              <div className="max-w-xl space-y-8">
              <form onSubmit={handleSaveProfile} className="space-y-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-bold text-white">Account details</h2>
                  <Link
                    href="/profile"
                    className="text-xs text-zinc-400 hover:text-white font-medium flex items-center gap-1.5 transition-colors"
                  >
                    <span>View channel</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>

                {/* Avatar Row */}
                <div className="flex items-center gap-4">
                  <div className="h-14 w-14 rounded-full overflow-hidden bg-[#181818] flex items-center justify-center flex-shrink-0">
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
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 rounded-lg bg-[#181818] hover:bg-[#222222] text-zinc-200 hover:text-white px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                    >
                      <Camera className="h-3.5 w-3.5" />
                      <span>Change avatar</span>
                    </button>
                    {avatarUrl && (
                      <button
                        type="button"
                        onClick={() => setAvatarUrl("")}
                        className="rounded-lg bg-[#181818] hover:bg-[#222222] text-zinc-400 hover:text-white px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                {/* Display Name */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-zinc-200">
                      Display name
                    </label>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {name.length}/20
                    </span>
                  </div>
                  <div className="flex items-center rounded-lg bg-[#111111] border border-white/[0.08] px-3.5 py-2.5 focus-within:border-white/25 transition-colors">
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={20}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none"
                    />
                    <Pencil className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0 ml-2" />
                  </div>
                </div>

                {/* Username / Handle */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-zinc-200">
                      Username
                    </label>
                    <span className="text-[11px] font-mono text-zinc-500">
                      {handle.replace(/^@/, "").length}/30
                    </span>
                  </div>
                  <div className="flex items-center rounded-lg bg-[#111111] border border-white/[0.08] px-3.5 py-2.5 focus-within:border-white/25 transition-colors">
                    <span className="text-zinc-500 text-xs sm:text-sm font-mono select-none">@</span>
                    <input
                      type="text"
                      required
                      minLength={3}
                      maxLength={30}
                      value={handle.replace(/^@/, "")}
                      onChange={(e) => setHandle(e.target.value)}
                      className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none ml-0.5 font-mono"
                    />
                    <Pencil className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0 ml-2" />
                  </div>
                </div>

                {/* Birthday */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Birthday
                  </label>
                  <div className="flex items-center rounded-lg bg-[#111111] border border-white/[0.08] px-3.5 py-2.5 focus-within:border-white/25 transition-colors">
                    <input
                      type="date"
                      max={new Date().toISOString().split("T")[0]}
                      value={birthday}
                      onChange={(e) => setBirthday(e.target.value)}
                      className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none [color-scheme:dark]"
                    />
                  </div>
                  <p className="text-[11px] text-zinc-500 mt-1">
                    You must be at least 13 years old.
                  </p>
                </div>

                {/* Country / Location */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    Country / Location
                  </label>
                  <div className="flex items-center rounded-lg bg-[#111111] border border-white/[0.08] px-3.5 py-2.5 focus-within:border-white/25 transition-colors">
                    <input
                      type="text"
                      value={country}
                      onChange={(e) => setCountry(e.target.value)}
                      placeholder="e.g. United States, Germany, Japan"
                      className="w-full bg-transparent text-xs sm:text-sm text-white placeholder-zinc-500 outline-none"
                    />
                    <Pencil className="h-3.5 w-3.5 text-zinc-500 flex-shrink-0 ml-2" />
                  </div>
                </div>

                {/* About / Bio */}
                <div>
                  <label className="block text-xs font-semibold text-zinc-200 mb-1.5">
                    About / Bio
                  </label>
                  <textarea
                    rows={3}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="Tell your audience about yourself or your channel..."
                    className="w-full rounded-lg bg-[#111111] border border-white/[0.08] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none focus:border-white/25 transition-colors resize-none leading-relaxed"
                  />
                </div>

                <div className="flex items-center justify-end pt-2">
                  <button
                    type="submit"
                    className="btn-white flex items-center gap-2 px-5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    <Save className="h-3.5 w-3.5" />
                    <span>Save changes</span>
                  </button>
                </div>
              </form>
              </div>
            )}

            {/* Section 2: Security (Email + Two-Factor Authentication + Active session) */}
            {activeSection === "security" && (
              <div className="max-w-xl space-y-8">
                {/* Email */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <label className="text-sm font-bold text-white">Email</label>
                    <span className="text-[11px] font-semibold text-[#34d399]">
                      Verified
                    </span>
                  </div>

                  {!editingEmail ? (
                    <div className="flex items-center rounded-lg bg-[#111111] border border-white/[0.08] px-3.5 py-2.5">
                      <span className="flex-1 text-xs sm:text-sm text-zinc-200 font-mono truncate">
                        {showFullEmail ? user.email : maskEmail(user.email)}
                      </span>
                      <div className="flex items-center gap-2 ml-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setShowFullEmail((v) => !v)}
                          className="text-zinc-500 hover:text-white transition-colors cursor-pointer"
                          title={showFullEmail ? "Hide email" : "Reveal email"}
                        >
                          {showFullEmail ? (
                            <EyeOff className="h-3.5 w-3.5" />
                          ) : (
                            <Eye className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEmailDraft(user.email || "");
                            setEditingEmail(true);
                          }}
                          className="text-zinc-500 hover:text-white transition-colors cursor-pointer"
                          title="Edit email"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const next = emailDraft.trim();
                        if (!next || !next.includes("@")) {
                          showToast("Enter a valid email address");
                          return;
                        }
                        updateUser({ email: next });
                        setEditingEmail(false);
                        showToast("Email updated");
                      }}
                      className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                    >
                      <input
                        type="email"
                        required
                        value={emailDraft}
                        onChange={(e) => setEmailDraft(e.target.value)}
                        placeholder="you@example.com"
                        className="flex-1 rounded-lg bg-[#111111] border border-white/[0.12] px-3.5 py-2.5 text-xs sm:text-sm text-white placeholder-zinc-500 outline-none focus:border-white/25"
                      />
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingEmail(false);
                            setEmailDraft(user.email || "");
                          }}
                          className="rounded-lg bg-[#1b1b1b] hover:bg-[#242424] text-zinc-300 hover:text-white px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="rounded-[4px] bg-gradient-to-b from-white to-[#e4e4e4] hover:from-white hover:to-[#efefef] border border-white/80 text-black px-4 py-2 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.36)] transition-all cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Two-Factor Authentication */}
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-base font-bold text-white">
                        Two-factor authentication
                      </h2>
                      {user.twoFactorEnabled ? (
                        <span className="inline-flex items-center rounded bg-[#10b981]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#34d399]">
                          On
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-semibold text-zinc-400">
                          Off
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400 mt-1">
                      Add a verification code from your authenticator app when you sign in.
                    </p>
                  </div>

                  {twoFactorError && (
                    <div className="rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-300">
                      {twoFactorError}
                    </div>
                  )}

                  {!user.twoFactorEnabled && !twoFactorSetup && (
                    <div>
                      <button
                        type="button"
                        onClick={handleStart2FASetup}
                        disabled={twoFactorBusy}
                        className="inline-flex items-center gap-2 rounded-[4px] bg-gradient-to-b from-white to-[#e4e4e4] hover:from-white hover:to-[#efefef] border border-white/80 text-black px-4 py-2 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.36)] transition-all cursor-pointer disabled:opacity-50"
                      >
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>
                          {twoFactorBusy ? "Starting..." : "Set up two-factor authentication"}
                        </span>
                      </button>
                    </div>
                  )}

                  {!user.twoFactorEnabled && twoFactorSetup && (
                    <form onSubmit={handleVerifyEnable2FA} className="space-y-4 rounded-xl bg-[#111111] p-4">
                      <div className="flex flex-col sm:flex-row gap-4 items-center sm:items-start rounded-xl bg-[#0a0a0a] p-4">
                        <div className="h-36 w-36 rounded-lg bg-white p-2 shrink-0 flex items-center justify-center">
                          <img
                            src={twoFactorSetup.qrUrl}
                            alt="2FA QR Code"
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="space-y-2.5 text-center sm:text-left min-w-0 flex-1">
                          <p className="text-xs text-zinc-300 leading-relaxed">
                            1. Scan this QR code in Google Authenticator, Authy, 1Password, or Apple Passwords.
                          </p>
                          <p className="text-[11px] text-zinc-500">
                            Or enter this setup key manually:
                          </p>
                          <div className="flex items-center gap-2 rounded-lg bg-[#141414] px-3 py-2">
                            <code className="text-[11px] font-mono text-zinc-200 truncate flex-1 select-all">
                              {twoFactorSetup.secret}
                            </code>
                            <button
                              type="button"
                              onClick={handleCopySecret}
                              className="text-zinc-400 hover:text-white transition-colors cursor-pointer shrink-0"
                              title="Copy setup key"
                            >
                              {secretCopied ? (
                                <Check className="h-3.5 w-3.5 text-[#10b981]" />
                              ) : (
                                <Copy className="h-3.5 w-3.5" />
                              )}
                            </button>
                          </div>
                          <p className="text-xs text-zinc-300 leading-relaxed pt-1">
                            2. Enter the 6-digit code shown in the app to verify.
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          value={twoFactorCode}
                          onChange={(e) =>
                            setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          className="flex-1 rounded-lg bg-[#0a0a0a] px-4 py-2.5 text-center sm:text-left text-sm font-mono font-semibold tracking-[0.35em] text-white placeholder-zinc-600 outline-none focus:ring-1 focus:ring-white/25"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setTwoFactorSetup(null);
                              setTwoFactorCode("");
                              setTwoFactorError(null);
                            }}
                            className="rounded-lg bg-[#1c1c1c] hover:bg-[#252525] text-zinc-300 hover:text-white px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={twoFactorBusy || twoFactorCode.length !== 6}
                            className="rounded-[4px] bg-gradient-to-b from-white to-[#e4e4e4] hover:from-white hover:to-[#efefef] border border-white/80 text-black px-4 py-2 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.36)] transition-all cursor-pointer disabled:opacity-40"
                          >
                            {twoFactorBusy ? "Verifying..." : "Verify & Enable"}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}

                  {user.twoFactorEnabled && !twoFactorDisableMode && (
                    <div>
                      <button
                        type="button"
                        onClick={() => {
                          setTwoFactorDisableMode(true);
                          setTwoFactorCode("");
                          setTwoFactorError(null);
                        }}
                        className="inline-flex items-center gap-2 rounded-lg bg-[#1b1b1b] hover:bg-[#ef4e4e] text-red-400 hover:text-white px-4 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer border-0"
                      >
                        <ShieldOff className="h-4 w-4" />
                        <span>Disable two-factor authentication</span>
                      </button>
                    </div>
                  )}

                  {user.twoFactorEnabled && twoFactorDisableMode && (
                    <form onSubmit={handleVerifyDisable2FA} className="space-y-3 rounded-xl bg-[#111111] p-4">
                      <p className="text-xs text-zinc-400">
                        Enter a current 6-digit code from your authenticator app to turn off 2FA.
                      </p>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={6}
                          placeholder="000000"
                          value={twoFactorCode}
                          onChange={(e) =>
                            setTwoFactorCode(e.target.value.replace(/\D/g, "").slice(0, 6))
                          }
                          className="flex-1 rounded-lg bg-[#0a0a0a] px-4 py-2.5 text-center sm:text-left text-sm font-mono font-semibold tracking-[0.35em] text-white placeholder-zinc-600 outline-none focus:ring-1 focus:ring-white/25"
                        />
                        <div className="flex items-center gap-2 justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setTwoFactorDisableMode(false);
                              setTwoFactorCode("");
                              setTwoFactorError(null);
                            }}
                            className="rounded-lg bg-[#1c1c1c] hover:bg-[#252525] text-zinc-300 hover:text-white px-4 py-2.5 text-xs font-medium transition-colors cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            disabled={twoFactorBusy || twoFactorCode.length !== 6}
                            className="rounded-[4px] bg-gradient-to-b from-white to-[#e4e4e4] hover:from-white hover:to-[#efefef] border border-white/80 text-black px-4 py-2 text-xs font-semibold shadow-[0_1px_2px_rgba(0,0,0,0.36)] transition-all cursor-pointer disabled:opacity-40"
                          >
                            {twoFactorBusy ? "Disabling..." : "Confirm Disable"}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>

                {/* Active sessions */}
                <div className="space-y-4 pt-2">
                  <div>
                    <h2 className="text-base font-bold text-white">Active sessions</h2>
                    <p className="text-xs text-zinc-400 mt-1">
                      Review the places where your account is signed in.
                    </p>
                  </div>

                  <div className="rounded-lg bg-[#111111] px-4 py-3 space-y-1">
                    <p className="text-xs font-medium text-zinc-100 truncate">
                      {sessionInfo.ua || "Current browser session"}
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      Current session{sessionInfo.signedInAt ? ` · Active ${sessionInfo.signedInAt}` : ""}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    <p className="text-xs text-zinc-500 leading-relaxed max-w-md">
                      Don&apos;t recognize a sign-in? Sign out of this device and update your security settings.
                    </p>
                    <button
                      type="button"
                      onClick={logout}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#1b1b1b] hover:bg-[#ef4e4e] text-red-400 hover:text-white px-3.5 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer border-0"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Sign out</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Appearance */}
            {activeSection === "appearance" && (
              <div className="max-w-2xl space-y-6">
                <div>
                  <h2 className="text-base font-bold text-white">Default themes</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Choose one of Entropy&apos;s built-in themes.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  {THEME_OPTIONS.map((t) => {
                    const isSelected = selectedTheme === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setSelectedTheme(t.id);
                          applyTheme(t.id);
                          if (t.id === "christmas2026") {
                            setChristmasMode(true);
                          }
                          showToast(`${t.label} theme applied`);
                        }}
                        className="group flex flex-col items-center gap-2.5 cursor-pointer text-left outline-none focus:outline-none"
                      >
                        <div
                          data-no-invert
                          className={`relative w-full aspect-[16/10] rounded-xl overflow-hidden flex transition-all duration-150 ${
                            isSelected
                              ? "ring-2 ring-white ring-offset-2 ring-offset-[#0a0a0a]"
                              : "border border-white/[0.08] group-hover:border-white/25"
                          }`}
                          style={{ backgroundColor: t.mainBg }}
                        >
                          {/* Mini Sidebar */}
                          <div
                            className="w-[22%] h-full p-2 flex flex-col gap-1.5 border-r"
                            style={{ backgroundColor: t.sidebarBg, borderColor: t.border }}
                          >
                            <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: t.barBg }} />
                            <div className="h-1.5 w-full rounded-full" style={{ backgroundColor: t.barBg }} />
                            <div className="h-1.5 w-2/3 rounded-full" style={{ backgroundColor: t.barBg }} />
                          </div>

                          {/* Mini Content */}
                          <div className="flex-1 p-2.5 flex flex-col justify-center gap-2 relative overflow-hidden">
                            {t.id === "christmas2026" && (
                              <div className="pointer-events-none absolute inset-x-0 top-0 h-[66%] overflow-hidden">
                                <img
                                  src="/christmas-2026-banner.png?v=2"
                                  alt=""
                                  aria-hidden="true"
                                  className="h-full w-full object-cover object-top"
                                />
                                <div
                                  className="absolute inset-0"
                                  style={{
                                    background:
                                      "linear-gradient(180deg, rgba(7,13,20,0) 28%, rgba(7,13,20,0.45) 62%, #070d14 100%)",
                                  }}
                                />
                              </div>
                            )}
                            {/* Radio Indicator */}
                            <div
                              className={`absolute top-2 right-2 z-10 h-4 w-4 rounded-full flex items-center justify-center transition-colors ${
                                isSelected
                                  ? "bg-white"
                                  : t.id === "light"
                                  ? "bg-black"
                                  : "bg-black/60 border border-white/15"
                              }`}
                            >
                              {isSelected && (
                                <span className="h-1.5 w-1.5 rounded-full bg-black" />
                              )}
                            </div>

                            {/* Mini Cards Row */}
                            <div className="relative z-10 grid grid-cols-2 gap-1.5 mt-2">
                              <div className="h-8 rounded-md" style={{ backgroundColor: t.cardBg }} />
                              <div className="h-8 rounded-md" style={{ backgroundColor: t.cardBg }} />
                            </div>

                            {/* Mini Text Lines */}
                            <div className="relative z-10 space-y-1.5">
                              <div className="h-1.5 w-3/4 rounded-full" style={{ backgroundColor: t.barBg }} />
                              <div className="h-1.5 w-1/2 rounded-full" style={{ backgroundColor: t.barBg }} />
                            </div>
                          </div>
                        </div>

                        <span
                          className={`text-xs font-semibold transition-colors ${
                            isSelected ? "text-white" : "text-zinc-400 group-hover:text-zinc-200"
                          }`}
                        >
                          {t.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Section 4: Playback & Player */}
            {activeSection === "playback" && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h2 className="text-base font-bold text-white">Playback & player</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Tune video streaming quality, autoplay, and visual preferences.
                  </p>
                </div>

                <div className="space-y-1">
                  {/* Default Quality */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Default video quality</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Preferred resolution for new playbacks</p>
                    </div>
                    <StudioDropdown
                      value={settings.defaultQuality}
                      onChange={(val) => updateSetting("defaultQuality", val)}
                      options={QUALITY_OPTIONS}
                      align="right"
                      buttonClassName="bg-[#111111] hover:bg-[#181818] border-white/[0.08] rounded-[4px] min-w-[164px] py-2 px-3 text-xs text-white shadow-none"
                      menuClassName="bg-[#111111] rounded-[4px]"
                    />
                  </div>

                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Autoplay Next */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Autoplay next video</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Automatically play the next recommended video</p>
                    </div>
                    <BoxToggle
                      checked={settings.autoplay}
                      onChange={() => updateSetting("autoplay", !settings.autoplay)}
                      label="Autoplay Next Video"
                    />
                  </div>

                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Chapter Jump Markers */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">In-player chapter markers</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Display chapter segments on the progress bar</p>
                    </div>
                    <BoxToggle
                      checked={settings.chapterMarkers}
                      onChange={() => updateSetting("chapterMarkers", !settings.chapterMarkers)}
                      label="In-Player Chapter Markers"
                    />
                  </div>

                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Ambient Glow */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Ambient glow lighting</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Cast subtle light reflections around the video player</p>
                    </div>
                    <BoxToggle
                      checked={settings.ambientGlow}
                      onChange={() => updateSetting("ambientGlow", !settings.ambientGlow)}
                      label="Ambient Glow Lighting"
                    />
                  </div>

                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Christmas Mode */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Christmas mode</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Show winter snowfall in the sidebar and seasonal logo</p>
                    </div>
                    <BoxToggle
                      checked={christmasMode}
                      onChange={() => setChristmasMode(!christmasMode)}
                      label="Christmas Mode"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* Section 3: Privacy & Data */}
            {activeSection === "privacy" && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h2 className="text-base font-bold text-white">Privacy & data</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Control what viewers and other creators see on your channel.
                  </p>
                </div>

                <div className="space-y-1">
                  {/* Private Subscriptions */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Keep subscriptions private</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Hide subscribed channels from your public profile</p>
                    </div>
                    <BoxToggle
                      checked={settings.privateSubscriptions}
                      onChange={() => updateSetting("privateSubscriptions", !settings.privateSubscriptions)}
                      label="Keep Subscriptions Private"
                    />
                  </div>

                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Private Playlists */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Keep saved playlists private</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Hide your playlists tab from public visitors</p>
                    </div>
                    <BoxToggle
                      checked={settings.privatePlaylists}
                      onChange={() => updateSetting("privatePlaylists", !settings.privatePlaylists)}
                      label="Keep Saved Playlists Private"
                    />
                  </div>
                </div>

                <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                {/* Clear Watch History (matching danger/action row layout) */}
                <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-bold text-white">Clear watch history</h3>
                    <p className="text-xs text-zinc-400 mt-1 max-w-sm">
                      Remove all previously watched videos from your local watch history.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleClearHistory}
                    className="inline-flex items-center gap-2 rounded-[4px] bg-gradient-to-b from-white to-[#e4e4e4] hover:from-white hover:to-[#efefef] border border-white/80 px-4 py-2 text-xs font-semibold text-black shadow-[0_1px_2px_rgba(0,0,0,0.36)] transition-all cursor-pointer self-start sm:self-auto shrink-0"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Clear history</span>
                  </button>
                </div>
              </div>
            )}

            {/* Section 4: Notifications */}
            {activeSection === "notifications" && (
              <div className="max-w-xl space-y-6">
                <div>
                  <h2 className="text-base font-bold text-white">Notifications</h2>
                  <p className="text-xs text-zinc-400 mt-1">
                    Choose how and when Entropy alerts you to activity.
                  </p>
                </div>

                <div className="space-y-1">
                  {/* Uploads Notifications */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">New upload notifications</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Get notified when subscribed channels upload videos</p>
                    </div>
                    <BoxToggle
                      checked={settings.notifyUploads}
                      onChange={() => updateSetting("notifyUploads", !settings.notifyUploads)}
                      label="New Upload Notifications"
                    />
                  </div>

                  <div className="h-px bg-gradient-to-r from-white/[0.09] via-white/[0.04] to-transparent" />

                  {/* Comments & Replies */}
                  <div className="flex items-center justify-between gap-4 px-3 -mx-3 py-3.5 rounded-lg hover:bg-white/[0.025] transition-colors">
                    <div>
                      <p className="text-sm font-medium text-white">Comments & replies</p>
                      <p className="text-xs text-zinc-400 mt-0.5">Notify me about activity on my comments and videos</p>
                    </div>
                    <BoxToggle
                      checked={settings.notifyComments}
                      onChange={() => updateSetting("notifyComments", !settings.notifyComments)}
                      label="Comments & Replies"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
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
