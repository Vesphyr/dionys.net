import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

type ConstructPalette = {
  vermilion: string;
  vermilionHi: string;
  vermilionLo: string;
  line: string;
  steel: string;
  shadow: string;
  shadowAlpha: number;
  slabShadowAlpha: number;
  collarFill: string;
  subBeamFill: string;
  subBeamStroke: string;
  wedgeAlphaDesktop: number;
  wedgeAlphaMobile: number;
  rayLightAlpha: number;
  arcLightAlphaScale: number;
  frameLineAlpha: number;
  topLineAlpha: number;
  cornerAlpha: number;
  stayAlpha: number;
};

// 构成主义 A0（弗拉基米尔·塔特林《第三国际纪念碑》精细工程图纸版，支持炭灰夜版 / 骨白海报昼版无缝切换）：
// 双层宽幅螺旋桁架钢带 + 交叉斜撑编织网壳 + 三弦倾斜中轴核心 + 8 道双翼缘椭圆环梁
// + 精细幕墙分格的四大悬吊几何舱室（立方体会议厅 / 金字塔执委会 / 圆柱新闻中心 / 半球无线电穹顶）
// + 未来主义塔尖偶极天线与旋转广播节点（1 道极淡红楔 + 5 条放射力线 + 5 道断续无线电波弧，移动端 3）
// + 左侧竖向滚动联动游标标尺 + 极简外框与四角套印标
// 零发光、零位图、纯构成主义四色
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "232, 54, 37", // #E83625
  vermilionHi: "246, 98, 82",
  vermilionLo: "168, 30, 18",
  line: "239, 229, 208", // #EFE5D0 骨白排线
  steel: "108, 118, 132", // #6C7684 钢灰桁架
  shadow: "8, 7, 7",
  shadowAlpha: 0.7,
  slabShadowAlpha: 0.88,
  collarFill: "rgba(18, 16, 16, 0.96)",
  subBeamFill: "24, 22, 22",
  subBeamStroke: "232, 54, 37",
  wedgeAlphaDesktop: 0.055,
  wedgeAlphaMobile: 0.032,
  rayLightAlpha: 0.12,
  arcLightAlphaScale: 1,
  frameLineAlpha: 0.22,
  topLineAlpha: 0.14,
  cornerAlpha: 0.52,
  stayAlpha: 0.24,
};

const DAY_PALETTE: ConstructPalette = {
  vermilion: "200, 40, 28", // #C8281C 活版朱红
  vermilionHi: "226, 67, 54", // #E24336
  vermilionLo: "150, 27, 18", // #961B12
  line: "21, 19, 19", // #151313 炭墨排线
  steel: "74, 83, 96", // #4A5360 深钢灰桁架
  shadow: "21, 19, 19",
  shadowAlpha: 0.22,
  slabShadowAlpha: 0.22,
  collarFill: "rgba(245, 237, 224, 0.96)",
  subBeamFill: "21, 19, 19",
  subBeamStroke: "200, 40, 28",
  wedgeAlphaDesktop: 0.05,
  wedgeAlphaMobile: 0.03,
  rayLightAlpha: 0.15,
  arcLightAlphaScale: 1.05,
  frameLineAlpha: 0.24,
  topLineAlpha: 0.16,
  cornerAlpha: 0.62,
  stayAlpha: 0.22,
};

function readPalette(): ConstructPalette {
  if (typeof document === "undefined") return NIGHT_PALETTE;
  return document.documentElement.getAttribute("data-theme") === "day"
    ? DAY_PALETTE
    : NIGHT_PALETTE;
}

const ASSEMBLY_DURATION_MS = 1200;

let assemblyGeneration = 0;

export function triggerConstructivismAssembly(): void {
  assemblyGeneration += 1;
}

function readScrollProgress(): number {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return 0;
  }
  const maxScroll = Math.max(
    0,
    document.documentElement.scrollHeight - window.innerHeight,
  );
  if (maxScroll <= 1) return 0;
  return Math.min(1, Math.max(0, window.scrollY / maxScroll));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function easeMechOut(p: number): number {
  const c = Math.min(1, Math.max(0, p));
  return 1 - Math.pow(1 - c, 3.2);
}

function mechEase(t: number): number {
  const s = Math.sin(t);
  return Math.sign(s) * Math.pow(Math.abs(s), 0.78);
}

function tracePoly(ctx: CanvasRenderingContext2D, pts: readonly Point2D[]) {
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const [px, py] = pts[i];
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function getRulerX(w: number): number {
  return Math.round(Math.min(w * 0.022, 30)) + 0.5;
}

const TATLIN_TILT_RAD = (23.5 * Math.PI) / 180; // 地球地轴倾角 23.5°

function getTatlinTrussGeometry(w: number, h: number) {
  const isMobile = w < 768;
  const tx0 = w * (isMobile ? 0.72 : 0.755);
  const ty0 = h * 0.085;
  const towerLen = h * (isMobile ? 0.92 : 0.96);
  const bx0 = tx0 + Math.sin(TATLIN_TILT_RAD) * towerLen;
  const by0 = ty0 + Math.cos(TATLIN_TILT_RAD) * towerLen;
  const dx = tx0 - bx0;
  const dy = ty0 - by0;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const nx = -uy;
  const ny = ux;
  const baseRadius = isMobile ? Math.min(w, 360) * 0.34 : 222;
  const axisPt = (t: number): Point2D => [bx0 + dx * t, by0 + dy * t];
  const radiusAt = (t: number): number => {
    const c = Math.max(0, Math.min(1, t));
    return baseRadius * Math.pow(1 - c * 0.87, 0.86);
  };
  const angle = Math.atan2(uy, ux);
  const [apexX, apexY] = axisPt(0.995);
  return {
    isMobile,
    bx0,
    by0,
    tx0,
    ty0,
    ux,
    uy,
    nx,
    ny,
    angle,
    apexX,
    apexY,
    axisPt,
    radiusAt,
  };
}

export function createConstructivismScene(): SceneRenderer {
  let smoothedScroll = readScrollProgress();
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  let assemblyDone = prefersReducedMotion();

  const resize = (_w: number, _h: number) => {
    // 纯几何结构按实时视口比例绘制，无需粒子缓存
  };

  /* 未来主义塔尖广播（1 道极淡红楔 + 5 条透视放射力线 + 5 道断续无线电波弧，移动端 3） */
  const drawFuturistBroadcast = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ox: number,
    oy: number,
    now: number,
    advance: boolean,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const alphaScale = (isMobile ? 0.62 : 1) * (0.25 + 0.75 * ease);
    ctx.save();

    const rLen0 = Math.hypot(w, h) * 1.15;
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(isMobile ? pal.wedgeAlphaMobile : pal.wedgeAlphaDesktop) * ease})`;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(
      ox + Math.cos((144 * Math.PI) / 180) * rLen0,
      oy + Math.sin((144 * Math.PI) / 180) * rLen0,
    );
    ctx.lineTo(
      ox + Math.cos((154 * Math.PI) / 180) * rLen0,
      oy + Math.sin((154 * Math.PI) / 180) * rLen0,
    );
    ctx.closePath();
    ctx.fill();

    const rays = isMobile ? [134, 152, 170] : [128, 140, 152, 164, 176];
    for (let idx = 0; idx < rays.length; idx++) {
      const rad = (rays[idx] * Math.PI) / 180;
      const isRed = idx % 2 === 0;
      ctx.strokeStyle = isRed
        ? `rgba(${pal.vermilion}, ${(0.26 * alphaScale).toFixed(3)})`
        : `rgba(${pal.line}, ${(pal.rayLightAlpha * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isRed ? 1.25 : 0.85;
      if (!isRed && idx === 3) ctx.setLineDash([12, 8]);
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(rad) * 28, oy + Math.sin(rad) * 28);
      ctx.lineTo(ox + Math.cos(rad) * rLen0, oy + Math.sin(rad) * rLen0);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    const arcCount = isMobile ? 3 : 5;
    const arcGap = isMobile ? 104 : 88;
    const rMin = 68;
    const rMax = rMin + arcCount * arcGap;
    const rawTravel = advance ? now * 0.011 : 0;
    const cycleIdx = Math.floor(rawTravel / arcGap);
    const waveShift = rawTravel % arcGap;

    for (let i = 0; i < arcCount; i++) {
      const radius = rMin + i * arcGap + waveShift;
      const waveId = i - cycleIdx;
      const isCrimson = ((waveId % 2) + 2) % 2 === 0;
      const fadeIn = Math.min(1, Math.max(0, (radius - rMin) / (arcGap * 0.6)));
      const fadeOut = Math.min(
        1,
        Math.max(0, (rMax - radius) / (arcGap * 0.8)),
      );
      const env = fadeIn * fadeOut;
      if (env <= 0.01) continue;

      const normIdx = (radius - rMin) / arcGap;
      const baseAlpha = isCrimson
        ? Math.max(0.22, 0.48 - normIdx * 0.045)
        : Math.max(0.14, 0.28 - normIdx * 0.025) * pal.arcLightAlphaScale;
      const finalAlpha = baseAlpha * env * alphaScale;

      const parity = ((waveId % 3) + 3) % 3;
      const aStart = (118 + (isCrimson ? 0 : 5)) * (Math.PI / 180);
      const aEnd = (182 - parity * 4) * (Math.PI / 180);

      ctx.strokeStyle = isCrimson
        ? `rgba(${pal.vermilion}, ${finalAlpha.toFixed(3)})`
        : `rgba(${pal.line}, ${finalAlpha.toFixed(3)})`;
      ctx.lineWidth = isCrimson ? 1.65 : 1.05;
      if (!isCrimson) ctx.setLineDash([9, 7]);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, aStart, aEnd);
      ctx.stroke();
      ctx.setLineDash([]);

      if (isCrimson) {
        ctx.beginPath();
        for (let d = 132; d <= 172; d += 20) {
          const dr = (d * Math.PI) / 180;
          ctx.moveTo(
            ox + Math.cos(dr) * (radius - 4),
            oy + Math.sin(dr) * (radius - 4),
          );
          ctx.lineTo(
            ox + Math.cos(dr) * (radius + 4),
            oy + Math.sin(dr) * (radius + 4),
          );
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  };

  /* 弗拉基米尔·塔特林《第三国际纪念碑》精细网壳：12 道纵肋 + 反向斜撑编织网 + 三弦中轴核心 + 8 道双翼缘环梁 */
  const drawTatlinTruss = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    ease: number,
  ) => {
    const {
      isMobile,
      bx0,
      by0,
      tx0,
      ty0,
      ux,
      uy,
      nx,
      ny,
      angle,
      axisPt,
      radiusAt,
    } = getTatlinTrussGeometry(w, h);
    const alphaScale = isMobile ? 0.56 : 1;
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const rot = angle + Math.PI * 0.5;
    const squash = 0.25;
    const turns = 2.2;
    const steps = isMobile ? 120 : 210;
    const phaseOffsets = [0, Math.PI];

    const helixPt = (t: number, theta: number, rMul = 1) => {
      const [cx, cy] = axisPt(t);
      const r = radiusAt(t) * rMul;
      const xLocal = Math.cos(theta) * r;
      const yLocal = Math.sin(theta) * r * squash;
      return {
        x: cx + nx * xLocal + ux * yLocal,
        y: cy + ny * xLocal + uy * yLocal,
        z: Math.sin(theta),
      };
    };

    ctx.save();

    if (inv > 0.01) {
      ctx.save();
      ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.42 * inv).toFixed(3)})`;
      ctx.setLineDash([8, 6]);
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(bx0, by0);
      ctx.lineTo(tx0, ty0);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    ctx.translate(trussOffX, trussOffY);

    // 1. 12 道锥形外骨架纵向斜肋
    const ribCount = 12;
    for (let i = 0; i < ribCount; i++) {
      const ang = (i / ribCount) * Math.PI * 2;
      const p0 = helixPt(0, ang, 1.0);
      const p1 = helixPt(0.94, ang, 1.0);
      const isFront = Math.sin(ang) >= 0;
      ctx.strokeStyle = `rgba(${pal.steel}, ${((isFront ? 0.44 : 0.18) * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isFront ? 1.15 : 0.8;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    // 2. 塔特林标志性反向斜拉编织钢索（构建密集网壳感）
    const braceCount = isMobile ? 6 : 10;
    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.2 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 0.8;
    for (let i = 0; i < braceCount; i++) {
      const baseAng = (i / braceCount) * Math.PI * 2;
      ctx.beginPath();
      for (let s = 0; s <= 40; s++) {
        const t = (s / 40) * 0.92;
        const p = helixPt(t, baseAng - t * 1.6 * Math.PI, 0.99);
        if (s === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // 3. 双层螺旋背面桁架钢带
    for (const ph of phaseOffsets) {
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        if (t1 > 0.94) continue;
        const a0 = t0 * turns * Math.PI * 2 + ph;
        const a1 = t1 * turns * Math.PI * 2 + ph;
        const p0 = helixPt(t0, a0, 1.0);
        const p1 = helixPt(t1, a1, 1.0);
        const p0i = helixPt(t0, a0, 0.81);
        const p1i = helixPt(t1, a1, 0.81);
        if (p0.z < 0 && p1.z < 0) {
          ctx.strokeStyle = `rgba(${pal.steel}, ${(0.34 * alphaScale).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(${pal.steel}, ${(0.24 * alphaScale).toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(p0i.x, p0i.y);
          ctx.lineTo(p1i.x, p1i.y);
          if (i % 4 === 0) {
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p0i.x, p0i.y);
          }
          if (i % 8 === 0) {
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1i.x, p1i.y);
          }
          ctx.stroke();
        }
      }
    }

    // 4. 三弦倾斜中轴核心桁架（主朱红轴 + 左右伴随钢弦 + 横向连杆）
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.82 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = isMobile ? 1.5 : 2.1;
    ctx.beginPath();
    ctx.moveTo(bx0, by0);
    ctx.lineTo(tx0 + ux * 18, ty0 + uy * 18);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.58 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.15;
    for (const side of [-1, 1]) {
      const [p0x, p0y] = axisPt(0);
      const [p1x, p1y] = axisPt(0.95);
      ctx.beginPath();
      ctx.moveTo(p0x + nx * side * 14, p0y + ny * side * 14);
      ctx.lineTo(p1x + nx * side * 5, p1y + ny * side * 5);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(${pal.steel}, ${(0.38 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 0.85;
    for (let i = 1; i <= 18; i++) {
      const t = i * 0.05;
      const [cx, cy] = axisPt(t);
      const hw = 14 + (5 - 14) * t;
      ctx.beginPath();
      ctx.moveTo(cx - nx * hw, cy - ny * hw);
      ctx.lineTo(cx + nx * hw, cy + ny * hw);
      ctx.stroke();
    }

    // 5. 8 道双翼缘椭圆压缩环梁（带细刻度筋板）
    const ringTs = [0.06, 0.16, 0.31, 0.42, 0.54, 0.65, 0.77, 0.88];
    for (const [rIdx, tRing] of ringTs.entries()) {
      const [cx, cy] = axisPt(tRing);
      const rxE = radiusAt(tRing) * 1.0;
      const ryE = rxE * squash;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.strokeStyle = `rgba(${pal.line}, ${((rIdx % 2 === 0 ? 0.5 : 0.34) * alphaScale).toFixed(3)})`;
      ctx.lineWidth = rIdx % 2 === 0 ? 1.55 : 1.05;
      ctx.beginPath();
      ctx.ellipse(0, 0, rxE, ryE, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.36 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 0, rxE * 0.92, ryE * 0.86, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 6. 塔顶偶极广播天线横杆
    const [mastX, mastY] = axisPt(0.95);
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.76 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.2;
    for (const [offT, lenArm] of [
      [0.015, 22],
      [0.03, 14],
    ] as const) {
      const px = mastX + ux * offT * 60;
      const py = mastY + uy * offT * 60;
      ctx.beginPath();
      ctx.moveTo(px - nx * lenArm, py - ny * lenArm);
      ctx.lineTo(px + nx * lenArm, py + ny * lenArm);
      ctx.stroke();
    }

    ctx.restore();
  };

  /* 塔特林塔精细玻璃幕墙四大悬吊几何舱室 + 宽幅双层螺旋前景钢带 */
  const drawProunSlabs = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    now: number,
    scroll: number,
    ease: number,
  ) => {
    const { isMobile, ux, uy, nx, ny, angle, axisPt, radiusAt } =
      getTatlinTrussGeometry(w, h);
    const inv = 1 - ease;
    const trussOffX = inv * 105;
    const trussOffY = inv * 85;
    const scrollShift = (scroll - 0.5) * (isMobile ? 5 : 10);
    const pulseShift = mechEase(now * 0.00044) * 3;
    const alphaScale = isMobile ? 0.64 : 1;
    const rot = angle + Math.PI * 0.5;
    const squash = 0.25;
    const turns = 2.2;
    const steps = isMobile ? 120 : 210;
    const phaseOffsets = [0, Math.PI];

    const helixPt = (t: number, theta: number, rMul = 1) => {
      const [cx, cy] = axisPt(t);
      const r = radiusAt(t) * rMul;
      const xLocal = Math.cos(theta) * r;
      const yLocal = Math.sin(theta) * r * squash;
      return {
        x: cx + nx * xLocal + ux * yLocal,
        y: cy + ny * xLocal + uy * yLocal,
        z: Math.sin(theta),
      };
    };

    const lerp2 = (a: Point2D, b: Point2D, t: number): Point2D => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
    ];

    // 给四边形面绘制工程玻璃幕墙分格线
    const drawMullionGrid = (
      p00: Point2D,
      p10: Point2D,
      p11: Point2D,
      p01: Point2D,
      cols: number,
      rows: number,
      strokeAlpha: number,
    ) => {
      ctx.strokeStyle = `rgba(${pal.line}, ${(strokeAlpha * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      for (let c = 1; c < cols; c++) {
        const f = c / cols;
        const a = lerp2(p00, p10, f);
        const b = lerp2(p01, p11, f);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      for (let r = 1; r < rows; r++) {
        const f = r / rows;
        const a = lerp2(p00, p01, f);
        const b = lerp2(p10, p11, f);
        ctx.moveTo(a[0], a[1]);
        ctx.lineTo(b[0], b[1]);
      }
      ctx.stroke();
    };

    ctx.save();
    ctx.translate(trussOffX, trussOffY);

    // 1. 底部大型悬吊立方体会议厅（每年旋转一周）——带 4×4 幕墙分格 + 斜撑吊杆
    {
      const [cx, cy] = axisPt(0.21);
      const s = (isMobile ? 42 : 68) * (1 + pulseShift * 0.003);
      const iso = (x: number, y: number, z: number): Point2D => {
        const lx = (x - z) * s * 0.866;
        const ly = (x + z) * s * 0.44 - y * s * 0.94;
        return [
          cx + nx * lx + ux * (-ly + scrollShift * 0.25),
          cy + ny * lx + uy * (-ly + scrollShift * 0.25),
        ];
      };
      const v = {
        a: iso(-1, -1, -1),
        b: iso(1, -1, -1),
        c: iso(1, 1, -1),
        d: iso(-1, 1, -1),
        e: iso(-1, -1, 1),
        f: iso(1, -1, 1),
        g: iso(1, 1, 1),
        h: iso(-1, 1, 1),
      };

      // 四角斜撑吊杆连接至上下环台
      const [topRingX, topRingY] = axisPt(0.31);
      const [botRingX, botRingY] = axisPt(0.16);
      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.62 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.moveTo(v.d[0], v.d[1]);
      ctx.lineTo(
        topRingX - nx * radiusAt(0.31) * 0.72,
        topRingY - ny * radiusAt(0.31) * 0.72,
      );
      ctx.moveTo(v.c[0], v.c[1]);
      ctx.lineTo(
        topRingX + nx * radiusAt(0.31) * 0.72,
        topRingY + ny * radiusAt(0.31) * 0.72,
      );
      ctx.moveTo(v.e[0], v.e[1]);
      ctx.lineTo(
        botRingX - nx * radiusAt(0.16) * 0.78,
        botRingY - ny * radiusAt(0.16) * 0.78,
      );
      ctx.moveTo(v.f[0], v.f[1]);
      ctx.lineTo(
        botRingX + nx * radiusAt(0.16) * 0.78,
        botRingY + ny * radiusAt(0.16) * 0.78,
      );
      ctx.stroke();

      // 顶面 + 左侧面 + 右侧面（三面玻璃分格幕墙）
      tracePoly(ctx, [v.c, v.d, v.h, v.g]);
      ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.22 * alphaScale).toFixed(3)})`;
      ctx.fill();
      drawMullionGrid(v.c, v.d, v.h, v.g, 4, 4, 0.44);

      tracePoly(ctx, [v.g, v.h, v.e, v.f]);
      ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.36 * alphaScale).toFixed(3)})`;
      ctx.fill();
      drawMullionGrid(v.g, v.h, v.e, v.f, 4, 4, 0.5);

      tracePoly(ctx, [v.b, v.c, v.g, v.f]);
      ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.58 * alphaScale).toFixed(3)})`;
      ctx.fill();
      drawMullionGrid(v.b, v.c, v.g, v.f, 4, 4, 0.52);

      // 加粗结构外框棱边
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.6;
      tracePoly(ctx, [v.c, v.d, v.h, v.g]);
      ctx.stroke();
      tracePoly(ctx, [v.g, v.h, v.e, v.f]);
      ctx.stroke();
      tracePoly(ctx, [v.b, v.c, v.g, v.f]);
      ctx.stroke();

      // 内部背棱虚线透视
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.32 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (const [p, q] of [
        [v.a, v.b],
        [v.a, v.d],
        [v.a, v.e],
      ] as const) {
        ctx.moveTo(p[0], p[1]);
        ctx.lineTo(q[0], q[1]);
      }
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 2. 中部大型悬吊金字塔执委会（每月旋转一周）——带多层水平环带幕墙 + 脊棱
    {
      const [cx, cy] = axisPt(0.45);
      const pr = isMobile ? 39 : 62;
      const ph = isMobile ? 50 : 80;
      const offY = -scrollShift * 0.2;
      const basePt = (lx: number, ly: number): Point2D => [
        cx + nx * lx + ux * (-ly + offY),
        cy + ny * lx + uy * (-ly + offY),
      ];
      const apex = basePt(0, -ph * 0.62);
      const b1 = basePt(-pr, ph * 0.34);
      const b2 = basePt(0, ph * 0.56);
      const b3 = basePt(pr, ph * 0.3);
      const b4 = basePt(0, ph * 0.12);

      // 左右前立面填充
      tracePoly(ctx, [apex, b1, b2]);
      ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.66 * alphaScale).toFixed(3)})`;
      ctx.fill();

      tracePoly(ctx, [apex, b2, b3]);
      ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.76 * alphaScale).toFixed(3)})`;
      ctx.fill();

      // 水平玻璃幕墙分格横带 + 纵向放射筋
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.48 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let r = 1; r <= 4; r++) {
        const f = r / 5;
        const l1 = lerp2(apex, b1, f);
        const l2 = lerp2(apex, b2, f);
        const l3 = lerp2(apex, b3, f);
        ctx.moveTo(l1[0], l1[1]);
        ctx.lineTo(l2[0], l2[1]);
        ctx.lineTo(l3[0], l3[1]);
      }
      for (let c = 1; c <= 2; c++) {
        const f = c / 3;
        const mL = lerp2(b1, b2, f);
        const mR = lerp2(b2, b3, f);
        ctx.moveTo(apex[0], apex[1]);
        ctx.lineTo(mL[0], mL[1]);
        ctx.moveTo(apex[0], apex[1]);
        ctx.lineTo(mR[0], mR[1]);
      }
      ctx.stroke();

      // 加粗外棱
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.9 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.55;
      tracePoly(ctx, [apex, b1, b2]);
      ctx.stroke();
      tracePoly(ctx, [apex, b2, b3]);
      ctx.stroke();

      // 背面虚线棱
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.34 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(b1[0], b1[1]);
      ctx.lineTo(b4[0], b4[1]);
      ctx.moveTo(b3[0], b3[1]);
      ctx.lineTo(b4[0], b4[1]);
      ctx.moveTo(apex[0], apex[1]);
      ctx.lineTo(b4[0], b4[1]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 3. 上部大型悬吊圆柱体新闻宣传中心（每日旋转一周）——带竖向幕墙骨料 + 双层腰环
    {
      const [cx, cy] = axisPt(0.67);
      const cr = isMobile ? 28 : 45;
      const ch = isMobile ? 40 : 62;
      ctx.save();
      ctx.translate(
        cx + ux * (scrollShift * 0.15),
        cy + uy * (scrollShift * 0.15),
      );
      ctx.rotate(rot);

      // 圆柱主体填充
      ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.32 * alphaScale).toFixed(3)})`;
      ctx.fillRect(-cr, -ch * 0.5, cr * 2, ch);

      // 竖向玻璃幕墙骨料
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.45 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      for (let i = -3; i <= 3; i++) {
        const vx = Math.sin((i / 4) * Math.PI * 0.5) * cr;
        ctx.moveTo(vx, -ch * 0.5);
        ctx.lineTo(vx, ch * 0.5);
      }
      ctx.stroke();

      // 水平腰环
      for (const fy of [-0.18, 0.18]) {
        ctx.beginPath();
        ctx.ellipse(0, ch * fy, cr, cr * 0.25, 0, 0, Math.PI);
        ctx.stroke();
      }

      // 顶底双椭圆面 + 外轮廓
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-cr, -ch * 0.5);
      ctx.lineTo(-cr, ch * 0.5);
      ctx.moveTo(cr, -ch * 0.5);
      ctx.lineTo(cr, ch * 0.5);
      ctx.stroke();

      ctx.fillStyle = `rgba(${pal.vermilionHi}, ${(0.48 * alphaScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, -ch * 0.5, cr, cr * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.58 * alphaScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, ch * 0.5, cr, cr * 0.28, 0, 0, Math.PI);
      ctx.stroke();

      // 顶部一圈护栏细环
      ctx.strokeStyle = `rgba(${pal.steel}, ${(0.72 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.ellipse(0, -ch * 0.5 - 5, cr * 1.04, cr * 0.29, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
    }

    // 4. 塔顶半球无线电穹顶（带经纬网格骨料）
    {
      const [cx, cy] = axisPt(0.835);
      const hr = isMobile ? 16 : 24;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);

      ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.86 * alphaScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(0, 5, hr, Math.PI, 0);
      ctx.closePath();
      ctx.fill();

      // 穹顶经线与纬线
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.52 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(0, 5, hr * 0.42, hr, 0, Math.PI, 0);
      ctx.ellipse(0, 5, hr * 0.78, hr, 0, Math.PI, 0);
      ctx.moveTo(-hr * 0.86, 5 - hr * 0.5);
      ctx.lineTo(hr * 0.86, 5 - hr * 0.5);
      ctx.stroke();

      ctx.strokeStyle = `rgba(${pal.line}, ${(0.9 * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 5, hr, Math.PI, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = `rgba(${pal.vermilionLo}, ${(0.92 * alphaScale).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(0, 5, hr, hr * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. 宽幅双层螺旋前景桁架钢带（外主弦 + 内副弦 + 密集 X 斜腹杆 + 朱红铆接节点）
    for (const ph of phaseOffsets) {
      for (let i = 0; i < steps; i++) {
        const t0 = i / steps;
        const t1 = (i + 1) / steps;
        if (t1 > 0.94) continue;
        const a0 = t0 * turns * Math.PI * 2 + ph;
        const a1 = t1 * turns * Math.PI * 2 + ph;
        const p0 = helixPt(t0, a0, 1.0);
        const p1 = helixPt(t1, a1, 1.0);
        const p0i = helixPt(t0, a0, 0.81);
        const p1i = helixPt(t1, a1, 0.81);

        if (p0.z >= 0 || p1.z >= 0) {
          ctx.fillStyle = `rgba(${pal.line}, ${(0.065 * alphaScale).toFixed(3)})`;
          tracePoly(ctx, [
            [p0.x, p0.y],
            [p1.x, p1.y],
            [p1i.x, p1i.y],
            [p0i.x, p0i.y],
          ]);
          ctx.fill();

          ctx.strokeStyle = `rgba(${pal.line}, ${(0.94 * alphaScale).toFixed(3)})`;
          ctx.lineWidth = isMobile ? 2.0 : 2.6;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(${pal.steel}, ${(0.9 * alphaScale).toFixed(3)})`;
          ctx.lineWidth = isMobile ? 1.2 : 1.55;
          ctx.beginPath();
          ctx.moveTo(p0i.x, p0i.y);
          ctx.lineTo(p1i.x, p1i.y);
          ctx.stroke();

          if (i % 3 === 0) {
            ctx.strokeStyle = `rgba(${pal.steel}, ${(0.76 * alphaScale).toFixed(3)})`;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p0i.x, p0i.y);
            ctx.stroke();
          }
          if (i % 6 === 0) {
            ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaScale).toFixed(3)})`;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1i.x, p1i.y);
            ctx.moveTo(p0i.x, p0i.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
          if (i % 9 === 0) {
            ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.96 * alphaScale).toFixed(3)})`;
            const r = isMobile ? 2.1 : 2.6;
            ctx.fillRect(p0.x - r, p0.y - r, r * 2, r * 2);
            ctx.fillStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
            const ri = isMobile ? 1.4 : 1.7;
            ctx.fillRect(p0i.x - ri, p0i.y - ri, ri * 2, ri * 2);
          }
        }
      }
    }

    ctx.restore();
  };

  /* 钢塔中轴与顶部水平线交汇处的旋转红芯方框广播节点 */
  const drawBroadcastCollar = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    apexX: number,
    apexY: number,
    angle: number,
    isMobile: boolean,
    now: number,
    advance: boolean,
  ) => {
    const alphaScale = isMobile ? 0.72 : 1;
    const spin = advance ? now * 0.00055 : 0;
    ctx.save();
    ctx.translate(apexX, apexY);
    ctx.rotate(angle + Math.PI * 0.5 + spin);
    ctx.fillStyle = pal.collarFill;
    ctx.fillRect(-9, -9, 18, 18);
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.88 * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(-9, -9, 18, 18);
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.98 * alphaScale).toFixed(3)})`;
    ctx.fillRect(-3.5, -3.5, 7, 7);
    ctx.restore();
  };

  /* 左侧竖向游标标尺（紧贴左边框细竖线，纯滚动联动赤红游标） */
  const drawLeftVernierRuler = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    scroll: number,
    ease: number,
  ) => {
    const isMobile = w < 768;
    const rx = getRulerX(w);
    const topY = Math.round(h * 0.14) + 0.5;
    const botY = Math.round(h * (isMobile ? 0.88 : 0.84)) + 0.5;
    const spanY = Math.max(40, botY - topY);
    const alphaMul = isMobile ? 0.62 : 0.92;
    const inv = 1 - ease;

    ctx.save();
    ctx.translate(-inv * 24, 0);

    // 标尺主轨与上下端帽
    ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx - 4, topY);
    ctx.lineTo(rx + 12, topY);
    ctx.moveTo(rx - 4, botY);
    ctx.lineTo(rx + 12, botY);
    ctx.stroke();

    // 等距工程刻度（每 14px 一小格，每 4 格中刻度，每 8 格主刻度）
    const step = isMobile ? 16 : 14;
    const count = Math.floor(spanY / step);
    for (let i = 1; i < count; i++) {
      const y = Math.round(topY + i * step) + 0.5;
      const major = i % 8 === 0;
      const mid = i % 4 === 0;
      const tickLen = major ? 12 : mid ? 8.5 : 4.5;
      ctx.strokeStyle = major
        ? `rgba(${pal.line}, ${(0.52 * alphaMul).toFixed(3)})`
        : mid
          ? `rgba(${pal.line}, ${(0.34 * alphaMul).toFixed(3)})`
          : `rgba(${pal.steel}, ${(0.28 * alphaMul).toFixed(3)})`;
      ctx.lineWidth = major ? 1.15 : 0.85;
      ctx.beginPath();
      ctx.moveTo(rx, y);
      ctx.lineTo(rx + tickLen, y);
      ctx.stroke();
    }

    // 纯滚动联动赤红游标（顶部 0% → 底部 100%）
    const cy = topY + scroll * spanY;
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.9 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(rx - 5, cy);
    ctx.lineTo(rx + 16, cy);
    ctx.stroke();

    // 左侧小方标 + 右侧赤红三角游标指针
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(0.96 * alphaMul).toFixed(3)})`;
    ctx.fillRect(rx - 5, cy - 2, 4, 4);
    tracePoly(ctx, [
      [rx + 1, cy],
      [rx + 9, cy - 4.5],
      [rx + 9, cy + 4.5],
    ]);
    ctx.fill();

    ctx.restore();
  };

  /* 极简外框：细左标尺 + 顶部水平细线 + 四角 L 形套印标 */
  const drawMinimalFrame = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
  ) => {
    const rx = getRulerX(w);
    const topLineY = Math.round(h * 0.09) + 0.5;

    ctx.save();

    ctx.strokeStyle = `rgba(${pal.line}, ${pal.frameLineAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(rx, 0);
    ctx.lineTo(rx, h);
    ctx.stroke();

    ctx.strokeStyle = `rgba(${pal.line}, ${pal.topLineAlpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, topLineY);
    ctx.lineTo(w, topLineY);
    ctx.stroke();

    const arm = 22;
    const pad = 16;
    ctx.strokeStyle = `rgba(${pal.line}, ${pal.cornerAlpha})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(pad, pad + arm);
    ctx.lineTo(pad, pad);
    ctx.lineTo(pad + arm, pad);
    ctx.moveTo(w - pad - arm, pad);
    ctx.lineTo(w - pad, pad);
    ctx.lineTo(w - pad, pad + arm);
    ctx.moveTo(pad, h - pad - arm);
    ctx.lineTo(pad, h - pad);
    ctx.lineTo(pad + arm, h - pad);
    ctx.moveTo(w - pad - arm, h - pad);
    ctx.lineTo(w - pad, h - pad);
    ctx.lineTo(w - pad, h - pad - arm);
    ctx.stroke();

    ctx.restore();
  };

  const render = (
    ctx: CanvasRenderingContext2D,
    w: number,
    h: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => {
    const pal = readPalette();
    const targetScroll = readScrollProgress();
    if (advance) {
      const easeScroll = 1 - Math.pow(0.84, Math.max(dt, 0.25));
      smoothedScroll += (targetScroll - smoothedScroll) * easeScroll;
    } else {
      smoothedScroll = targetScroll;
    }

    if (seenGeneration !== assemblyGeneration) {
      seenGeneration = assemblyGeneration;
      if (!prefersReducedMotion()) {
        assemblyStartMs = now;
        assemblyDone = false;
      }
    }
    let rawProgress = 1;
    if (!assemblyDone) {
      if (assemblyStartMs === null) {
        assemblyStartMs = now;
      }
      rawProgress = Math.min(
        1,
        Math.max(0, (now - assemblyStartMs) / ASSEMBLY_DURATION_MS),
      );
      if (rawProgress >= 1) {
        assemblyDone = true;
      }
    }
    const ease = assemblyDone ? 1 : easeMechOut(rawProgress);

    const inv = 1 - ease;
    const { isMobile, angle, apexX, apexY } = getTatlinTrussGeometry(w, h);
    const bOx = apexX + inv * 105;
    const bOy = apexY + inv * 85;

    drawFuturistBroadcast(ctx, pal, w, h, bOx, bOy, now, advance, ease);
    drawTatlinTruss(ctx, pal, w, h, ease);
    drawProunSlabs(ctx, pal, w, h, now, smoothedScroll, ease);
    drawBroadcastCollar(ctx, pal, bOx, bOy, angle, isMobile, now, advance);
    drawMinimalFrame(ctx, pal, w, h);
    drawLeftVernierRuler(ctx, pal, w, h, smoothedScroll, ease);
  };

  return { resize, render };
}
