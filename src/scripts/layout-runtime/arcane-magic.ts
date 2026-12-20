import {
  type ArtStyleId,
  DEFAULT_ART_STYLE,
  isValidArtStyle,
} from "../../utils/setting-utils";
import { drawGlowSprite, getGlowSprite } from "./art-scenes/types";

type LightningSeg = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
};

type FxParticle = {
  style: ArtStyleId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  rgb: string;
  rot: number;
  spin: number;
  tumble: number;
  tumbleSpeed: number;
  gravity: number;
  drag: number;
  shapeKind: number;
};

type ClickRipple = {
  style: ArtStyleId;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRadius: number;
  rot: number;
  spin: number;
  primaryRgb: string;
  accentRgb: string;
  bolts?: LightningSeg[];
};

declare global {
  interface Window {
    __arcaneMagicRunning?: boolean;
  }
}

function readStyle(): ArtStyleId {
  const attr = document.documentElement.getAttribute("data-art-style");
  return isValidArtStyle(attr) ? attr : DEFAULT_ART_STYLE;
}

function getStylePalette(style: ArtStyleId): {
  primaryRgb: string;
  accentRgb: string;
} {
  if (style === "neoclassicism") {
    return { primaryRgb: "248, 232, 194", accentRgb: "208, 174, 112" };
  }
  if (style === "constructivism") {
    return { primaryRgb: "235, 52, 38", accentRgb: "242, 234, 217" };
  }
  if (style === "romanticism") {
    return { primaryRgb: "255, 174, 86", accentRgb: "64, 212, 204" };
  }
  return { primaryRgb: "92, 225, 255", accentRgb: "218, 86, 224" };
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

function generateMicroBolts(count: number): LightningSeg[] {
  const segs: LightningSeg[] = [];
  for (let b = 0; b < count; b++) {
    const baseAngle =
      (b / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.7 - Math.PI * 0.5;
    const totalLen = 20 + Math.random() * 18;
    const steps = 4;
    let px = 0;
    let py = 0;
    for (let i = 1; i <= steps; i++) {
      const dist = (i / steps) * totalLen;
      const jitter = i < steps ? (Math.random() - 0.5) * 10 : 0;
      const nx = Math.cos(baseAngle) * dist - Math.sin(baseAngle) * jitter;
      const ny = Math.sin(baseAngle) * dist + Math.cos(baseAngle) * jitter;
      segs.push({ x0: px, y0: py, x1: nx, y1: ny });
      px = nx;
      py = ny;
    }
  }
  return segs;
}

// 1. 太空艺术：引力透镜多普勒脉冲双环 + 旋动等离子弧
function drawSpaceRipple(ctx: CanvasRenderingContext2D, r: ClickRipple): void {
  const t = r.life / r.maxLife;
  const eased = 1 - (1 - t) ** 3;
  const alpha = (1 - t) * 0.9;
  const radius = 8 + eased * (r.maxRadius - 8);

  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(-0.26);

  // 外层倾斜引力波环（左冰青白 -> 右玫紫多普勒色移）
  ctx.save();
  ctx.scale(1, 0.76);
  const doppler = ctx.createLinearGradient(-radius, 0, radius, 0);
  doppler.addColorStop(0, `rgba(216, 250, 255, ${(alpha * 0.95).toFixed(3)})`);
  doppler.addColorStop(
    0.42,
    `rgba(92, 225, 255, ${(alpha * 0.85).toFixed(3)})`,
  );
  doppler.addColorStop(1, `rgba(214, 92, 255, ${(alpha * 0.88).toFixed(3)})`);
  ctx.strokeStyle = doppler;
  ctx.lineWidth = 1.8 * (1 - t * 0.45);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  // 滞后内环引力回波
  if (t > 0.1) {
    const t2 = Math.min(1, (t - 0.1) / 0.9);
    const r2 = radius * (0.58 + 0.12 * t2);
    ctx.strokeStyle = `rgba(148, 218, 255, ${((1 - t2) * 0.56).toFixed(3)})`;
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, 0, r2, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 三道高速绕旋相对论等离子弧
  for (let i = 0; i < 3; i++) {
    const startA = r.rot + (i / 3) * Math.PI * 2;
    const sweep = 0.55 + (i % 2) * 0.2;
    ctx.strokeStyle =
      i === 1
        ? `rgba(226, 108, 255, ${(alpha * 0.82).toFixed(3)})`
        : `rgba(196, 246, 255, ${(alpha * 0.9).toFixed(3)})`;
    ctx.lineWidth = 2.0 * (1 - t * 0.5);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.84, startA, startA + sweep);
    ctx.stroke();
  }
  ctx.restore();

  // 中心短暂星核亮晕
  const coreAlpha = (1 - t) ** 2 * 0.52;
  const glowSprite = getGlowSprite("arcane-glow:space-core", [
    [0, "rgba(216, 250, 255, 1)"],
    [0.4, "rgba(92, 225, 255, 0.4)"],
    [1, "rgba(92, 225, 255, 0)"],
  ]);
  drawGlowSprite(ctx, glowSprite, 0, 0, radius * 0.46, coreAlpha);

  ctx.restore();
}

// 2. 新古典：维特鲁威双交错方印（八角星刻纹）+ 象牙古铜双环
function drawNeoclassicismRipple(
  ctx: CanvasRenderingContext2D,
  r: ClickRipple,
): void {
  const t = r.life / r.maxLife;
  const eased = 1 - (1 - t) ** 3;
  const alpha = (1 - t) * 0.86;
  const radius = 8 + eased * (r.maxRadius - 8);

  ctx.save();
  ctx.translate(r.x, r.y);
  ctx.rotate(r.rot);

  // 外层象牙石雕细环与内环
  ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.9).toFixed(3)})`;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(${r.accentRgb}, ${(alpha * 0.72).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.82, 0, Math.PI * 2);
  ctx.stroke();

  // 8 道古典罗盘刻度
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.75).toFixed(3)})`;
    ctx.lineWidth = i % 2 === 0 ? 1.2 : 0.8;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.84, Math.sin(a) * radius * 0.84);
    ctx.lineTo(Math.cos(a) * radius * 1.0, Math.sin(a) * radius * 1.0);
    ctx.stroke();
  }

  // 内接双交错正方形（维特鲁威八角星）
  const sq = radius * 0.58;
  ctx.lineWidth = 0.95;
  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.rotate(k * (Math.PI / 4));
    ctx.strokeStyle =
      k === 0
        ? `rgba(${r.primaryRgb}, ${(alpha * 0.8).toFixed(3)})`
        : `rgba(${r.accentRgb}, ${(alpha * 0.72).toFixed(3)})`;
    ctx.strokeRect(-sq, -sq, sq * 2, sq * 2);
    ctx.restore();
  }

  // 中心柔和象牙暖晕
  const glowSprite = getGlowSprite("arcane-glow:neo-core", [
    [0, "rgba(255, 244, 214, 1)"],
    [1, "rgba(208, 174, 112, 0)"],
  ]);
  drawGlowSprite(ctx, glowSprite, 0, 0, radius * 0.48, alpha * 0.34);

  ctx.restore();
}

// 3. 构成主义：零发光哑光版画裁切框 + 赤红套印滑条（纯硬边几何）
function drawConstructivismRipple(
  ctx: CanvasRenderingContext2D,
  r: ClickRipple,
): void {
  const t = r.life / r.maxLife;
  const eased = 1 - (1 - t) ** 4; // 利落干脆的机械弹性
  const alpha = (1 - t) * 0.95;
  const half = 8 + eased * (r.maxRadius * 0.82 - 8);
  const arm = Math.max(6, half * 0.36);

  ctx.save();
  ctx.translate(Math.round(r.x), Math.round(r.y));

  // 四角骨白直角裁切框（┌ ┐ └ ┘）
  ctx.strokeStyle = `rgba(${r.accentRgb}, ${(alpha * 0.95).toFixed(3)})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  // TL
  ctx.moveTo(-half, -half + arm);
  ctx.lineTo(-half, -half);
  ctx.lineTo(-half + arm, -half);
  // TR
  ctx.moveTo(half - arm, -half);
  ctx.lineTo(half, -half);
  ctx.lineTo(half, -half + arm);
  // BL
  ctx.moveTo(-half, half - arm);
  ctx.lineTo(-half, half);
  ctx.lineTo(-half + arm, half);
  // BR
  ctx.moveTo(half - arm, half);
  ctx.lineTo(half, half);
  ctx.lineTo(half, half - arm);
  ctx.stroke();

  // 内层细线方框
  const inner = half * 0.62;
  ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.65).toFixed(3)})`;
  ctx.lineWidth = 0.9;
  ctx.strokeRect(-inner, -inner, inner * 2, inner * 2);

  // 中心套印十字准星 +
  const ch = 6 + (1 - t) * 3;
  ctx.strokeStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.92).toFixed(3)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-ch, 0);
  ctx.lineTo(ch, 0);
  ctx.moveTo(0, -ch);
  ctx.lineTo(0, ch);
  ctx.stroke();

  // 上下边缘反向滑动的赤红哑光色标条
  const barW = Math.max(8, half * 0.48 * (1 - t * 0.35));
  const slide = (eased - 0.5) * half * 0.45;
  ctx.fillStyle = `rgba(${r.primaryRgb}, ${(alpha * 0.92).toFixed(3)})`;
  ctx.fillRect(-barW * 0.5 + slide, -half - 3, barW, 3);
  ctx.fillRect(-barW * 0.5 - slide, half, barW, 3);

  ctx.restore();
}

// 4. 浪漫主义：艾瓦佐夫斯基翠绿/金杏有机水波纹 + 短暂分支微电弧
function drawRomanticismRipple(
  ctx: CanvasRenderingContext2D,
  r: ClickRipple,
): void {
  const t = r.life / r.maxLife;
  const eased = 1 - (1 - t) ** 3;
  const alpha = (1 - t) * 0.88;
  const radius = 8 + eased * (r.maxRadius - 8);

  const traceWobbleRing = (rad: number, phase: number, wob: number) => {
    const segs = 28;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const dr =
        Math.sin(a * 3 + phase) * wob +
        Math.cos(a * 5 - phase * 1.4) * wob * 0.5;
      const px = Math.cos(a) * (rad + dr);
      const py = Math.sin(a) * (rad + dr);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(r.x, r.y);

  // 压扁透视海面波纹（外圈翠绿 -> 延迟内圈熔金）
  ctx.save();
  ctx.scale(1, 0.6);
  traceWobbleRing(radius, t * 4.5, 2.6 * (1 - t * 0.4));
  ctx.strokeStyle = `rgba(${r.accentRgb}, ${(alpha * 0.85).toFixed(3)})`;
  ctx.lineWidth = 1.6 * (1 - t * 0.4);
  ctx.stroke();

  if (t > 0.14) {
    const t2 = Math.min(1, (t - 0.14) / 0.86);
    traceWobbleRing(radius * (0.58 + t2 * 0.12), -t2 * 3.8, 1.8);
    ctx.strokeStyle = `rgba(${r.primaryRgb}, ${((1 - t2) * 0.78).toFixed(3)})`;
    ctx.lineWidth = 1.15;
    ctx.stroke();
  }
  ctx.restore();

  // 点击前 220ms 迸现 2~3 道分叉银紫微电弧
  if (r.bolts && r.life < 220) {
    const bt = 1 - r.life / 220;
    ctx.lineCap = "round";
    for (const [lw, col] of [
      [3.4, `rgba(148, 188, 255, ${(bt * 0.42).toFixed(3)})`],
      [1.25, `rgba(248, 252, 255, ${(bt * 0.94).toFixed(3)})`],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      for (const s of r.bolts) {
        ctx.moveTo(s.x0, s.y0);
        ctx.lineTo(s.x1, s.y1);
      }
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawClickRipple(ctx: CanvasRenderingContext2D, r: ClickRipple): void {
  if (r.style === "neoclassicism") {
    drawNeoclassicismRipple(ctx, r);
  } else if (r.style === "constructivism") {
    drawConstructivismRipple(ctx, r);
  } else if (r.style === "romanticism") {
    drawRomanticismRipple(ctx, r);
  } else {
    drawSpaceRipple(ctx, r);
  }
}

function drawFxParticle(ctx: CanvasRenderingContext2D, p: FxParticle): void {
  const t = p.life / p.maxLife;
  const alpha = (1 - t) * (1 - t);
  const size = p.size * (1 - t * 0.32);

  if (p.style === "constructivism") {
    // 构成主义：绝对零模糊，锐利哑光几何碎片
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    if (p.shapeKind === 0) {
      ctx.fillStyle = `rgba(${p.rgb}, ${(alpha * 0.95).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(0, -size * 1.15);
      ctx.lineTo(size * 1.05, size * 0.85);
      ctx.lineTo(-size * 1.05, size * 0.85);
      ctx.closePath();
      ctx.fill();
    } else if (p.shapeKind === 1) {
      ctx.fillStyle = `rgba(${p.rgb}, ${(alpha * 0.92).toFixed(3)})`;
      ctx.fillRect(-size * 0.8, -size * 0.8, size * 1.6, size * 1.6);
    } else if (p.shapeKind === 2) {
      ctx.strokeStyle = `rgba(${p.rgb}, ${(alpha * 0.88).toFixed(3)})`;
      ctx.lineWidth = 1.25;
      ctx.strokeRect(-size * 0.9, -size * 0.65, size * 1.8, size * 1.3);
    } else {
      const hl = size * 1.05;
      ctx.strokeStyle = `rgba(${p.rgb}, ${(alpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-hl, 0);
      ctx.lineTo(hl, 0);
      ctx.moveTo(0, -hl);
      ctx.lineTo(0, hl);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (p.style === "neoclassicism" && p.shapeKind === 1) {
    // 新古典：3D 翻面闪烁古铜金箔菱片
    const flip = 0.22 + 0.78 * Math.abs(Math.cos(p.tumble));
    const specular = flip > 0.88;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = specular
      ? `rgba(255, 252, 236, ${Math.min(1, alpha * 1.15).toFixed(3)})`
      : `rgba(${p.rgb}, ${(alpha * 0.92).toFixed(3)})`;
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.3);
    ctx.lineTo(size * 0.82 * flip, 0);
    ctx.lineTo(0, size * 1.3);
    ctx.lineTo(-size * 0.82 * flip, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (p.style === "space" && p.shapeKind === 0) {
    // 太空艺术：速度方向拉长的相对论等离子光丝
    const tx = p.x - p.vx * 4.2;
    const ty = p.y - p.vy * 4.2;
    const grad = ctx.createLinearGradient(p.x, p.y, tx, ty);
    grad.addColorStop(0, `rgba(${p.rgb}, ${(alpha * 0.96).toFixed(3)})`);
    grad.addColorStop(1, `rgba(${p.rgb}, 0)`);
    ctx.save();
    ctx.strokeStyle = grad;
    ctx.lineWidth = Math.max(1.0, size * 0.55);
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.shapeKind === 2) {
    drawFourPointStar(
      ctx,
      p.x,
      p.y,
      size * 1.45,
      p.rot,
      `rgba(${p.rgb}, ${(alpha * 0.95).toFixed(3)})`,
    );
    return;
  }

  // 默认柔光微粒 / 水珠火花
  const sprite = getGlowSprite(`arcane-glow:${p.rgb}`, [
    [0, `rgba(${p.rgb}, 1)`],
    [1, `rgba(${p.rgb}, 0)`],
  ]);
  drawGlowSprite(ctx, sprite, p.x, p.y, size * 2.5, alpha * 0.9);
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

  const sparks: FxParticle[] = [];
  const ripples: ClickRipple[] = [];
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
      drawClickRipple(ctx, r);
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const p = sparks[i];
      p.life += dtMs;
      if (p.life >= p.maxLife) {
        sparks.splice(i, 1);
        continue;
      }

      // 太空等离子光丝带轻微向心旋切弯曲
      if (p.style === "space" && p.shapeKind === 0) {
        const turn = 0.032 * dt;
        const cosT = Math.cos(turn);
        const sinT = Math.sin(turn);
        const nvx = p.vx * cosT - p.vy * sinT;
        const nvy = p.vx * sinT + p.vy * cosT;
        p.vx = nvx;
        p.vy = nvy;
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const damp = p.drag ** dt;
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.rot += p.spin * dt;
      p.tumble += p.tumbleSpeed * dt;

      drawFxParticle(ctx, p);
    }

    // 无活跃粒子与涟漪时自动休眠，零空闲 CPU 占用
    if (sparks.length === 0 && ripples.length === 0) {
      stop();
      return;
    }

    rafId = requestAnimationFrame(tick);
  };

  const spawnTapRipple = (x: number, y: number) => {
    const style = readStyle();
    const { primaryRgb, accentRgb } = getStylePalette(style);

    if (style === "space") {
      ripples.push({
        style,
        x,
        y,
        life: 0,
        maxLife: 660,
        maxRadius: 56,
        rot: Math.random() * Math.PI * 2,
        spin: 0.038,
        primaryRgb,
        accentRgb,
      });
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const speed = 1.3 + Math.random() * 1.9;
        sparks.push({
          style,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.78,
          size: 2.0 + Math.random() * 2.2,
          life: 0,
          maxLife: 500 + Math.random() * 260,
          rgb: i % 2 === 0 ? "182, 244, 255" : accentRgb,
          rot: angle,
          spin: 0.04,
          tumble: 0,
          tumbleSpeed: 0,
          gravity: 0,
          drag: 0.968,
          shapeKind: i % 3 === 0 ? 2 : 0,
        });
      }
    } else if (style === "neoclassicism") {
      ripples.push({
        style,
        x,
        y,
        life: 0,
        maxLife: 720,
        maxRadius: 52,
        rot: Math.random() * Math.PI * 0.5,
        spin: 0.012,
        primaryRgb,
        accentRgb,
      });
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        const speed = 0.8 + Math.random() * 1.5;
        const isFoil = i % 2 === 0;
        sparks.push({
          style,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.25,
          size: isFoil ? 2.8 + Math.random() * 2.4 : 1.6 + Math.random() * 1.8,
          life: 0,
          maxLife: 620 + Math.random() * 340,
          rgb: isFoil ? accentRgb : primaryRgb,
          rot: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.1,
          tumble: Math.random() * Math.PI * 2,
          tumbleSpeed: 0.08 + Math.random() * 0.09,
          gravity: -0.01,
          drag: 0.965,
          shapeKind: isFoil ? 1 : 3,
        });
      }
    } else if (style === "constructivism") {
      ripples.push({
        style,
        x,
        y,
        life: 0,
        maxLife: 540,
        maxRadius: 50,
        rot: 0,
        spin: 0,
        primaryRgb,
        accentRgb,
      });
      for (let i = 0; i < 10; i++) {
        const angle = (i / 10) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const speed = 1.6 + Math.random() * 2.2;
        const k = i % 3;
        sparks.push({
          style,
          x,
          y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.6 + Math.random() * 2.2,
          life: 0,
          maxLife: 380 + Math.random() * 200,
          rgb: k === 0 ? primaryRgb : k === 1 ? accentRgb : "132, 142, 156",
          rot: k === 0 ? angle + Math.PI * 0.5 : 0,
          spin: k === 0 ? (Math.random() - 0.5) * 0.12 : 0,
          tumble: 0,
          tumbleSpeed: 0,
          gravity: 0,
          drag: 0.93,
          shapeKind: k,
        });
      }
    } else {
      // 浪漫主义：海浪水波纹 + 短暂分支微电弧 + 抛物线溅射水珠
      ripples.push({
        style,
        x,
        y,
        life: 0,
        maxLife: 700,
        maxRadius: 56,
        rot: 0,
        spin: 0,
        primaryRgb,
        accentRgb,
        bolts: generateMicroBolts(2 + Math.floor(Math.random() * 2)),
      });
      for (let i = 0; i < 11; i++) {
        // 偏向上方扇形飞溅
        const angle = -Math.PI * (0.12 + Math.random() * 0.76);
        const speed = 1.2 + Math.random() * 2.2;
        sparks.push({
          style,
          x,
          y,
          vx: Math.cos(angle) * speed + 0.35,
          vy: Math.sin(angle) * speed,
          size: 1.8 + Math.random() * 2.2,
          life: 0,
          maxLife: 540 + Math.random() * 300,
          rgb: i % 2 === 0 ? primaryRgb : accentRgb,
          rot: 0,
          spin: 0,
          tumble: 0,
          tumbleSpeed: 0,
          gravity: 0.055,
          drag: 0.98,
          shapeKind: 3,
        });
      }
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
      if (dx * dx + dy * dy < 320) return;

      lastMoveX = event.clientX;
      lastMoveY = event.clientY;

      const style = readStyle();
      const { primaryRgb, accentRgb } = getStylePalette(style);

      if (style === "constructivism") {
        // 极简无虚化印刷微方块与十字 +
        const isSquare = Math.random() < 0.62;
        sparks.push({
          style,
          x: event.clientX + (Math.random() - 0.5) * 6,
          y: event.clientY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.25,
          vy: (Math.random() - 0.5) * 0.25,
          size: isSquare
            ? 2.4 + Math.random() * 1.4
            : 2.8 + Math.random() * 1.4,
          life: 0,
          maxLife: 320 + Math.random() * 120,
          rgb: isSquare ? primaryRgb : accentRgb,
          rot: 0,
          spin: 0,
          tumble: 0,
          tumbleSpeed: 0,
          gravity: 0,
          drag: 0.94,
          shapeKind: isSquare ? 1 : 3,
        });
      } else if (style === "neoclassicism") {
        const isFoil = Math.random() < 0.35;
        sparks.push({
          style,
          x: event.clientX + (Math.random() - 0.5) * 8,
          y: event.clientY + (Math.random() - 0.5) * 8,
          vx: (Math.random() - 0.5) * 0.38,
          vy: -(0.16 + Math.random() * 0.35),
          size: isFoil ? 2.4 + Math.random() * 1.8 : 1.6 + Math.random() * 1.6,
          life: 0,
          maxLife: 520 + Math.random() * 320,
          rgb: isFoil ? accentRgb : primaryRgb,
          rot: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.08,
          tumble: Math.random() * Math.PI * 2,
          tumbleSpeed: 0.07 + Math.random() * 0.08,
          gravity: -0.008,
          drag: 0.975,
          shapeKind: isFoil ? 1 : 3,
        });
      } else if (style === "romanticism") {
        // 随海风微斜飘落的银翠雾点与金沫
        const warm = Math.random() < 0.44;
        sparks.push({
          style,
          x: event.clientX + (Math.random() - 0.5) * 8,
          y: event.clientY + (Math.random() - 0.5) * 8,
          vx: 0.45 + Math.random() * 0.45,
          vy: 0.1 + Math.random() * 0.25,
          size: 1.5 + Math.random() * 1.9,
          life: 0,
          maxLife: 460 + Math.random() * 260,
          rgb: warm ? primaryRgb : accentRgb,
          rot: 0,
          spin: 0,
          tumble: 0,
          tumbleSpeed: 0,
          gravity: 0.012,
          drag: 0.985,
          shapeKind: 3,
        });
      } else {
        // 太空艺术：细腻光谱星尘与偶发微星
        const isStar = Math.random() < 0.28;
        const pick = Math.random();
        sparks.push({
          style,
          x: event.clientX + (Math.random() - 0.5) * 10,
          y: event.clientY + (Math.random() - 0.5) * 10,
          vx: (Math.random() - 0.5) * 0.42,
          vy: -(0.14 + Math.random() * 0.34),
          size: isStar ? 2.0 + Math.random() * 1.8 : 1.2 + Math.random() * 1.2,
          life: 0,
          maxLife: 500 + Math.random() * 340,
          rgb:
            pick < 0.4 ? "232, 248, 255" : pick < 0.75 ? primaryRgb : accentRgb,
          rot: Math.random() * Math.PI,
          spin: (Math.random() - 0.5) * 0.06,
          tumble: 0,
          tumbleSpeed: 0,
          gravity: 0,
          drag: 0.98,
          shapeKind: isStar ? 2 : 3,
        });
      }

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
