import { createConstructivismScene } from "./art-scenes/constructivism";
import type { SceneRenderer } from "./art-scenes/types";

declare global {
  interface Window {
    __goldDustBgRunning?: boolean;
  }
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
  const coarsePointerQuery = window.matchMedia("(pointer: coarse)");
  const isMobilePerf = () =>
    coarsePointerQuery.matches || window.innerWidth < 768;

  let width = 0;
  let height = 0;
  const scene: SceneRenderer = createConstructivismScene();
  let rafId: number | null = null;
  let lastTime = 0;
  let activeUntil = performance.now() + 1500;

  const bumpActivity = (durationMs = 1400) => {
    activeUntil = Math.max(activeUntil, performance.now() + durationMs);
  };

  const resize = (force = false): boolean => {
    const mobile = isMobilePerf();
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
      mobile &&
      Math.abs(nextW - width) < 2 &&
      nextH <= height + 4
    ) {
      return false;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
    width = nextW;
    height = nextH;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    scene.resize(width, height);
    return true;
  };

  const renderFrame = (now: number, advance: boolean) => {
    const dt = lastTime > 0 ? Math.min((now - lastTime) / 16.667, 3) : 1;
    lastTime = now;

    ctx.clearRect(0, 0, width, height);
    scene.render(ctx, width, height, now, dt, advance);
  };

  const stop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    canvas.dataset.bgState = "idle";
  };

  const tick = (now: number) => {
    if (document.hidden || reducedMotionQuery.matches) {
      stop();
      return;
    }
    const isMusicPlaying =
      document.documentElement.getAttribute("data-music-playing") === "true";
    const isReadingDim =
      document.documentElement.getAttribute("data-reading-dim") === "true" ||
      document.body.classList.contains("is-post-page");
    if (
      !isMusicPlaying &&
      now >= activeUntil &&
      (scene.isSettled?.() ?? true)
    ) {
      stop();
      return;
    }
    const minFrameInterval =
      now < activeUntil
        ? isMobilePerf()
          ? 33
          : 40
        : isMusicPlaying
          ? isMobilePerf() || isReadingDim
            ? 50
            : 40
          : isMobilePerf() || isReadingDim
            ? 84
            : 66;
    if (lastTime > 0 && now - lastTime < minFrameInterval) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    renderFrame(now, true);
    rafId = requestAnimationFrame(tick);
  };

  let initialized = false;
  let prewarmTimerId: number | null = null;
  let idleCallbackId: number | null = null;
  const finishBoot = () => {
    if (prewarmTimerId !== null) {
      window.clearTimeout(prewarmTimerId);
      prewarmTimerId = null;
    }
    renderFrame(performance.now(), false);
    start(true);
  };

  const runPrewarmSlice = () => {
    prewarmTimerId = null;
    if (document.hidden) {
      initialized = false;
      return;
    }
    const mobile = isMobilePerf();
    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1 : 1.5);
    if (scene.prewarmStep && scene.prewarmStep(width, height, dpr)) {
      prewarmTimerId = window.setTimeout(runPrewarmSlice, mobile ? 16 : 0);
      return;
    }
    finishBoot();
  };

  const boot = (immediate = false) => {
    if (idleCallbackId !== null && "cancelIdleCallback" in window) {
      window.cancelIdleCallback(idleCallbackId);
      idleCallbackId = null;
    }
    if (initialized) {
      if (immediate && prewarmTimerId !== null) {
        finishBoot();
      }
      return;
    }
    initialized = true;
    resize(true);
    if (immediate || !scene.prewarmStep || reducedMotionQuery.matches) {
      finishBoot();
      return;
    }
    prewarmTimerId = window.setTimeout(runPrewarmSlice, 0);
  };

  const wake = (durationMs = 1400) => {
    bumpActivity(durationMs);
    if (document.hidden) return;
    if (!initialized || prewarmTimerId !== null) {
      boot(true);
      return;
    }
    if (reducedMotionQuery.matches) {
      renderFrame(performance.now(), false);
      canvas.dataset.bgState = "idle";
      return;
    }
    if (rafId === null) {
      lastTime = 0;
      canvas.dataset.bgState = "running";
      rafId = requestAnimationFrame(tick);
    }
  };

  const start = (keepLastTime = false) => {
    stop();
    if (!keepLastTime) lastTime = 0;
    const isMusicPlaying =
      document.documentElement.getAttribute("data-music-playing") === "true";
    if (
      reducedMotionQuery.matches ||
      document.hidden ||
      (isMobilePerf() && !isMusicPlaying)
    ) {
      if (reducedMotionQuery.matches) {
        renderFrame(performance.now(), false);
      }
      canvas.dataset.bgState = "idle";
      return;
    }
    bumpActivity(1500);
    canvas.dataset.bgState = "running";
    rafId = requestAnimationFrame(tick);
  };

  const scheduleInitialBoot = () => {
    const mobile = isMobilePerf();
    if (typeof window.requestIdleCallback === "function") {
      idleCallbackId = window.requestIdleCallback(
        () => {
          idleCallbackId = null;
          boot(false);
        },
        { timeout: mobile ? 1000 : 220 },
      );
    } else {
      window.setTimeout(() => boot(false), mobile ? 320 : 60);
    }
  };

  if (isMobilePerf() && document.readyState !== "complete") {
    window.addEventListener("load", scheduleInitialBoot, { once: true });
  } else {
    requestAnimationFrame(scheduleInitialBoot);
  }

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (!initialized) {
        if (!document.hidden) boot();
        return;
      }
      if (resize(false)) {
        renderFrame(performance.now(), false);
        wake(1000);
      }
    }, 180);
  });

  document.addEventListener("astro:after-swap", () => {
    wake(1600);
  });

  document.addEventListener("astro:page-load", () => {
    if (!initialized) return;
    wake(1600);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      stop();
    } else if (!initialized) {
      boot();
    } else {
      start();
    }
  });

  reducedMotionQuery.addEventListener("change", () => {
    if (!initialized) {
      if (!document.hidden) boot();
      return;
    }
    start();
  });

  let lastPtrX = 0;
  let lastPtrY = 0;
  window.addEventListener(
    "pointermove",
    (event) => {
      if (isMobilePerf() || reducedMotionQuery.matches) return;
      if (Math.hypot(event.clientX - lastPtrX, event.clientY - lastPtrY) < 16) {
        return;
      }
      lastPtrX = event.clientX;
      lastPtrY = event.clientY;
      wake(600);
    },
    { passive: true },
  );

  let scrollRafId: number | null = null;
  window.addEventListener(
    "scroll",
    () => {
      wake(1400);
      if (!reducedMotionQuery.matches || document.hidden) return;
      if (scrollRafId !== null) return;
      scrollRafId = requestAnimationFrame(() => {
        scrollRafId = null;
        if (!initialized) {
          boot();
          return;
        }
        renderFrame(performance.now(), false);
      });
    },
    { passive: true },
  );

  // 炭灰夜版 ↔ 骨白海报昼版切换或音乐播放状态变化时立即响应
  const themeObserver = new MutationObserver(() => {
    if (!document.hidden && !initialized) {
      boot();
      return;
    }
    wake(1400);
    if (!document.hidden) {
      renderFrame(performance.now(), !reducedMotionQuery.matches);
    }
  });
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "data-music-playing"],
  });
}
