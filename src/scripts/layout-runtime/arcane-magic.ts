// 纯构成主义活版压印点击特效（零扩散、零碎片、零发光、零鼠标拖尾）
type PressStamp = {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  primaryRgb: string;
  accentRgb: string;
};

declare global {
  interface Window {
    __arcaneMagicRunning?: boolean;
  }
}

function getPressPalette(): {
  primaryRgb: string;
  accentRgb: string;
} {
  const isDay =
    typeof document !== "undefined" &&
    document.documentElement.getAttribute("data-theme") === "day";
  if (isDay) {
    return { primaryRgb: "200, 40, 28", accentRgb: "21, 19, 19" };
  }
  return { primaryRgb: "235, 52, 38", accentRgb: "242, 234, 217" };
}

function drawPressStamp(ctx: CanvasRenderingContext2D, r: PressStamp): void {
  const t = r.life / r.maxLife;
  const alpha = (1 - t) * (1 - t * 0.35);
  const press = Math.sin(Math.min(1, t * 2.2) * Math.PI) * 1.2;
  const half = 9 - press;
  const arm = 4.5;

  ctx.save();
  ctx.translate(Math.round(r.x), Math.round(r.y));

  ctx.fillStyle = `rgba(${r.accentRgb}, ${(alpha * 0.085).toFixed(3)})`;
  ctx.fillRect(-half, -half, half * 2, half * 2);

  ctx.strokeStyle = `rgba(${r.accentRgb}, ${(alpha * 0.65).toFixed(3)})`;
  ctx.lineWidth = 0.85;
  ctx.strokeRect(-half, -half, half * 2, half * 2);

  ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.96).toFixed(3)})`;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(-half - 2, -half + arm - 2);
  ctx.lineTo(-half - 2, -half - 2);
  ctx.lineTo(-half + arm - 2, -half - 2);
  ctx.moveTo(half + 2 - arm, half + 2);
  ctx.lineTo(half + 2, half + 2);
  ctx.lineTo(half + 2, half + 2 - arm);
  ctx.stroke();

  ctx.strokeStyle = `rgba(${r.accentRgb}, ${(alpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(half + 2 - arm, -half - 2);
  ctx.lineTo(half + 2, -half - 2);
  ctx.lineTo(half + 2, -half + arm - 2);
  ctx.moveTo(-half - 2, half + 2 - arm);
  ctx.lineTo(-half - 2, half + 2);
  ctx.lineTo(-half - 2 + arm, half + 2);
  ctx.stroke();

  ctx.fillStyle = `rgba(${r.primaryRgb}, ${alpha.toFixed(3)})`;
  ctx.fillRect(-1.25, -1.25, 2.5, 2.5);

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

  const stamps: PressStamp[] = [];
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

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (now: number) => {
    if (document.hidden || reducedMotionQuery.matches) {
      stamps.length = 0;
      ctx.clearRect(0, 0, width, height);
      stop();
      return;
    }

    const dtMs = lastTime > 0 ? Math.min(now - lastTime, 40) : 16.67;
    lastTime = now;

    ctx.clearRect(0, 0, width, height);

    for (let i = stamps.length - 1; i >= 0; i--) {
      const r = stamps[i];
      r.life += dtMs;
      if (r.life >= r.maxLife) {
        stamps.splice(i, 1);
        continue;
      }
      drawPressStamp(ctx, r);
    }

    if (stamps.length === 0) {
      stop();
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const ensureRunning = () => {
    if (rafId !== null || document.hidden || reducedMotionQuery.matches) return;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  };

  const spawnStamp = (x: number, y: number) => {
    const { primaryRgb, accentRgb } = getPressPalette();
    stamps.push({
      x,
      y,
      life: 0,
      maxLife: 280,
      primaryRgb,
      accentRgb,
    });
    if (stamps.length > 6) {
      stamps.splice(0, stamps.length - 6);
    }
    ensureRunning();
  };

  resize(true);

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
      spawnStamp(event.clientX, event.clientY);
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
      if (dx * dx + dy * dy < 144 && elapsed < 360) {
        spawnStamp(event.clientX, event.clientY);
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
      stamps.length = 0;
      ctx.clearRect(0, 0, width, height);
      stop();
    }
  });
}
