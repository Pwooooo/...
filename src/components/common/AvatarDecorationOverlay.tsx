"use client";

import React from "react";
import { getDecorationById } from "@/lib/decorations";

interface AvatarDecorationOverlayProps {
  decorationId?: string | null;
  className?: string;
}

export default function AvatarDecorationOverlay({
  decorationId,
  className = "",
}: AvatarDecorationOverlayProps) {
  const deco = getDecorationById(decorationId);
  if (!deco) return null;

  return (
    <img
      src={deco.src}
      alt={deco.title}
      draggable={false}
      style={{
        position: "absolute",
        left: "50%",
        top: "50%",
        width: `${deco.overlayWidthPct}%`,
        height: `${deco.overlayHeightPct}%`,
        maxWidth: "none",
        maxHeight: "none",
        transform: `translate(-${deco.offsetXPct}%, -${deco.offsetYPct}%)`,
      }}
      className={`object-contain pointer-events-none select-none z-20 ${className}`}
    />
  );
}
