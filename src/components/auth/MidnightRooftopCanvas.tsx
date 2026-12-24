"use client";

import React, { useEffect, useRef } from "react";

interface Cell {
  phase: number;
  speed: number;
  maxBoost: number;
}

export default function MidnightRooftopCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const CELL = 22;
    const GAP = 2;

    let cols = 0;
    let rows = 0;
    let cells: Cell[] = [];
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const buildGrid = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      cols = Math.ceil(w / CELL) + 1;
      rows = Math.ceil(h / CELL) + 1;
      cells = Array.from({ length: cols * rows }, () => ({
        phase: Math.random() * Math.PI * 2,
        speed: 0.35 + Math.random() * 0.75,
        maxBoost: 0.04 + Math.random() * 0.09,
      }));
    };

    buildGrid();
    window.addEventListener("resize", buildGrid);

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

      ctx.fillStyle = "#060606";
      ctx.fillRect(0, 0, w, h);

      const drawSize = CELL - GAP;

      for (let r = 0; r < rows; r++) {
        const y = r * CELL;
        for (let c = 0; c < cols; c++) {
          const x = c * CELL;
          const cell = cells[r * cols + c];

          // Gentle breathing pulse from deep black toward soft dark white
          const wave = Math.sin(t * cell.speed + cell.phase) * 0.5 + 0.5;
          let lum = 10 + wave * wave * (cell.maxBoost * 255);

          // Subtle luminous wake around the cursor
          const dx = x + drawSize / 2 - mouseX;
          const dy = y + drawSize / 2 - mouseY;
          const dist = Math.sqrt(dx * dx + dy * dy);
          if (dist < 170) {
            const boost = (1 - dist / 170);
            lum += boost * boost * 36;
          }

          const v = Math.min(255, Math.round(lum));
          ctx.fillStyle = `rgb(${v},${v},${v})`;
          ctx.fillRect(x, y, drawSize, drawSize);
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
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
