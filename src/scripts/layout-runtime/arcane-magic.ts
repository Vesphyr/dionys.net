import type { ArtStyleId } from "../../utils/setting-utils";

type SpellSpark = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rgb: string;
  star: boolean;
  rot: number;
  spin: number;
};

type RuneRipple = {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  rot: number;
  spin: number;
  primaryRgb: string;
  accentRgb: string;
};

declare global {
  interface Window {
    __arcaneMagicRunning?: boolean;
  }
}

function readStyle(): ArtStyleId {
  const attr = document.documentElement.getAttribute("data-art-style");
  if (
    attr === "baroque" ||
    attr === "romanticism" ||
    attr === "art-nouveau" ||
    attr === "gothic"
  ) {
    return attr;
  }
  return "gothic";
}

function getMagicPalette(style: ArtStyleId): {
  primaryRgb: string;
  accentRgb: string;
} {
  if (style === "baroque") {
    return { primaryRgb: "252, 214, 120", accentRgb: "238, 126, 86" };
  }
  if (style === "romanticism") {
    return { primaryRgb: "248, 206, 138", accentRgb: "148, 198, 250" };
  }
  if (style === "art-nouveau") {
    return { primaryRgb: "244, 214, 128", accentRgb: "112, 224, 178" };
  }
  return { primaryRgb: "242, 222, 184", accentRgb: "234, 108, 148" };
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rot: number,
  fill: string,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r : r * 0.24;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawRuneRipple(ctx: CanvasRenderingContext2D, r: RuneRipple): void {
  const t = r.life / r.maxLife;
  const eased = 1 - (1 - t) ** 3;
  const alpha = (1 - t) * 0.85;
  const radius = 8 + eased * (r.maxRadius - 8);

  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);

  // 外层微光法阵环
  ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.92).toFixed(3)})`;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 内层细环
  ctx.strokeStyle = `rgba(${r.accentRgb}, ${(alpha * 0.72).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.78, 0, Math.PI * 2);
  ctx.stroke();

  // 12 道星象刻度
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r0 = radius * 0.8;
    const r1 = radius * 0.98;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // 内接六芒星秘印（两个交错等边三角形）
  ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.7).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  for (let offset = 0; offset < 2; offset++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + offset * (Math.PI / 3);
      const px = Math.cos(a) * radius * 0.76;
      const py = Math.sin(a) * radius * 0.76;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // 中心闪耀星辉
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 0.55);
  glow.addColorStop(0, `rgba(${r.accentRgb}, ${(alpha * 0.35).toFixed(3)})`);
  glow.addColorStop(1, `rgba(${r.accentRgb}, 0)`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.55, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function initArcaneMagic(): void {
  if (typeof window === "undefined" || window.__arcaneMagicRunning) return;

  const canvas = document.getElementById("arcane-fx");
  if (!(canvas instanceof HTMLCanvasElement)) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  window.__arcaneMagicRunning = true;

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );
  const finePointerQuery = window.matchMedia("(pointer: fine)");

  let width = 0;
  let height = 0;
  let rafId: number | null = null;
  let lastTime = 0;
  let lastMoveX = -999;
  let lastMoveY = -999;

  const sparks: SpellSpark[] = [];
  const ripples: RuneRipple[] = [];
  let touchStart: { id: number; x: number; y: number; time: number } | null =
    null;

  const resize = (force = false) => {
    const isMobile = !finePointerQuery.matches || window.innerWidth < 768;
    const nextW = Math.max(
      Math.round(canvas.clientWidth || 0),
      window.innerWidth,
    );
    const nextH = Math.max(
      Math.round(canvas.clientHeight || 0),
      window.innerHeight,
    );

    if (
      !force &&
      width > 0 &&
      height > 0 &&
      isMobile &&
      Math.abs(nextW - width) < 2 &&
      nextH <= height + 4
    ) {
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    width = nextW;
    height = nextH;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const ensureRunning = () => {
    if (rafId !== null || document.hidden || reducedMotionQuery.matches) return;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (now: number) => {
    if (document.hidden || reducedMotionQuery.matches) {
      sparks.length = 0;
      ripples.length = 0;
      ctx.clearRect(0, 0, width, height);
      stop();
      return;
    }

    const dtMs = lastTime > 0 ? Math.min(now - lastTime, 40) : 16.67;
    const dt = dtMs / 16.67;
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.life += dtMs;
      r.rot += r.spin * dt;
      if (r.life >= r.maxLife) {
        ripples.splice(i, 1);
        continue;
      }
      drawRuneRipple(ctx, r);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dtMs;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.975;
      s.vy = s.vy * 0.975 - 0.015 * dt;
      s.rot += s.spin * dt;

      const t = s.life / s.maxLife;
      const alpha = (1 - t) * (1 - t);
      const size = s.size * (1 - t * 0.38);

      if (s.star) {
        drawFourPointStar(
          ctx,
          s.x,
          s.y,
          size * 1.45,
          s.rot,
          `rgba(${s.rgb}, ${(alpha * 0.95).toFixed(3)})`,
        );
      } else {
        const g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, size * 2.6);
        g.addColorStop(0, `rgba(${s.rgb}, ${(alpha * 0.9).toFixed(3)})`);
        g.addColorStop(1, `rgba(${s.rgb}, 0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(s.x, s.y, size * 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 无活跃魔法粒子与法阵时自动休眠，零空闲 CPU 占用
    if (sparks.length === 0 && ripples.length === 0) {
      stop();
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const spawnTapRipple = (x: number, y: number) => {
    const { primaryRgb, accentRgb } = getMagicPalette(readStyle());

    ripples.push({
      x,
      y,
      life: 0,
      maxLife: 680,
      maxRadius: 48,
      rot: Math.random() * Math.PI,
      spin: 0.022,
      primaryRgb,
      accentRgb,
    });

    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 1.0 + Math.random() * 1.9;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 2.2 + Math.random() * 2.8,
        life: 0,
        maxLife: 520 + Math.random() * 320,
        rgb: i % 2 === 0 ? primaryRgb : accentRgb,
        star: i % 2 === 0,
        rot: angle,
        spin: (Math.random() - 0.5) * 0.12,
      });
    }

    if (ripples.length > 6) {
      ripples.splice(0, ripples.length - 6);
    }
    ensureRunning();
  };

  resize(true);

  window.addEventListener(
    "pointermove",
    (event) => {
      if (reducedMotionQuery.matches || !finePointerQuery.matches) return;
      const dx = event.clientX - lastMoveX;
      const dy = event.clientY - lastMoveY;
      if (dx * dx + dy * dy < 340) return;

      lastMoveX = event.clientX;
      lastMoveY = event.clientY;

      const { primaryRgb, accentRgb } = getMagicPalette(readStyle());
      const useAccent = Math.random() < 0.42;

      sparks.push({
        x: event.clientX + (Math.random() - 0.5) * 8,
        y: event.clientY + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 0.55,
        vy: -(0.2 + Math.random() * 0.5),
        size: 1.8 + Math.random() * 2.6,
        life: 0,
        maxLife: 480 + Math.random() * 340,
        rgb: useAccent ? accentRgb : primaryRgb,
        star: Math.random() < 0.58,
        rot: Math.random() * Math.PI,
        spin: (Math.random() - 0.5) * 0.08,
      });

      if (sparks.length > 90) {
        sparks.splice(0, sparks.length - 90);
      }
      ensureRunning();
    },
    { passive: true },
  );

  window.addEventListener(
    "pointerdown",
    (event) => {
      if (reducedMotionQuery.matches) return;
      if (event.pointerType === "touch") {
        touchStart = {
          id: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          time: performance.now(),
        };
        return;
      }
      spawnTapRipple(event.clientX, event.clientY);
    },
    { passive: true },
  );

  window.addEventListener(
    "pointerup",
    (event) => {
      if (!touchStart || event.pointerId !== touchStart.id) return;
      const dx = event.clientX - touchStart.x;
      const dy = event.clientY - touchStart.y;
      const elapsed = performance.now() - touchStart.time;
      touchStart = null;
      if (reducedMotionQuery.matches) return;
      if (Math.hypot(dx, dy) < 10 && elapsed < 350) {
        spawnTapRipple(event.clientX, event.clientY);
      }
    },
    { passive: true },
  );

  window.addEventListener(
    "pointercancel",
    () => {
      touchStart = null;
    },
    { passive: true },
  );

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => resize(false), 180);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
    } else if (sparks.length > 0 || ripples.length > 0) {
      ensureRunning();
    }
  });
}
