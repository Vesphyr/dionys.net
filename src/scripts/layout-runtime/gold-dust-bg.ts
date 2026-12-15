type DustParticle = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
  isAccent: boolean;
  trail: number;
};

declare global {
  interface Window {
    __goldDustBgRunning?: boolean;
  }
}

const GOLD_RGB = "234, 198, 122";

function getAccentRgbForHue(hue: number): string {
  if (hue === 272) return "142, 168, 240";
  if (hue === 335) return "224, 146, 204";
  return "232, 132, 108";
}

function readCurrentArtStyle(): string {
  return document.documentElement.getAttribute("data-art-style") || "gothic";
}

function getBaseDustRgbForStyle(style: string): string {
  if (style === "gothic") return "218, 200, 168";
  if (style === "baroque") return "242, 198, 106";
  if (style === "romanticism") return "230, 184, 128";
  if (style === "art-nouveau") return "228, 196, 118";
  return GOLD_RGB;
}

function readCurrentHue(): number {
  const raw = document.documentElement.style.getPropertyValue("--hue").trim();
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : 32;
}

export function initGoldDustBackground(): void {
  if (typeof window === "undefined" || window.__goldDustBgRunning) return;

  const canvas = document.getElementById("bg-gold-dust");
  if (!(canvas instanceof HTMLCanvasElement)) return;

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  window.__goldDustBgRunning = true;

  const reducedMotionQuery = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  );

  let width = 0;
  let height = 0;
  let particles: DustParticle[] = [];
  let rafId: number | null = null;
  let lastTime = 0;

  const createParticles = (w: number, h: number): DustParticle[] => {
    const count = w < 768 ? 36 : 74;
    let seed = 42;
    const rand = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    return Array.from({ length: count }, (_, i) => ({
      x: rand() * w,
      y: rand() * h,
      r: 0.9 + rand() * 2.2,
      vx: 0.14 + rand() * 0.26,
      vy: -(0.18 + rand() * 0.4),
      alpha: 0.22 + rand() * 0.5,
      phase: rand() * Math.PI * 2,
      isAccent: i % 4 === 0,
      trail: 8 + rand() * 16,
    }));
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    particles = createParticles(width, height);
  };

  const renderFrame = (now: number, advance: boolean) => {
    const dt = lastTime > 0 ? Math.min((now - lastTime) / 16.667, 2.5) : 1;
    lastTime = now;

    const style = readCurrentArtStyle();
    if (style === "song") {
      ctx.clearRect(0, 0, width, height);
      return;
    }

    const baseRgb = getBaseDustRgbForStyle(style);
    const accentRgb = getAccentRgbForHue(readCurrentHue());
    ctx.clearRect(0, 0, width, height);

    for (const p of particles) {
      if (advance) {
        p.x = (p.x + p.vx * dt + width) % width;
        p.y = (p.y + p.vy * dt + height) % height;
      }

      const pulse = 0.65 + 0.35 * Math.sin(now * 0.0012 + p.phase);
      const a = p.alpha * pulse;
      const rgb = p.isAccent ? accentRgb : baseRgb;

      const tx = p.x - p.vx * p.trail * 2.2;
      const ty = p.y - p.vy * p.trail * 2.2;
      const grad = ctx.createLinearGradient(p.x, p.y, tx, ty);
      grad.addColorStop(0, `rgba(${rgb}, ${(a * 0.68).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = p.r * 0.85;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();

      const radius = p.r * 4.4;
      const halo = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, radius);
      halo.addColorStop(0, `rgba(${rgb}, ${a.toFixed(3)})`);
      halo.addColorStop(0.35, `rgba(${rgb}, ${(a * 0.34).toFixed(3)})`);
      halo.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const tick = (now: number) => {
    if (
      document.hidden ||
      reducedMotionQuery.matches ||
      readCurrentArtStyle() === "song"
    ) {
      if (readCurrentArtStyle() === "song") {
        ctx.clearRect(0, 0, width, height);
      }
      stop();
      return;
    }
    renderFrame(now, true);
    rafId = requestAnimationFrame(tick);
  };

  const start = () => {
    stop();
    lastTime = 0;
    if (readCurrentArtStyle() === "song") {
      ctx.clearRect(0, 0, width, height);
      return;
    }
    if (reducedMotionQuery.matches) {
      renderFrame(performance.now(), false);
      return;
    }
    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  };

  resize();
  start();

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      resize();
      if (reducedMotionQuery.matches) {
        renderFrame(performance.now(), false);
      }
    }, 180);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
    } else {
      start();
    }
  });

  reducedMotionQuery.addEventListener("change", () => {
    start();
  });

  const styleObserver = new MutationObserver(() => {
    start();
  });
  styleObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-art-style"],
  });
}
