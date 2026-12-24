export type NameColorCategory = "solid" | "gradient" | "animated";

export interface NameColorOption {
  id: string;
  title: string;
  price: string;
  category: NameColorCategory;
  textClass: string;
  swatchStyle: string;
}

export const NAME_COLORS: NameColorOption[] = [
  // Normal Solid Colors
  {
    id: "red",
    title: "Red",
    price: "Free",
    category: "solid",
    textClass: "text-red-500",
    swatchStyle: "#ef4444",
  },
  {
    id: "orange",
    title: "Orange",
    price: "Free",
    category: "solid",
    textClass: "text-orange-400",
    swatchStyle: "#fb923c",
  },
  {
    id: "yellow",
    title: "Yellow",
    price: "Free",
    category: "solid",
    textClass: "text-yellow-400",
    swatchStyle: "#facc15",
  },
  {
    id: "green",
    title: "Green",
    price: "Free",
    category: "solid",
    textClass: "text-green-400",
    swatchStyle: "#4ade80",
  },
  {
    id: "cyan",
    title: "Cyan",
    price: "Free",
    category: "solid",
    textClass: "text-cyan-400",
    swatchStyle: "#22d3ee",
  },
  {
    id: "blue",
    title: "Blue",
    price: "Free",
    category: "solid",
    textClass: "text-blue-400",
    swatchStyle: "#60a5fa",
  },
  {
    id: "purple",
    title: "Purple",
    price: "Free",
    category: "solid",
    textClass: "text-purple-400",
    swatchStyle: "#c084fc",
  },
  {
    id: "pink",
    title: "Pink",
    price: "Free",
    category: "solid",
    textClass: "text-pink-400",
    swatchStyle: "#f472b6",
  },

  // 5 Custom Gradients
  {
    id: "sunset",
    title: "Sunset",
    price: "Free",
    category: "gradient",
    textClass: "bg-gradient-to-r from-orange-400 via-rose-400 to-pink-500 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #fb923c, #fb7185, #ec4899)",
  },
  {
    id: "aurora",
    title: "Aurora",
    price: "Free",
    category: "gradient",
    textClass: "bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-400 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #34d399, #22d3ee, #818cf8)",
  },
  {
    id: "cyberpunk",
    title: "Cyberpunk",
    price: "Free",
    category: "gradient",
    textClass: "bg-gradient-to-r from-fuchsia-500 via-purple-400 to-cyan-400 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #d946ef, #c084fc, #22d3ee)",
  },
  {
    id: "gold-rush",
    title: "Gold Rush",
    price: "Free",
    category: "gradient",
    textClass: "bg-gradient-to-r from-amber-200 via-yellow-400 to-orange-500 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #fde68a, #facc15, #f97316)",
  },
  {
    id: "crimson-tide",
    title: "Crimson Tide",
    price: "Free",
    category: "gradient",
    textClass: "bg-gradient-to-r from-red-500 via-rose-400 to-amber-300 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #ef4444, #fb7185, #fcd34d)",
  },

  // 2 Animated Gradients
  {
    id: "prism-flow",
    title: "Prism Flow",
    price: "Free",
    category: "animated",
    textClass: "bg-gradient-to-r from-rose-400 via-amber-300 via-emerald-400 via-cyan-400 to-rose-400 bg-clip-text text-transparent animate-name-gradient",
    swatchStyle: "linear-gradient(90deg, #fb7185, #fcd34d, #34d399, #22d3ee)",
  },
  {
    id: "neon-pulse",
    title: "Neon Pulse",
    price: "Free",
    category: "animated",
    textClass: "bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-cyan-400 bg-clip-text text-transparent animate-name-gradient",
    swatchStyle: "linear-gradient(90deg, #22d3ee, #d946ef, #22d3ee)",
  },
  {
    id: "frost",
    title: "Christmas Frost",
    price: "Gift",
    category: "animated",
    textClass: "name-color-frost bg-gradient-to-r from-[#e0f2fe] via-[#7dd3fc] via-[#ffffff] via-[#38bdf8] to-[#e0f2fe] bg-clip-text text-transparent animate-name-gradient",
    swatchStyle: "linear-gradient(90deg, #e0f2fe, #7dd3fc, #ffffff, #38bdf8)",
  },
];

export function getNameColorById(id?: string | null): NameColorOption | undefined {
  if (!id) return undefined;
  return NAME_COLORS.find((c) => c.id === id);
}

export function getNameColorClass(id?: string | null, fallback = "text-white"): string {
  const found = getNameColorById(id);
  return found ? found.textClass : fallback;
}
