import {
  type ArtStyleId,
  DEFAULT_ART_STYLE,
  isValidArtStyle,
} from "../../utils/setting-utils";
import { createConstructivismScene } from "./art-scenes/constructivism";
import { createNeoclassicismScene } from "./art-scenes/neoclassicism";
import { createRomanticismScene } from "./art-scenes/romanticism";
import { createSpaceScene } from "./art-scenes/space";
import type { SceneRenderer } from "./art-scenes/types";

declare global {
  interface Window {
    __goldDustBgRunning?: boolean;
  }
}

function readCurrentArtStyle(): ArtStyleId {
  const attr = document.documentElement.getAttribute("data-art-style");
  return isValidArtStyle(attr) ? attr : DEFAULT_ART_STYLE;
}

function createSceneForStyle(style: ArtStyleId): SceneRenderer {
  if (style === "neoclassicism") return createNeoclassicismScene();
  if (style === "constructivism") return createConstructivismScene();
  if (style === "romanticism") return createRomanticismScene();
  return createSpaceScene();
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
  let currentStyle: ArtStyleId = readCurrentArtStyle();
  let scene: SceneRenderer = createSceneForStyle(currentStyle);
  let rafId: number | null = null;
  let lastTime = 0;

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

    // 移动端工具栏显隐只改变高度；忽略仅高度变小的 resize，避免背景缩放跳动与重置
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

    const dpr = Math.min(window.devicePixelRatio || 1, mobile ? 1.25 : 2);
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
  };

  const tick = (now: number) => {
    if (document.hidden || reducedMotionQuery.matches) {
      stop();
      return;
    }
    const minFrameInterval = isMobilePerf() ? 33 : 0;
    if (
      minFrameInterval > 0 &&
      lastTime > 0 &&
      now - lastTime < minFrameInterval
    ) {
      rafId = requestAnimationFrame(tick);
      return;
    }
    renderFrame(now, true);
    rafId = requestAnimationFrame(tick);
  };

  const start = () => {
    stop();
    lastTime = 0;
    if (reducedMotionQuery.matches) {
      renderFrame(performance.now(), false);
      return;
    }
    if (!document.hidden) {
      rafId = requestAnimationFrame(tick);
    }
  };

  resize(true);
  renderFrame(performance.now(), false);
  start();

  let resizeTimer: ReturnType<typeof setTimeout> | undefined;
  window.addEventListener("resize", () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (resize(false)) {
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

  let scrollRafId: number | null = null;
  window.addEventListener(
    "scroll",
    () => {
      if (!reducedMotionQuery.matches || document.hidden) return;
      if (scrollRafId !== null) return;
      scrollRafId = requestAnimationFrame(() => {
        scrollRafId = null;
        renderFrame(performance.now(), false);
      });
    },
    { passive: true },
  );

  const styleObserver = new MutationObserver(() => {
    const nextStyle = readCurrentArtStyle();
    if (nextStyle !== currentStyle) {
      currentStyle = nextStyle;
      scene = createSceneForStyle(currentStyle);
      scene.resize(width, height);
      renderFrame(performance.now(), false);
      start();
    }
  });
  styleObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-art-style"],
  });
}
