export const VAST_TAG_URL = process.env.NEXT_PUBLIC_VAST_TAG_URL?.trim() || "";
export const ADSENSE_CLIENT_ID =
  process.env.NEXT_PUBLIC_ADSENSE_CLIENT_ID?.trim() || "ca-pub-5926012054334512";
export const ADSENSE_SLOT_WATCH = process.env.NEXT_PUBLIC_ADSENSE_SLOT_WATCH?.trim() || "";
export const ADSENSE_SLOT_HOME = process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME?.trim() || "";

let imaScriptPromise: Promise<boolean> | null = null;

export function loadImaSdk(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if ((window as unknown as { google?: { ima?: unknown } }).google?.ima) {
    return Promise.resolve(true);
  }
  if (imaScriptPromise) return imaScriptPromise;

  imaScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src*="imasdk.googleapis.com/js/sdkloader/ima3.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(true), { once: true });
      existing.addEventListener("error", () => resolve(false), { once: true });
      return;
    }

    const script = document.createElement("script");
    script.src = "https://imasdk.googleapis.com/js/sdkloader/ima3.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.head.appendChild(script);
  });

  return imaScriptPromise;
}
