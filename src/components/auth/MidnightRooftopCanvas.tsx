"use client";

import React, { useEffect, useRef } from "react";

interface Cell {
  phase: number;
  speed: number;
  maxAlpha: number;
}

/**
 * Loads `/entropy-pixel-head.png`, trims any transparent padding (and
 * keys out an opaque white background if present), and returns a crisp
 * offscreen canvas ready for fast pixelated tiling.
 */
function preparePixelHeadSprite(img: HTMLImageElement): HTMLCanvasElement {
  const src = document.createElement("canvas");
  src.width = img.naturalWidth;
  src.height = img.naturalHeight;
  const sctx = src.getContext("2d");
  if (!sctx) return src;

  sctx.drawImage(img, 0, 0);
  const imageData = sctx.getImageData(0, 0, src.width, src.height);
  const { data, width, height } = imageData;

  // Detect if the top-left corner is opaque white so we can strip it cleanly
  const topLeftOpaqueWhite =
    data[3] > 200 && data[0] > 240 && data[1] > 240 && data[2] > 240;

  if (topLeftOpaqueWhite) {
    // Flood-fill from edges to remove only exterior white (keeps the white eyes!)
    const visited = new Uint8Array(width * height);
    const stack: number[] = [];
    const pushIfWhite = (x: number, y: number) => {
      const idx = y * width + x;
      if (visited[idx]) return;
      const p = idx * 4;
      if (data[p + 3] > 200 && data[p] > 235 && data[p + 1] > 235 && data[p + 2] > 235) {
        visited[idx] = 1;
        stack.push(idx);
      }
    };
    for (let x = 0; x < width; x++) {
      pushIfWhite(x, 0);
      pushIfWhite(x, height - 1);
    }
    for (let y = 0; y < height; y++) {
      pushIfWhite(0, y);
      pushIfWhite(width - 1, y);
    }
    while (stack.length > 0) {
      const idx = stack.pop()!;
      data[idx * 4 + 3] = 0;
      const x = idx % width;
      const y = (idx - x) / width;
      if (x > 0) pushIfWhite(x - 1, y);
      if (x < width - 1) pushIfWhite(x + 1, y);
      if (y > 0) pushIfWhite(x, y - 1);
      if (y < height - 1) pushIfWhite(x, y + 1);
    }
    sctx.putImageData(imageData, 0, 0);
  }

  // Find tight bounding box of visible pixels
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return src;

  const trimW = maxX - minX + 1;
  const trimH = maxY - minY + 1;

  // Lift pure-black body slightly into a soft charcoal silhouette so it reads
  // against the #060606 canvas while preserving the lighter grey ears/whiskers & white eyes
  const out = document.createElement("canvas");
  out.width = trimW;
  out.height = trimH;
  const octx = out.getContext("2d");
  if (!octx) return out;
  octx.drawImage(src, minX, minY, trimW, trimH, 0, 0, trimW, trimH);

  const outData = octx.getImageData(0, 0, trimW, trimH);
  const od = outData.data;
  for (let i = 0; i < od.length; i += 4) {
    if (od[i + 3] > 20) {
      // Gently remap luminance from [0..255] -> [55..245]
      const luma = 0.299 * od[i] + 0.587 * od[i + 1] + 0.114 * od[i + 2];
      const v = Math.round(55 + (luma / 255) * 190);
      od[i] = v;
      od[i + 1] = v;
      od[i + 2] = v;
    }
  }
  octx.putImageData(outData, 0, 0);

  return out;
}

export default function MidnightRooftopCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const HEAD_W = 46;
    const COL_SPACING = 60;
    const ROW_SPACING = 50;

    let headH = 38;
    let sprite: HTMLCanvasElement | null = null;
    let cols = 0;
    let rows = 0;
    let cells: Cell[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let disposed = false;

    const buildGrid = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = false;

      cols = Math.ceil(w / COL_SPACING) + 2;
      rows = Math.ceil(h / ROW_SPACING) + 2;
      cells = Array.from({ length: cols * rows }, () => ({
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.7,
        maxAlpha: 0.08 + Math.random() * 0.14,
      }));
    };

    buildGrid();
    window.addEventListener("resize", buildGrid);

    // Load the user's custom pixel head asset
    const img = new Image();
    img.src = "/entropy-pixel-head.png";
    img.onload = () => {
      if (disposed) return;
      sprite = preparePixelHeadSprite(img);
      if (sprite.width > 0) {
        headH = Math.round(HEAD_W * (sprite.height / sprite.width));
      }
    };

    let mouseX = -9999;
    let mouseY = -9999;
    const onMove = (e: MouseEvent) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
    };
    const onLeave = () => {
      mouseX = -9999;
      mouseY = -9999;
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseleave", onLeave);

    let rafId = 0;
    let last = performance.now();
    let t = 0;

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      t += dt;

      const w = window.innerWidth;
      const h = window.innerHeight;

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#060606";
      ctx.fillRect(0, 0, w, h);

      if (sprite) {
        ctx.imageSmoothingEnabled = false;
        for (let r = 0; r < rows; r++) {
          const cy = r * ROW_SPACING;
          const rowOffset = (r % 2) * (COL_SPACING / 2);
          for (let c = 0; c < cols; c++) {
            const cx = c * COL_SPACING + rowOffset - COL_SPACING / 2;
            const cell = cells[r * cols + c];

            // Gentle shimmering opacity from very faint to softly lit
            const wave = Math.sin(t * cell.speed + cell.phase) * 0.5 + 0.5;
            let alpha = 0.04 + wave * wave * cell.maxAlpha;

            // Subtle wake glow near the cursor
            const dx = cx - mouseX;
            const dy = cy - mouseY;
            const dist = Math.sqrt(dx * dx + dy * dy);
            if (dist < 190) {
              const boost = 1 - dist / 190;
              alpha += boost * boost * 0.28;
            }

            ctx.globalAlpha = Math.min(0.65, alpha);
            ctx.drawImage(
              sprite,
              Math.round(cx - HEAD_W / 2),
              Math.round(cy - headH / 2),
              HEAD_W,
              headH
            );
          }
        }
        ctx.globalAlpha = 1;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", buildGrid);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 h-full w-full"
    />
  );
}
