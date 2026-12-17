export interface AvatarDecoration {
  id: string;
  title: string;
  price: string;
  src: string;
  /** Used when the decoration fills a square box (e.g. Shop card preview) */
  avatarPosClass: string;
  decoClass: string;
  /** Used when wrapping a 100%x100% circular avatar at any size */
  overlayWidthPct: number;
  overlayHeightPct: number;
  offsetXPct: number;
  offsetYPct: number;
}

export const AVATAR_DECORATIONS: AvatarDecoration[] = [
  {
    id: "entropy-decoration",
    title: "Entropy Decoration",
    price: "Free",
    src: "/decorations/entropy-decoration.gif",
    avatarPosClass: "left-[49.66%] top-[46.75%] w-[57.5%] h-[57.5%]",
    decoClass: "",
    overlayWidthPct: 160,
    overlayHeightPct: 160,
    offsetXPct: 49.66,
    offsetYPct: 46.75,
  },
  {
    id: "halo",
    title: "Halo",
    price: "Free",
    src: "/decorations/halo.gif",
    avatarPosClass: "left-1/2 top-[61%] w-[50%] h-[50%]",
    decoClass: "scale-[1.15]",
    overlayWidthPct: 196,
    overlayHeightPct: 196,
    offsetXPct: 50,
    offsetYPct: 60,
  },
  {
    id: "frozen",
    title: "Frozen",
    price: "Free",
    src: "/decorations/frozen.webp",
    avatarPosClass: "left-[50.9%] top-[48.6%] w-[62%] h-[62%]",
    decoClass: "",
    overlayWidthPct: 161,
    overlayHeightPct: 161,
    offsetXPct: 50.9,
    offsetYPct: 48.6,
  },
];

export function getDecorationById(id?: string | null): AvatarDecoration | undefined {
  if (!id) return undefined;
  return AVATAR_DECORATIONS.find((d) => d.id === id);
}
