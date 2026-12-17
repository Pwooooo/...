export interface NameColorOption {
  id: string;
  title: string;
  price: string;
  textClass: string;
  swatchStyle: string;
}

export const NAME_COLORS: NameColorOption[] = [
  {
    id: "crimson",
    title: "Crimson",
    price: "Free",
    textClass: "text-red-400",
    swatchStyle: "#f87171",
  },
  {
    id: "sunset",
    title: "Sunset",
    price: "Free",
    textClass: "bg-gradient-to-r from-orange-400 via-rose-400 to-pink-500 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #fb923c, #fb7185, #ec4899)",
  },
  {
    id: "amber-gold",
    title: "Amber Gold",
    price: "Free",
    textClass: "text-amber-400",
    swatchStyle: "#fbbf24",
  },
  {
    id: "emerald",
    title: "Emerald",
    price: "Free",
    textClass: "text-emerald-400",
    swatchStyle: "#34d399",
  },
  {
    id: "arctic-cyan",
    title: "Arctic Cyan",
    price: "Free",
    textClass: "text-cyan-400",
    swatchStyle: "#22d3ee",
  },
  {
    id: "cobalt",
    title: "Cobalt",
    price: "Free",
    textClass: "text-blue-400",
    swatchStyle: "#60a5fa",
  },
  {
    id: "violet",
    title: "Violet",
    price: "Free",
    textClass: "text-violet-400",
    swatchStyle: "#a78bfa",
  },
  {
    id: "aurora",
    title: "Aurora",
    price: "Free",
    textClass: "bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-400 bg-clip-text text-transparent",
    swatchStyle: "linear-gradient(90deg, #34d399, #22d3ee, #818cf8)",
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
