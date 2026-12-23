import type { SceneRenderer } from "./types";

type Point2D = readonly [number, number];

type ConstructPalette = {
  vermilion: string;
  vermilionHi: string;
  vermilionLo: string;
  line: string;
  steel: string;
  steelDark: string;
  white: string;
  black: string;
  wedgeAlphaDesktop: number;
  wedgeAlphaMobile: number;
  rayLightAlpha: number;
  arcLightAlphaScale: number;
  frameLineAlpha: number;
  topLineAlpha: number;
  cornerAlpha: number;
};

// 构成主义 A0（方案 B · 1:1 原图复刻版，支持炭灰夜版 / 骨白海报昼版无缝切换）：
// 原图坐标空间 1344×756 精雕复刻：双跨立体钢桁架 + 真实工字钢红梁（共线双段 + 左/右 I 型端面）
// + 厚框镂空等轴测立方体与悬浮红芯 + T 形黑钢夹板 + 4 层阶梯黑/白配重台 + 右下配重耳板 + 八面体塔尖
// + 未来主义塔尖无线电波 + 左侧竖向滚动联动游标标尺 + 极简外框与四角套印标
// 零发光、零位图、纯构成主义色板
const NIGHT_PALETTE: ConstructPalette = {
  vermilion: "232, 54, 37", // #E83625
  vermilionHi: "245, 95, 79",
  vermilionLo: "158, 30, 20",
  line: "239, 229, 208", // #EFE5D0 骨白排线
  steel: "104, 117, 132", // #687584 钢灰桁架
  steelDark: "43, 50, 59", // #2B323B 深钢暗面
  white: "239, 229, 208", // #EFE5D0 骨白
  black: "22, 20, 20", // #161414 炭黑
  wedgeAlphaDesktop: 0.04,
  wedgeAlphaMobile: 0.025,
  rayLightAlpha: 0.14,
  arcLightAlphaScale: 1,
  frameLineAlpha: 0.22,
  topLineAlpha: 0.14,
  cornerAlpha: 0.52,
};

const DAY_PALETTE: ConstructPalette = {
  vermilion: "200, 40, 28", // #C8281C 活版朱红
  vermilionHi: "223, 58, 44", // #DF3A2C
  vermilionLo: "145, 26, 17", // #911A11
  line: "21, 19, 19", // #151313 炭墨排线
  steel: "86, 102, 116", // #566674 钢蓝灰桁架
  steelDark: "42, 50, 59", // #2A323B 深钢暗面
  white: "244, 236, 220", // #F4ECDC 骨白高光
  black: "19, 18, 18", // #131212 哑光碳黑
  wedgeAlphaDesktop: 0.04,
  wedgeAlphaMobile: 0.025,
  rayLightAlpha: 0.16,
  arcLightAlphaScale: 1.05,
  frameLineAlpha: 0.24,
  topLineAlpha: 0.16,
  cornerAlpha: 0.62,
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

function barPoly(a: Point2D, b: Point2D, width: number): readonly Point2D[] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  const nx = (-dy / len) * (width * 0.5);
  const ny = (dx / len) * (width * 0.5);
  return [
    [a[0] + nx, a[1] + ny],
    [b[0] + nx, b[1] + ny],
    [b[0] - nx, b[1] - ny],
    [a[0] - nx, a[1] - ny],
  ];
}

// 原图 1344×756 空间到当前视口的等比右下锚定变换
function getOptionBTransform(w: number, h: number) {
  const isMobile = w < 768;
  const scale = isMobile ? Math.min(h / 756, w / 640) * 0.82 : (h / 756) * 0.86;
  const offX = (isMobile ? w + 10 : w + 62) - 1265 * scale;
  const offY = h - 756 * scale;
  const apexX = 1221 * scale + offX;
  const apexY = 62 * scale + offY;
  return { isMobile, scale, offX, offY, apexX, apexY };
}

// 共线红梁顶部斜线方程（左端 [756, 419] → 右端 [1252, 592]）
const beamTopY = (x: number): number =>
  419 + (x - 756) * ((592 - 419) / (1252 - 756));

export function createConstructivismScene(): SceneRenderer {
  let smoothedScroll = readScrollProgress();
  let seenGeneration = assemblyGeneration;
  let assemblyStartMs: number | null = null;
  let assemblyDone = prefersReducedMotion();

  const resize = (_w: number, _h: number) => {
    // 纯矢量几何按实时视口比例绘制，无需粒子缓存
  };

  /* 未来主义塔尖广播（沿原图 180° 水平顶线向左侧扇出放射力线与断续无线电波弧） */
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
    const alphaScale = (isMobile ? 0.56 : 1) * (0.25 + 0.75 * ease);
    ctx.save();

    const rLen0 = Math.hypot(w, h) * 1.1;
    // 1 道极淡暗红速度光楔
    ctx.fillStyle = `rgba(${pal.vermilion}, ${(isMobile ? pal.wedgeAlphaMobile : pal.wedgeAlphaDesktop) * ease})`;
    ctx.beginPath();
    ctx.moveTo(ox, oy);
    ctx.lineTo(
      ox + Math.cos((150 * Math.PI) / 180) * rLen0,
      oy + Math.sin((150 * Math.PI) / 180) * rLen0,
    );
    ctx.lineTo(
      ox + Math.cos((160 * Math.PI) / 180) * rLen0,
      oy + Math.sin((160 * Math.PI) / 180) * rLen0,
    );
    ctx.closePath();
    ctx.fill();

    // 原图同款放射力线（顶线水平 180° 向左下扇出）
    const rays = isMobile
      ? [144, 162, 180]
      : [137.5, 146, 154.5, 163, 171.5, 180];
    for (let idx = 0; idx < rays.length; idx++) {
      const rad = (rays[idx] * Math.PI) / 180;
      const isRed = idx === 2 || idx === 4;
      ctx.strokeStyle = isRed
        ? `rgba(${pal.vermilion}, ${(0.22 * alphaScale).toFixed(3)})`
        : `rgba(${pal.line}, ${(pal.rayLightAlpha * alphaScale).toFixed(3)})`;
      ctx.lineWidth = isRed ? 1.15 : 0.9;
      ctx.beginPath();
      ctx.moveTo(ox + Math.cos(rad) * 26, oy + Math.sin(rad) * 26);
      ctx.lineTo(ox + Math.cos(rad) * rLen0, oy + Math.sin(rad) * rLen0);
      ctx.stroke();
    }

    // 断续无线电波弧（无缝缓慢向外扩散）
    const arcCount = isMobile ? 3 : 4;
    const arcGap = isMobile ? 120 : 130;
    const rMin = 120;
    const rMax = rMin + arcCount * arcGap;
    const rawTravel = advance ? now * 0.009 : 0;
    const cycleIdx = Math.floor(rawTravel / arcGap);
    const waveShift = rawTravel % arcGap;

    for (let i = 0; i < arcCount; i++) {
      const radius = rMin + i * arcGap + waveShift;
      const waveId = i - cycleIdx;
      const isDashed = ((waveId % 2) + 2) % 2 === 1;
      const fadeIn = Math.min(1, Math.max(0, (radius - rMin) / (arcGap * 0.5)));
      const fadeOut = Math.min(
        1,
        Math.max(0, (rMax - radius) / (arcGap * 0.8)),
      );
      const env = fadeIn * fadeOut;
      if (env <= 0.01) continue;

      const finalAlpha = 0.24 * pal.arcLightAlphaScale * env * alphaScale;
      ctx.strokeStyle = `rgba(${pal.line}, ${finalAlpha.toFixed(3)})`;
      ctx.lineWidth = 1.05;
      if (isDashed) ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.arc(ox, oy, radius, (132 * Math.PI) / 180, (180 * Math.PI) / 180);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  };

  /* 方案 B 原图 1:1 复刻绘制（1344×756 精确顶点坐标） */
  const drawExactOptionBTower = (
    ctx: CanvasRenderingContext2D,
    pal: ConstructPalette,
    w: number,
    h: number,
    now: number,
    scroll: number,
    ease: number,
  ) => {
    const { isMobile, scale, offX, offY } = getOptionBTransform(w, h);
    const inv = 1 - ease;
    const alphaScale = isMobile ? 0.62 : 1;
    const cInk = `rgba(${pal.line}, ${(0.96 * alphaScale).toFixed(3)})`;
    const cSteel = `rgba(${pal.steel}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cSteelDark = `rgba(${pal.steelDark}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVerm = `rgba(${pal.vermilion}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVermHi = `rgba(${pal.vermilionHi}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cVermLo = `rgba(${pal.vermilionLo}, ${(0.98 * alphaScale).toFixed(3)})`;
    const cWhite = `rgba(${pal.white}, ${(0.99 * alphaScale).toFixed(3)})`;
    const cBlack = `rgba(${pal.black}, ${(0.98 * alphaScale).toFixed(3)})`;

    const poly = (
      pts: readonly Point2D[],
      fill: string,
      stroke: string | null = cInk,
      sw = 1.5,
      lj: CanvasLineJoin = "miter",
    ) => {
      tracePoly(ctx, pts);
      ctx.fillStyle = fill;
      ctx.fill();
      if (stroke && sw > 0) {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = sw;
        ctx.lineJoin = lj;
        ctx.stroke();
      }
    };

    const drawLine = (
      a: Point2D,
      b: Point2D,
      stroke = cInk,
      sw = 1.35,
      cap: CanvasLineCap = "butt",
    ) => {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = sw;
      ctx.lineCap = cap;
      ctx.beginPath();
      ctx.moveTo(a[0], a[1]);
      ctx.lineTo(b[0], b[1]);
      ctx.stroke();
    };

    const steelBar = (
      a: Point2D,
      b: Point2D,
      thick: number,
      fill = cSteel,
      sw = 1.25,
    ) => {
      poly(barPoly(a, b, thick), fill, cInk, sw, "miter");
    };

    const lerp = (a: Point2D, b: Point2D, t: number): Point2D => [
      a[0] + (b[0] - a[0]) * t,
      a[1] + (b[1] - a[1]) * t,
    ];
    const persp = (i: number, n: number) => 1 - Math.pow(1 - i / n, 1.45);

    ctx.save();
    ctx.translate(offX + inv * 105, offY + inv * 85);
    ctx.scale(scale, scale);

    // 1. 右侧延伸辅助张力线
    drawLine([1195, 456], [1380, 560], cInk, 0.95);
    drawLine([1188, 480], [1380, 594], cInk, 0.95);

    // 2. 下方斜撑钢杆与拉索
    drawLine([1098, 676], [1166, 616], cInk, 1.3);
    drawLine([1102, 690], [1182, 624], cInk, 1.2);
    drawLine([1072, 650], [1072, 760], cInk, 1.15);
    drawLine([1100, 640], [1052, 760], cInk, 1.15);
    drawLine([812, 494], [916, 628], cInk, 1.45);
    drawLine([838, 498], [932, 608], cInk, 1.3);

    // 3. 左右主悬吊钢索（从塔尖直连红梁顶面铆钉座）
    const leftPin: Point2D = [804, beamTopY(804) - 2];
    const rightPin: Point2D = [1223, beamTopY(1223) - 1];
    drawLine([1202, 72], leftPin, cInk, 1.35);
    drawLine([1194, 96], [leftPin[0] - 4, leftPin[1] - 6], cInk, 1.25);
    drawLine([1230, 82], rightPin, cInk, 1.35);

    // 立方体后方两条极细交叉参考线
    drawLine([1024, 304], [1110, 356], cInk, 0.85);
    drawLine([970, 412], [1046, 458], cInk, 0.85);

    // 4. 双跨透视立体钢桁架
    const FL0: Point2D = [854, 756];
    const FL1: Point2D = [1184, 124];
    const FM0: Point2D = [934, 756];
    const FM1: Point2D = [1214, 122];
    const FR0: Point2D = [1016, 756];
    const FR1: Point2D = [1238, 122];
    const BR0: Point2D = [1048, 756];
    const BR1: Point2D = [1248, 128];
    const BL0: Point2D = [904, 756];
    const BL1: Point2D = [1202, 126];
    const bays = 10;

    // 暗面后层与右侧纵深面
    steelBar(BL0, BL1, 4.6, cSteelDark, 1.0);
    steelBar(BR0, BR1, 5.0, cSteelDark, 1.0);
    for (let i = 0; i < bays; i++) {
      const t0 = persp(i, bays);
      const t1 = persp(i + 1, bays);
      const bl0 = lerp(BL0, BL1, t0);
      const br0 = lerp(BR0, BR1, t0);
      const bl1 = lerp(BL0, BL1, t1);
      const br1 = lerp(BR0, BR1, t1);
      const fl0 = lerp(FL0, FL1, t0);
      const fr0 = lerp(FR0, FR1, t0);
      const fr1 = lerp(FR0, FR1, t1);
      steelBar(bl0, br0, 2.5, cSteelDark, 0.85);
      steelBar(bl0, br1, 2.0, cSteelDark, 0.8);
      steelBar(br0, bl1, 2.0, cSteelDark, 0.8);
      steelBar(fl0, bl0, 2.4, cSteelDark, 0.85);
      steelBar(fr0, br0, 2.8, cSteelDark, 0.85);
      steelBar(fr0, br1, 2.3, cSteelDark, 0.85);
      steelBar(br0, fr1, 2.3, cSteelDark, 0.85);
    }

    // 前层双跨密集 X 型斜腹杆
    for (let i = 0; i < bays; i++) {
      const t0 = persp(i, bays);
      const t1 = persp(i + 1, bays);
      const wBar = 4.6 - t0 * 2.1;
      const fl0 = lerp(FL0, FL1, t0);
      const fm0 = lerp(FM0, FM1, t0);
      const fr0 = lerp(FR0, FR1, t0);
      const fl1 = lerp(FL0, FL1, t1);
      const fm1 = lerp(FM0, FM1, t1);
      const fr1 = lerp(FR0, FR1, t1);
      steelBar(fl0, fr0, wBar * 1.15, cSteel, 1.0);
      steelBar(fl0, fm1, wBar * 0.86, cSteel, 0.9);
      steelBar(fm0, fl1, wBar * 0.86, cSteel, 0.9);
      steelBar(fm0, fr1, wBar * 0.86, cSteel, 0.9);
      steelBar(fr0, fm1, wBar * 0.86, cSteel, 0.9);
    }

    // 前层三弦粗钢主梁
    steelBar(FL0, FL1, 8.2, cSteel, 1.3);
    steelBar(FM0, FM1, 6.0, cSteel, 1.2);
    steelBar(FR0, FR1, 8.0, cSteel, 1.3);

    // 塔顶平台与四棱收尖钢锥
    poly(
      [
        [1180, 126],
        [1238, 120],
        [1252, 128],
        [1198, 134],
      ],
      cSteel,
      cInk,
      1.5,
    );
    steelBar([1184, 124], [1220, 82], 3.8, cSteel, 1.15);
    steelBar([1238, 122], [1222, 82], 3.8, cSteel, 1.15);
    steelBar([1208, 126], [1221, 82], 3.0, cSteelDark, 1.0);
    steelBar([1248, 128], [1223, 82], 3.0, cSteelDark, 1.0);

    // 5. 右下配重耳板
    poly(
      [
        [1076, 682],
        [1114, 696],
        [1100, 722],
        [1062, 708],
      ],
      cWhite,
      cInk,
      1.45,
    );
    poly(
      [
        [1076, 682],
        [1098, 690],
        [1086, 712],
        [1064, 704],
      ],
      cBlack,
      cInk,
      1.25,
    );

    // 6. 中段哑光黑 T/L 形钢夹板 + 右侧骨白厚度斜边
    poly(
      [
        [1086, 514],
        [1134, 518],
        [1096, 636],
        [1072, 636],
        [1054, 690],
        [1022, 684],
        [1066, 540],
      ],
      cBlack,
      cInk,
      1.5,
    );
    poly(
      [
        [1134, 518],
        [1142, 522],
        [1104, 640],
        [1096, 636],
      ],
      cWhite,
      cInk,
      1.3,
    );
    poly(
      [
        [1072, 636],
        [1104, 640],
        [1098, 646],
        [1070, 642],
      ],
      cWhite,
      cInk,
      1.15,
    );
    poly(
      [
        [1054, 690],
        [1076, 642],
        [1070, 642],
        [1048, 688],
      ],
      cWhite,
      cInk,
      1.1,
    );
    poly(
      [
        [1022, 684],
        [1054, 690],
        [1050, 696],
        [1018, 690],
      ],
      cWhite,
      cInk,
      1.1,
    );

    // 配重台下两根竖直支撑柱（连回 T 形夹板顶部）
    poly(
      [
        [1146, 476],
        [1151, 478],
        [1135, 524],
        [1130, 522],
      ],
      cWhite,
      cInk,
      1.1,
    );
    poly(
      [
        [1166, 478],
        [1172, 480],
        [1154, 524],
        [1148, 522],
      ],
      cWhite,
      cInk,
      1.1,
    );

    // 7. 严格共线的朱红工字钢悬臂巨梁（仰视透视）
    const drawBeamSpan = (
      x0: number,
      x1: number,
      hBot: number,
      isLeft: boolean,
    ) => {
      const y0 = beamTopY(x0);
      const y1 = beamTopY(x1);
      const fl = 9;
      // 仰视暗黑底面
      poly(
        [
          [x0 - (isLeft ? 27 : 0), y0 + hBot + 1],
          [x1, y1 + hBot + 1],
          [x1, y1 + hBot - 8],
          [x0, y0 + hBot - 8],
        ],
        cBlack,
        cInk,
        1.45,
      );
      // 正面腹板
      poly(
        [
          [x0, y0 + fl],
          [x1, y1 + fl],
          [x1, y1 + hBot - 8],
          [x0, y0 + hBot - 8],
        ],
        cVerm,
        cInk,
        1.5,
      );
      // 紧贴上翼缘下方的深红阴影带
      poly(
        [
          [x0, y0 + fl],
          [x1, y1 + fl],
          [x1, y1 + fl + 5],
          [x0, y0 + fl + 5],
        ],
        cVermLo,
        null,
        0,
      );
      // 顶部受光翼缘
      poly(
        [
          [x0, y0],
          [x1, y1],
          [x1, y1 + fl],
          [x0, y0 + fl],
        ],
        cVermHi,
        cInk,
        1.5,
      );
      drawLine([x0, y0 + hBot - 8], [x1, y1 + hBot - 8], cInk, 1.4);
    };

    // 右侧续梁（从 T 形夹板后穿出）
    drawBeamSpan(1118, 1252, 56, false);
    const ry = beamTopY(1252);
    poly(
      [
        [1246, ry - 1],
        [1256, ry + 2],
        [1256, ry + 10],
        [1250, ry + 11],
        [1250, ry + 46],
        [1256, ry + 49],
        [1256, ry + 57],
        [1242, ry + 57],
        [1242, ry + 48],
        [1246, ry + 46],
        [1246, ry + 10],
        [1242, ry + 8],
      ],
      cVermLo,
      cInk,
      1.4,
    );

    // 左侧主梁（穿过前层桁架并入夹板）
    drawBeamSpan(756, 1084, 74, true);
    // 左端清晰竖直「工」字钢端面
    poly(
      [
        [729, 430],
        [757, 419],
        [757, 428],
        [747, 432],
        [747, 476],
        [757, 480],
        [757, 492],
        [729, 494],
        [729, 484],
        [737, 481],
        [737, 441],
        [729, 439],
      ],
      cVermHi,
      cInk,
      1.65,
    );

    // 梁顶面椭圆形吊索锚固铆钉座
    for (const [px, py, rx, ryPin, ang] of [
      [leftPin[0], leftPin[1], 7, 4.5, -24],
      [rightPin[0], rightPin[1], 6.5, 4, 18],
    ] as const) {
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((ang * Math.PI) / 180);
      ctx.fillStyle = cSteel;
      ctx.strokeStyle = cInk;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx, ryPin, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 8. 3× 放大校准的四层阶梯黑/白配重平台
    // 顶部斜支架耳框
    poly(
      [
        [1160, 366],
        [1214, 358],
        [1214, 364],
        [1160, 372],
      ],
      cBlack,
      cInk,
      1.3,
    );
    poly(
      [
        [1208, 362],
        [1213, 364],
        [1195, 412],
        [1190, 410],
      ],
      cBlack,
      cInk,
      1.1,
    );
    poly(
      [
        [1213, 364],
        [1218, 364],
        [1200, 412],
        [1195, 412],
      ],
      cWhite,
      cInk,
      1.2,
    );
    drawLine([1188, 368], [1174, 408], cInk, 1.5);
    drawLine([1192, 368], [1178, 408], cWhite, 1.2);

    // 第 4 层（最底层黑箱体 + 骨白底棱亮线）
    poly(
      [
        [1076, 458],
        [1160, 452],
        [1216, 484],
        [1216, 490],
        [1124, 498],
        [1076, 474],
      ],
      cBlack,
      cInk,
      1.45,
    );
    drawLine([1160, 452], [1216, 484], cWhite, 1.6);
    drawLine([1132, 466], [1186, 492], cWhite, 1.4);

    // 第 3 层（钢蓝左面 + 宽黑悬挑板底面）
    poly(
      [
        [1080, 444],
        [1160, 438],
        [1160, 452],
        [1080, 458],
      ],
      cSteel,
      cInk,
      1.4,
    );
    poly(
      [
        [1160, 438],
        [1247, 464],
        [1247, 476],
        [1216, 480],
        [1160, 452],
      ],
      cBlack,
      cInk,
      1.45,
    );

    // 第 2 层（贯穿左右的标志性骨白悬挑中板）
    poly(
      [
        [1100, 416],
        [1169, 406],
        [1169, 422],
        [1100, 430],
      ],
      cWhite,
      cInk,
      1.45,
    );
    poly(
      [
        [1169, 406],
        [1247, 464],
        [1247, 476],
        [1169, 422],
      ],
      cWhite,
      cInk,
      1.45,
    );

    // 黑楔分隔层
    poly(
      [
        [1100, 430],
        [1169, 422],
        [1222, 458],
        [1160, 444],
        [1080, 444],
      ],
      cBlack,
      cInk,
      1.35,
    );

    // 第 1 层（顶层钢灰左面 + 哑光黑右面）
    poly(
      [
        [1100, 402],
        [1163, 392],
        [1163, 406],
        [1100, 416],
      ],
      cSteel,
      cInk,
      1.45,
    );
    poly(
      [
        [1163, 392],
        [1222, 428],
        [1222, 442],
        [1163, 406],
      ],
      cBlack,
      cInk,
      1.45,
    );

    // 9. 高悬厚框镂空立方体 + 悬浮立体朱红内芯（极轻微机械呼吸视差，保持构图锁死）
    const cubeDy =
      mechEase(now * 0.00044) * 3.2 + (scroll - 0.5) * (isMobile ? 4 : 8);
    ctx.save();
    ctx.translate(0, cubeDy);

    const cT: Point2D = [946, 260];
    const cL: Point2D = [870, 304];
    const cR: Point2D = [1018, 300];
    const cF: Point2D = [946, 344];
    const cLB: Point2D = [874, 392];
    const cRB: Point2D = [1014, 394];
    const cFB: Point2D = [946, 434];
    const cB: Point2D = [946, 352];

    const miterStrut = (
      p: Point2D,
      q: Point2D,
      width: number,
      fill: string,
      sw = 1.45,
    ) => {
      poly(barPoly(p, q, width), fill, cInk, sw, "miter");
    };

    // 后 3 条黑棱
    miterStrut(cT, cB, 4.8, cBlack, 0.9);
    miterStrut(cLB, cB, 4.8, cBlack, 0.9);
    miterStrut(cRB, cB, 4.8, cBlack, 0.9);

    // 悬浮三色立体朱红内芯
    const rT: Point2D = [946, 294];
    const rL: Point2D = [904, 320];
    const rR: Point2D = [986, 320];
    const rC: Point2D = [946, 344];
    const rBL: Point2D = [904, 366];
    const rBR: Point2D = [986, 366];
    const rBC: Point2D = [946, 390];
    poly([rT, rL, rC, rR], cVermHi, cInk, 1.4);
    poly([rL, rC, rBC, rBL], cVerm, cInk, 1.4);
    poly([rC, rR, rBR, rBC], cVermLo, cInk, 1.4);

    // 前 9 条厚骨白框棱（外黑粗描边 + 内骨白填充）
    const frontEdges: ReadonlyArray<readonly [Point2D, Point2D]> = [
      [cT, cL],
      [cT, cR],
      [cL, cF],
      [cR, cF],
      [cL, cLB],
      [cR, cRB],
      [cF, cFB],
      [cLB, cFB],
      [cRB, cFB],
    ];
    for (const [p, q] of frontEdges) {
      drawLine(p, q, cInk, 10.6, "round");
    }
    for (const [p, q] of frontEdges) {
      drawLine(p, q, cWhite, 7.2, "round");
    }
    // 锐利内折角线
    drawLine(cF, [cF[0], cF[1] - 4], cInk, 1.1);
    drawLine(cL, [cL[0] + 3, cL[1] + 2], cInk, 1.1);
    drawLine(cR, [cR[0] - 3, cR[1] + 2], cInk, 1.1);

    ctx.restore();

    // 10. 塔尖四面明暗八面体广播节点（原图精确无红四面配色）
    const aT: Point2D = [1221, 36];
    const aL: Point2D = [1199, 62];
    const aR: Point2D = [1244, 62];
    const aC: Point2D = [1221, 66];
    const aB: Point2D = [1221, 86];
    poly([aT, aL, aC], cWhite, cInk, 1.6);
    poly([aL, aB, aC], cSteel, cInk, 1.6);
    poly([aT, aR, aC], cSteelDark, cInk, 1.6);
    poly([aR, aB, aC], cBlack, cInk, 1.6);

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

    ctx.strokeStyle = `rgba(${pal.line}, ${(0.42 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(rx - 4, topY);
    ctx.lineTo(rx + 12, topY);
    ctx.moveTo(rx - 4, botY);
    ctx.lineTo(rx + 12, botY);
    ctx.stroke();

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

    const cy = topY + scroll * spanY;
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.9 * alphaMul).toFixed(3)})`;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(rx - 5, cy);
    ctx.lineTo(rx + 16, cy);
    ctx.stroke();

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
    const { apexX, apexY } = getOptionBTransform(w, h);
    drawFuturistBroadcast(
      ctx,
      pal,
      w,
      h,
      apexX + inv * 105,
      apexY + inv * 85,
      now,
      advance,
      ease,
    );
    drawExactOptionBTower(ctx, pal, w, h, now, smoothedScroll, ease);
    drawMinimalFrame(ctx, pal, w, h);
    drawLeftVernierRuler(ctx, pal, w, h, smoothedScroll, ease);
  };

  return { resize, render };
}
