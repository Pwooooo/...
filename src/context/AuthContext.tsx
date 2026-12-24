"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { X, Check, CheckCircle2, Eye, EyeOff } from "lucide-react";
import {
  saveRegisteredUser,
  validateDisplayName,
  validateHandle,
  suggestHandleFromName,
  getRegisteredUsers,
} from "@/lib/user-validation";
import { syncUserChannelInfo } from "@/lib/video-storage";
import { applyTheme, getSavedTheme } from "@/lib/theme";
import ChristmasGiftModal from "@/components/modals/ChristmasGiftModal";
import MidnightRooftopCanvas from "@/components/auth/MidnightRooftopCanvas";

export interface User {
  id: string;
  name: string;
  email: string;
  handle: string;
  avatarUrl?: string;
  avatar?: string;
  avatarPosition?: { x: number; y: number; zoom: number };
  avatarDecoration?: string;
  nameColor?: string;
  bannerUrl?: string;
  bannerPosition?: { x: number; y: number; zoom: number };
  bio?: string;
  country?: string;
  joinedAt?: string;
  subscribersCount?: number;
  twoFactorEnabled?: boolean;
}

interface AuthContextType {
  user: User | null;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (userData?: Partial<User>) => void;
  logout: () => void;
  updateUser: (userData: Partial<User>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function formatJoinedDate(timestamp?: number) {
  const d = timestamp ? new Date(timestamp) : new Date();
  return `Joined ${d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authMode, setAuthMode] = useState<"signin" | "signup">("signin");
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [nameInput, setNameInput] = useState("");
  const [handleInput, setHandleInput] = useState("");
  const [handleManuallyEdited, setHandleManuallyEdited] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [verificationStep, setVerificationStep] = useState(false);
  const [verificationCode, setVerificationCode] = useState("");
  const [isSendingCode, setIsSendingCode] = useState(false);
  const [pendingSignupHandle, setPendingSignupHandle] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [keepLoggedIn, setKeepLoggedIn] = useState(true);

  const getPasswordStrength = (pw: string) => {
    if (!pw) return 0;
    let score = 0;
    if (pw.length >= 8) score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/\d/.test(pw) || /[^A-Za-z0-9]/.test(pw)) score++;
    return Math.min(3, Math.max(pw.length > 0 ? 1 : 0, score));
  };
  const pwStrength = getPasswordStrength(passwordInput);

  // Initialize theme + user from localStorage safely
  useEffect(() => {
    try {
      applyTheme(getSavedTheme());
    } catch {}

    const onStorageTheme = (e: StorageEvent) => {
      if (e.key === "entropy_theme") {
        applyTheme(getSavedTheme());
      }
    };
    const mq = window.matchMedia?.("(prefers-color-scheme: light)");
    const onSchemeChange = () => {
      if (getSavedTheme() === "system") applyTheme("system");
    };
    window.addEventListener("storage", onStorageTheme);
    mq?.addEventListener?.("change", onSchemeChange);

    const syncUser = () => {
      try {
        const saved = localStorage.getItem("entropy_user");
        if (saved) {
          const parsed = JSON.parse(saved);
          if (parsed && typeof parsed === "object") {
            if (!parsed.name) parsed.name = "User";
            if (!parsed.handle) {
              parsed.handle = String(parsed.name).toLowerCase().replace(/[^a-z0-9]/g, "") || "user";
            }
            if (!parsed.joinedAt) {
              let jAt = "";
              if (typeof parsed.id === "string" && parsed.id.startsWith("u-")) {
                const ts = parseInt(parsed.id.replace("u-", ""), 10);
                if (!isNaN(ts) && ts > 1500000000000) {
                  jAt = formatJoinedDate(ts);
                }
              }
              parsed.joinedAt = jAt || formatJoinedDate();
            }
            if (!parsed.avatarUrl && !parsed.avatar) {
              parsed.avatarUrl = "/default-avatar.png";
              parsed.avatar = "/default-avatar.png";
            }
            setUser(parsed as User);
            saveRegisteredUser(parsed as User, false);
            syncUserChannelInfo(parsed as User);
          }
        }
      } catch {
        // ignore
      }
    };

    syncUser();

    if (typeof window !== "undefined") {
      // Cookie recovery fallback if localStorage was empty/cleared on refresh
      try {
        const hasLocal = Boolean(localStorage.getItem("entropy_user"));
        if (!hasLocal) {
          const match = document.cookie.match(/(?:^|;\s*)entropy_user_handle=([^;]+)/);
          const cookieHandle = match ? decodeURIComponent(match[1]).replace(/^@/, "").toLowerCase() : "";
          if (cookieHandle) {
            fetch(`/api/users?handle=${encodeURIComponent(cookieHandle)}`, { cache: "no-store" })
              .then((r) => r.json())
              .then((data) => {
                if (data?.success && data.user) {
                  const recovered = {
                    ...data.user,
                    email: data.user.email || "user@entropy.stream",
                  } as User;
                  try {
                    localStorage.setItem("entropy_user", JSON.stringify(recovered));
                  } catch {
                    const slim = {
                      ...recovered,
                      avatarUrl: recovered.avatarUrl?.startsWith("data:") ? "" : recovered.avatarUrl,
                      avatar: recovered.avatar?.startsWith("data:") ? "" : recovered.avatar,
                      bannerUrl: recovered.bannerUrl?.startsWith("data:") ? "" : recovered.bannerUrl,
                    };
                    try {
                      localStorage.setItem("entropy_user", JSON.stringify(slim));
                    } catch {}
                  }
                  setUser(recovered);
                  window.dispatchEvent(new Event("entropy_user_updated"));
                }
              })
              .catch(() => {});
          }
        }
      } catch {}

      // Hydrate latest platform users (including bio, avatarDecoration & nameColor) for all visitors
      fetch("/api/users", { cache: "no-store" })
        .then((r) => r.json())
        .then((data) => {
          if (data?.success && Array.isArray(data.users)) {
            data.users.forEach((u: User) => saveRegisteredUser(u, false));

            // Also sync the logged-in user's own profile from server without overwriting server state
            try {
              const rawLocal = localStorage.getItem("entropy_user");
              if (rawLocal) {
                const localUser = JSON.parse(rawLocal) as User;
                const localHandle = (localUser?.handle || "").replace(/^@/, "").toLowerCase();
                const remoteMatch = data.users.find(
                  (u: User) => (u.handle || "").replace(/^@/, "").toLowerCase() === localHandle
                );
                if (remoteMatch) {
                  const merged: User = {
                    ...localUser,
                    name: remoteMatch.name || localUser.name,
                    bio: remoteMatch.bio !== undefined ? remoteMatch.bio : localUser.bio,
                    country: remoteMatch.country !== undefined ? remoteMatch.country : localUser.country,
                    avatarUrl:
                      remoteMatch.avatarUrl && remoteMatch.avatarUrl !== "/default-avatar.png"
                        ? remoteMatch.avatarUrl
                        : localUser.avatarUrl,
                    avatarPosition: remoteMatch.avatarPosition ?? localUser.avatarPosition,
                    avatarDecoration: remoteMatch.avatarDecoration ?? localUser.avatarDecoration,
                    nameColor: remoteMatch.nameColor ?? localUser.nameColor,
                    bannerUrl: remoteMatch.bannerUrl !== undefined ? remoteMatch.bannerUrl : localUser.bannerUrl,
                    bannerPosition: remoteMatch.bannerPosition ?? localUser.bannerPosition,
                    joinedAt: remoteMatch.joinedAt || localUser.joinedAt,
                    twoFactorEnabled: remoteMatch.twoFactorEnabled ?? localUser.twoFactorEnabled,
                  };
                  localStorage.setItem("entropy_user", JSON.stringify(merged));
                  setUser(merged);
                } else if (localHandle) {
                  // Server doesn't have this user yet — backfill profile (bio, nameColor, decoration, etc.)
                  const payload: Partial<User> = { ...localUser };
                  if (payload.avatarUrl?.startsWith("data:") && payload.avatarUrl.length > 1500000) {
                    delete payload.avatarUrl;
                  }
                  if (payload.avatar?.startsWith("data:") && payload.avatar.length > 1500000) {
                    delete payload.avatar;
                  }
                  if (payload.bannerUrl?.startsWith("data:") && payload.bannerUrl.length > 2500000) {
                    delete payload.bannerUrl;
                  }
                  fetch("/api/users", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                  }).catch(() => {});
                }
              }
            } catch {
              // ignore
            }

            window.dispatchEvent(new Event("entropy_user_updated"));
          }
        })
        .catch(() => {});

      window.addEventListener("storage", syncUser);
      window.addEventListener("entropy_user_updated", syncUser);
      return () => {
        window.removeEventListener("storage", syncUser);
        window.removeEventListener("entropy_user_updated", syncUser);
        window.removeEventListener("storage", onStorageTheme);
        mq?.removeEventListener?.("change", onSchemeChange);
      };
    }
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const login = (userData?: Partial<User>) => {
    const username = userData?.name || "User";
    const id = userData?.id || `u-${Date.now()}`;

    let userJoinedAt = userData?.joinedAt;
    if (!userJoinedAt) {
      if (id.startsWith("u-")) {
        const ts = parseInt(id.replace("u-", ""), 10);
        if (!isNaN(ts) && ts > 1500000000000) {
          userJoinedAt = formatJoinedDate(ts);
        }
      }
      if (!userJoinedAt) {
        userJoinedAt = formatJoinedDate();
      }
    }

    const cleanHandle = (userData?.handle || username.toLowerCase().replace(/[^a-z0-9]/g, "") || "user").replace(/^@/, "");

    const newUser: User = {
      id,
      name: username,
      email: userData?.email || "user@entropy.stream",
      handle: cleanHandle,
      avatarUrl: userData?.avatarUrl || "/default-avatar.png",
      avatar: userData?.avatar || userData?.avatarUrl || "/default-avatar.png",
      bio: userData?.bio || "",
      country: userData?.country || "",
      joinedAt: userJoinedAt,
    };
    setUser(newUser);
    saveRegisteredUser(newUser);

    try {
      document.cookie = `entropy_user_handle=${encodeURIComponent(cleanHandle)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
      localStorage.setItem("entropy_user", JSON.stringify(newUser));
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_user_updated"));
      }
    } catch {
      try {
        const slim = {
          ...newUser,
          avatarUrl: newUser.avatarUrl?.startsWith("data:") ? "" : newUser.avatarUrl,
          avatar: newUser.avatar?.startsWith("data:") ? "" : newUser.avatar,
          bannerUrl: newUser.bannerUrl?.startsWith("data:") ? "" : newUser.bannerUrl,
        };
        localStorage.setItem("entropy_user", JSON.stringify(slim));
      } catch {}
    }
    syncUserChannelInfo(newUser);
    setIsAuthModalOpen(false);
    showToast(`Welcome, ${newUser.name}!`);
  };

  const logout = () => {
    setUser(null);
    try {
      document.cookie = "entropy_user_handle=; path=/; max-age=0; SameSite=Lax";
      localStorage.removeItem("entropy_user");
      if (typeof window !== "undefined") {
        window.dispatchEvent(new Event("entropy_user_updated"));
      }
    } catch {
      // ignore
    }
    showToast("Signed out");
  };

  const updateUser = (userData: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const cleanHandle = userData.handle ? userData.handle.replace(/^@/, "").toLowerCase() : prev.handle;
      const updated = { ...prev, ...userData, handle: cleanHandle };
      saveRegisteredUser(updated, false);
      try {
        document.cookie = `entropy_user_handle=${encodeURIComponent(cleanHandle)}; path=/; max-age=${60 * 60 * 24 * 30}; SameSite=Lax`;
        localStorage.setItem("entropy_user", JSON.stringify(updated));
        if (typeof window !== "undefined") {
          window.dispatchEvent(new Event("entropy_user_updated"));
        }
      } catch {
        try {
          const slim = {
            ...updated,
            avatarUrl: updated.avatarUrl?.startsWith("data:") ? "" : updated.avatarUrl,
            avatar: updated.avatar?.startsWith("data:") ? "" : updated.avatar,
            bannerUrl: updated.bannerUrl?.startsWith("data:") ? "" : updated.bannerUrl,
          };
          localStorage.setItem("entropy_user", JSON.stringify(slim));
        } catch {}
      }
      syncUserChannelInfo(updated);
      if (typeof window !== "undefined") {
        // Only send avatar/banner in POST payload if explicitly changed (avoid 413 on huge base64 data URIs)
        const payload: Partial<User> = { ...updated };
        if (!("avatarUrl" in userData) && payload.avatarUrl?.startsWith("data:") && payload.avatarUrl.length > 50000) {
          delete payload.avatarUrl;
        }
        if (!("avatar" in userData) && payload.avatar?.startsWith("data:") && payload.avatar.length > 50000) {
          delete payload.avatar;
        }
        if (!("bannerUrl" in userData) && payload.bannerUrl?.startsWith("data:") && payload.bannerUrl.length > 50000) {
          delete payload.bannerUrl;
        }
        fetch("/api/users", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => {});
      }
      return updated;
    });
    showToast("Profile updated");
  };

  const openAuthModal = () => {
    setAuthError(null);
    setIsAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setIsAuthModalOpen(false);
    setAuthError(null);
    setEmailInput("");
    setPasswordInput("");
    setNameInput("");
    setHandleInput("");
    setHandleManuallyEdited(false);
    setVerificationStep(false);
    setVerificationCode("");
    setIsSendingCode(false);
    setPendingSignupHandle("");
  };

  const sendSignupCode = async (email: string) => {
    setIsSendingCode(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/auth/send-code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        setAuthError(data?.error || "Could not send verification email.");
        return false;
      }
      showToast(`Verification code sent to ${email}`);
      return true;
    } catch {
      setAuthError("Network error while sending verification email.");
      return false;
    } finally {
      setIsSendingCode(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authMode === "signup") {
      if (verificationStep) {
        const cleanCode = verificationCode.trim();
        if (!/^\d{6}$/.test(cleanCode)) {
          setAuthError("Please enter the 6-digit verification code.");
          return;
        }
        setIsSendingCode(true);
        try {
          const res = await fetch("/api/auth/verify-code", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: emailInput.trim(), code: cleanCode }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok || !data?.success) {
            setAuthError(data?.error || "Invalid verification code.");
            return;
          }
          login({
            id: `u-${Date.now()}`,
            name: nameInput.trim(),
            email: emailInput.trim(),
            handle: pendingSignupHandle || handleInput.replace(/^@/, "").trim().toLowerCase(),
            avatarUrl: "",
            avatar: "",
          });
        } catch {
          setAuthError("Network error verifying code.");
        } finally {
          setIsSendingCode(false);
        }
        return;
      }

      const nameVal = validateDisplayName(nameInput);
      if (!nameVal.valid) {
        setAuthError(nameVal.error || "Display name must be 3–20 characters.");
        return;
      }

      const handleVal = validateHandle(handleInput);
      if (!handleVal.valid) {
        setAuthError(handleVal.error || "Invalid handle.");
        return;
      }

      if (!emailInput.trim()) {
        setAuthError("Email address is required.");
        return;
      }

      setPendingSignupHandle(handleVal.cleanHandle!);
      const sent = await sendSignupCode(emailInput.trim());
      if (sent) {
        setVerificationStep(true);
      }
    } else {
      if (!emailInput.trim()) return;
      const cleanLogin = emailInput.trim().toLowerCase().replace(/^@/, "");
      const registered = getRegisteredUsers();
      const existing = registered.find(
        (u) =>
          u.email?.toLowerCase() === cleanLogin ||
          (u.handle && u.handle.toLowerCase() === cleanLogin)
      );

      if (existing) {
        login(existing);
      } else {
        const username = emailInput.split("@")[0] || "User";
        login({
          id: `u-${Date.now()}`,
          name: username,
          email: emailInput.trim(),
          handle: suggestHandleFromName(username),
          avatarUrl: "",
          avatar: "",
        });
      }
    }

    setEmailInput("");
    setPasswordInput("");
    setNameInput("");
    setHandleInput("");
    setHandleManuallyEdited(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        logout,
        updateUser,
      }}
    >
      {children}

      {/* Exclusive Christmas 2026 Gift Popup */}
      <ChristmasGiftModal />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-white text-black px-4 py-2.5 rounded-xl font-semibold text-xs shadow-2xl flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="h-4 w-4" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Full-screen Dedicated Auth View */}
      {isAuthModalOpen && (
        <div className="fixed inset-0 z-[90] flex flex-col bg-[#0a0a0a] text-white animate-in fade-in duration-150 overflow-y-auto">
          {/* Live Animated Hexagon Pixel Background */}
          <MidnightRooftopCanvas />
          <div
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#060606]/35 via-[#060606]/50 to-[#060606]/70"
          />

          {/* Single Centered Column */}
          <div className="relative z-10 flex flex-1 flex-col justify-center items-center px-6 sm:px-10 py-14 min-h-screen">
            <button
              type="button"
              onClick={closeAuthModal}
              className="absolute top-5 left-5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] text-xs font-medium text-zinc-200 hover:text-white bg-black/40 hover:bg-black/65 backdrop-blur-sm transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
              <span>Back</span>
            </button>

            <div
              className="w-full max-w-[420px] select-none"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Heading */}
              <div className="mb-7">
                <h2 className="text-[28px] font-bold tracking-tight text-white leading-tight">
                  {authMode === "signin" ? "Sign in to Entropy" : "Create an Entropy account"}
                </h2>
              </div>

              {/* Error Banner */}
              {authError && (
                <div className="mb-5 px-3.5 py-2.5 rounded-[4px] bg-red-950/70 border border-red-500/30 text-xs text-red-200">
                  {authError}
                </div>
              )}

              {/* Auth Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {authMode === "signup" && (
                  <>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[13px] font-semibold text-white">Name</label>
                        <span className="text-[11px] font-mono text-zinc-500">{nameInput.length}/20</span>
                      </div>
                      <input
                        type="text"
                        required
                        minLength={3}
                        maxLength={20}
                        placeholder="Enter your display name"
                        value={nameInput}
                        onChange={(e) => {
                          const val = e.target.value;
                          setNameInput(val);
                          if (!handleManuallyEdited) {
                            setHandleInput(suggestHandleFromName(val));
                          }
                        }}
                        className="w-full rounded-[4px] bg-[#0e0e10]/90 border border-white/[0.14] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/40 transition-colors"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-[13px] font-semibold text-white">Username</label>
                        <span className="text-[11px] font-mono text-zinc-500">
                          {handleInput.replace(/^@/, "").length}/30
                        </span>
                      </div>
                      <div className="relative flex items-center rounded-[4px] bg-[#0e0e10]/90 border border-white/[0.14] px-3.5 py-2.5 focus-within:border-white/40 transition-colors">
                        <span className="text-zinc-500 text-sm font-mono select-none">@</span>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={30}
                          placeholder="Enter your preferred username"
                          value={handleInput.replace(/^@/, "")}
                          onChange={(e) => {
                            setHandleManuallyEdited(true);
                            setHandleInput(e.target.value);
                          }}
                          className="w-full bg-transparent text-sm text-white placeholder-zinc-500 outline-none ml-1.5"
                        />
                      </div>
                    </div>
                  </>
                )}

                <div>
                  <label className="block text-[13px] font-semibold text-white mb-1.5">
                    {authMode === "signup" ? "Email" : "Email or username"}
                  </label>
                  <input
                    type={authMode === "signup" ? "email" : "text"}
                    required
                    placeholder={authMode === "signup" ? "Enter your email" : "Enter your email or @username"}
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    className="w-full rounded-[4px] bg-[#0e0e10]/90 border border-white/[0.14] px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/40 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-[13px] font-semibold text-white mb-1.5">
                    Password
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? "text" : "password"}
                      required
                      placeholder="Enter your password"
                      value={passwordInput}
                      onChange={(e) => setPasswordInput(e.target.value)}
                      className="w-full rounded-[4px] bg-[#0e0e10]/90 border border-white/[0.14] pl-3.5 pr-10 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-white/40 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-white transition-colors cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>

                  {authMode === "signup" && (
                    <div className="mt-2">
                      <div className="grid grid-cols-3 gap-1.5 mb-1.5">
                        {[1, 2, 3].map((seg) => (
                          <div
                            key={seg}
                            className={`h-[3px] rounded-full transition-colors duration-200 ${
                              pwStrength >= seg
                                ? pwStrength === 1
                                  ? "bg-red-400"
                                  : pwStrength === 2
                                  ? "bg-amber-300"
                                  : "bg-emerald-400"
                                : "bg-white/12"
                            }`}
                          />
                        ))}
                      </div>
                      <p className="text-[12px] text-zinc-400">Must be at least 8 characters long</p>
                    </div>
                  )}
                </div>

                {/* Keep me logged in */}
                {!verificationStep && (
                  <label className="flex items-center gap-2.5 pt-1 cursor-pointer select-none w-fit">
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={keepLoggedIn}
                      onClick={() => setKeepLoggedIn((prev) => !prev)}
                      className={`h-4 w-4 rounded-[3px] flex items-center justify-center transition-colors cursor-pointer ${
                        keepLoggedIn
                          ? "bg-white text-black"
                          : "bg-transparent border border-white/25 hover:border-white/50"
                      }`}
                    >
                      {keepLoggedIn && <Check className="h-3 w-3 stroke-[3]" />}
                    </button>
                    <span className="text-[13px] text-zinc-300">Keep me logged in</span>
                  </label>
                )}

                {verificationStep && authMode === "signup" ? (
                  <div className="space-y-3 pt-1">
                    <p className="text-xs text-zinc-400 leading-relaxed text-center">
                      We sent a 6-digit verification code to{" "}
                      <span className="text-white font-semibold">{emailInput}</span>.
                    </p>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      required
                      placeholder="000000"
                      value={verificationCode}
                      onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      className="w-full rounded-[4px] bg-[#0e0e10]/90 border border-white/[0.14] px-4 py-3 text-center text-lg font-bold tracking-[0.5em] text-white placeholder-zinc-600 outline-none focus:border-white/40 transition-colors"
                    />
                    <button
                      type="submit"
                      disabled={isSendingCode || verificationCode.length !== 6}
                      className="btn-white w-full py-2.5 text-sm font-semibold cursor-pointer disabled:opacity-40"
                    >
                      {isSendingCode ? "Verifying..." : "Verify & Create Account"}
                    </button>
                    <div className="flex items-center justify-between text-xs text-zinc-400 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setVerificationStep(false);
                          setVerificationCode("");
                          setAuthError(null);
                        }}
                        className="hover:text-white cursor-pointer"
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={isSendingCode}
                        onClick={() => sendSignupCode(emailInput.trim())}
                        className="hover:text-white cursor-pointer disabled:opacity-40"
                      >
                        Resend code
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={isSendingCode}
                    className="btn-white w-full py-2.5 text-sm font-semibold cursor-pointer !mt-5 disabled:opacity-40"
                  >
                    {authMode === "signin"
                      ? "Sign in"
                      : isSendingCode
                      ? "Sending code..."
                      : "Create an account"}
                  </button>
                )}
              </form>

              {/* Toggle Mode Footer */}
              <div className="mt-5 text-center text-[13px] text-zinc-400">
                {authMode === "signin" ? (
                  <span>
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("signup");
                        setAuthError(null);
                        setVerificationStep(false);
                      }}
                      className="text-white font-semibold hover:underline cursor-pointer"
                    >
                      Sign up
                    </button>
                  </span>
                ) : (
                  <span>
                    Already have an account?{" "}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode("signin");
                        setAuthError(null);
                        setVerificationStep(false);
                      }}
                      className="text-white font-semibold hover:underline cursor-pointer"
                    >
                      Sign in
                    </button>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
