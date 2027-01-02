export type Point2D = readonly [number, number];

export type Vec3 = readonly [number, number, number];

export type TowerPalette = {
  vermilion: string;
  vermilionHi: string;
  vermilionLo: string;
  line: string;
  ink: string;
  wire: string;
  rim: string;
  steelHi: string;
  steel: string;
  steelDark: string;
  steelBack: string;
  white: string;
  black: string;
  isNight: boolean;
};

export type TowerViewportLayout = {
  width: number;
  height: number;
  isMobile: boolean;
  unitPx: number;
  anchorX: number;
  anchorY: number;
  apexX: number;
  apexY: number;
  baseX: number;
  baseY: number;
  tipX: number;
  tipY: number;
};

type MaterialKey =
  | "ivorySlab"
  | "ivoryDeckShadow"
  | "deckSlab"
  | "steelSlab"
  | "steelDeckShadow"
  | "pierSlab"
  | "blackSlab"
  | "redBeam"
  | "cageRight"
  | "white"
  | "black";

type Poly3D = {
  pts: readonly Point2D[];
  normalWorld: Vec3;
  normalCam: Vec3;
  centerCam: Vec3;
  zSort: number;
  material: MaterialKey;
  strokeKind: "ink" | "darkEdge" | "none";
  lineWidth: number;
  lineJoin?: CanvasLineJoin;
  cullBackface: boolean;
};

type Line3D = {
  a: Point2D;
  b: Point2D;
  zSort: number;
  colorKind: "wire" | "rim" | "ink" | "draft";
  lineWidth: number;
  dash?: readonly number[];
  cap?: CanvasLineCap;
};

type Bucket = {
  polys: Poly3D[];
  lines: Line3D[];
};

export type BBox2D = {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
};

export type TowerSceneGeometry = {
  layout: TowerViewportLayout;
  /** Buckets 0..6 rendered behind the dynamic vermilion Proun core. */
  backBuckets: readonly Bucket[];
  /** Bucket 8 rendered in front of the dynamic vermilion Proun core. */
  frontBucket: Bucket;
  /** Dynamic inner vermilion Proun cube vertices in normalized world space. */
  coreCube: {
    centerWorld: Vec3;
    basisU: Vec3;
    basisV: Vec3;
    basisW: Vec3;
    half: number;
    bboxRest: BBox2D;
  };
  /** Outer wireframe cage rest bounding box (for invariants/testing). */
  cageBBox: BBox2D;
  /** Diagnostics proving monolith slab composition & back-face culling worked. */
  stats: {
    monolithSlabs: number;
    cantileverElements: number;
    rawQuadCount: number;
    keptQuadCount: number;
  };
  /** Apex blade reference span in screen px. */
  crownRadiusPx: number;
};

// Right-handed architectural coordinates:
// Tower-local (u, v, w):
//   v: primary monolith axis (-3.0 subterranean anchor -> 11.46 hero ivory spire apex)
//   u: cantilever beam axis (-3.72 solid vermilion tip -> 0 spine -> +2.34 ivory deck right edge)
//   w: front-back depth (+w sweeps up-right & toward viewer)
const TOWER_TILT_RAD = (23.5 * Math.PI) / 180;
const COS_TILT = Math.cos(TOWER_TILT_RAD);
const SIN_TILT = Math.sin(TOWER_TILT_RAD);

const CAM_YAW_RAD = (25 * Math.PI) / 180;
const COS_YAW = Math.cos(CAM_YAW_RAD);
const SIN_YAW = Math.sin(CAM_YAW_RAD);

const CAM_PITCH_RAD = (-10 * Math.PI) / 180;
const COS_PITCH = Math.cos(CAM_PITCH_RAD);
const SIN_PITCH = Math.sin(CAM_PITCH_RAD);

// Telephoto architectural lens keeps monumental planes crisp with genuine 3D convergence.
const FOCAL = 36;

// Structural key dimensions in tower-local units (Option C: Proun Architectural Monolith).
export const FRAME_CORNER_PAD = 16;
const V_BASE_DEEP = -3.0;
const V_DECK_BOT = 4.52;
const V_DECK_TOP = 4.76;
const V_BEAM_BOT = 2.66;
const V_BEAM_TOP = 3.54;
const V_BEAM_CENTER = (V_BEAM_BOT + V_BEAM_TOP) * 0.5;
const W_BEAM_BACK = 0.08;
const W_BEAM_FRONT = 0.96;

const U_BEAM_LEFT = -3.52;
const U_BEAM_RIGHT_CUT = -0.02;
const U_TAIL_LEFT = 1.18;
const U_TAIL_RIGHT = 2.24;

const U_DECK_LEFT = -0.66;
const U_DECK_RIGHT = 2.26;
const W_DECK_BACK = -1.92;
const W_DECK_FRONT = 1.48;

const U_SPIRE_LEFT = -0.02;
const U_SPIRE_RIGHT = 0.36;
const V_SPIRE_TOP_W0 = 10.68;
const V_SPIRE_TOP_W1 = 11.46;
const W_SPIRE_BACK = -1.24;
const W_SPIRE_FRONT = 1.34;

const APEX_SPAN = 0.36;

function add3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale3(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function dot3(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function cross3(a: Vec3, b: Vec3): Vec3 {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

function norm3(a: Vec3): Vec3 {
  const len = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / len, a[1] / len, a[2] / len];
}

function lerp3(a: Vec3, b: Vec3, t: number): Vec3 {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

function towerToWorld(u: number, v: number, w: number): Vec3 {
  return [u * COS_TILT + v * SIN_TILT, -u * SIN_TILT + v * COS_TILT, w];
}

function towerDirToWorld(u: number, v: number, w: number): Vec3 {
  return norm3(towerToWorld(u, v, w));
}

const T_U = towerDirToWorld(1, 0, 0);
const T_V = towerDirToWorld(0, 1, 0);
const T_W = towerDirToWorld(0, 0, 1);

function worldToCam(p: Vec3): Vec3 {
  // Yaw around +Y, then pitch around +X.
  const x1 = p[0] * COS_YAW + p[2] * SIN_YAW;
  const y1 = p[1];
  const z1 = -p[0] * SIN_YAW + p[2] * COS_YAW;
  const x2 = x1;
  const y2 = y1 * COS_PITCH - z1 * SIN_PITCH;
  const z2 = y1 * SIN_PITCH + z1 * COS_PITCH;
  return [x2, y2, z2];
}

function camToWorldDir(d: Vec3): Vec3 {
  // Exact inverse of worldToCam: inverse pitch, then inverse yaw.
  const x1 = d[0];
  const y1 = d[1] * COS_PITCH + d[2] * SIN_PITCH;
  const z1 = -d[1] * SIN_PITCH + d[2] * COS_PITCH;
  return [x1 * COS_YAW - z1 * SIN_YAW, y1, x1 * SIN_YAW + z1 * COS_YAW];
}

function projectWorldNorm(p: Vec3): { x: number; y: number; cam: Vec3 } {
  const cam = worldToCam(p);
  const persp = FOCAL / Math.max(4, FOCAL - cam[2]);
  return { x: cam[0] * persp, y: -cam[1] * persp, cam };
}

function projectWorldToScreen(p: Vec3, layout: TowerViewportLayout): Point2D {
  const n = projectWorldNorm(p);
  return [
    layout.anchorX + n.x * layout.unitPx,
    layout.anchorY + n.y * layout.unitPx,
  ];
}

export function computeTowerLayout(w: number, h: number): TowerViewportLayout {
  const isMobile = w < 768;
  const pApex = projectWorldNorm(
    towerToWorld(0.14, V_SPIRE_TOP_W1, W_SPIRE_FRONT),
  );
  const pBase = projectWorldNorm(towerToWorld(0, 0, 0));
  const pTip = projectWorldNorm(
    towerToWorld(
      U_BEAM_LEFT,
      V_BEAM_CENTER,
      (W_BEAM_BACK + W_BEAM_FRONT) * 0.5,
    ),
  );

  const extremeCandidates: readonly Vec3[] = [
    // Hero ivory spire top corners
    towerToWorld(U_SPIRE_LEFT, V_SPIRE_TOP_W0, W_SPIRE_BACK),
    towerToWorld(U_SPIRE_RIGHT, V_SPIRE_TOP_W0, W_SPIRE_BACK),
    towerToWorld(U_SPIRE_LEFT, V_SPIRE_TOP_W1, W_SPIRE_FRONT),
    towerToWorld(U_SPIRE_RIGHT, V_SPIRE_TOP_W1, W_SPIRE_FRONT),
    // Razor-thin ivory deck right/left extreme corners
    towerToWorld(U_DECK_RIGHT, V_DECK_TOP, W_DECK_FRONT),
    towerToWorld(U_DECK_RIGHT, V_DECK_BOT, W_DECK_FRONT),
    towerToWorld(U_DECK_RIGHT, V_DECK_TOP, W_DECK_BACK),
    towerToWorld(U_DECK_RIGHT, V_DECK_BOT, W_DECK_BACK),
    towerToWorld(U_DECK_LEFT, V_DECK_TOP, W_DECK_BACK),
    towerToWorld(U_DECK_LEFT, V_DECK_BOT, W_DECK_FRONT),
    // Hero red cantilever left tip corners
    towerToWorld(U_BEAM_LEFT, V_BEAM_BOT, W_BEAM_BACK),
    towerToWorld(U_BEAM_LEFT, V_BEAM_TOP, W_BEAM_BACK),
    towerToWorld(U_BEAM_LEFT, V_BEAM_BOT, W_BEAM_FRONT),
    towerToWorld(U_BEAM_LEFT, V_BEAM_TOP, W_BEAM_FRONT),
    // Lower front-left steel base corner
    towerToWorld(-0.58, V_BASE_DEEP, -1.86),
    towerToWorld(-0.58, V_BASE_DEEP, 0.16),
    // Right red counterweight tail corners (strictly coaxial with front beam)
    towerToWorld(U_TAIL_RIGHT, V_BEAM_BOT, W_BEAM_FRONT),
    towerToWorld(U_TAIL_RIGHT, V_BEAM_TOP, W_BEAM_FRONT),
    towerToWorld(U_TAIL_RIGHT, V_BEAM_BOT, W_BEAM_BACK),
    // Rear black and rear steel top corners
    towerToWorld(1.32, 7.38, 1.14),
    towerToWorld(1.32, 7.12, -0.5),
    towerToWorld(0.78, 9.92, 1.28),
  ];
  const extremeXs = extremeCandidates.map((pt) => projectWorldNorm(pt).x);
  const dxApexRight = Math.max(0, ...extremeXs.map((x) => x - pApex.x));
  const dxApexLeft = Math.max(0, ...extremeXs.map((x) => pApex.x - x));

  const dyApexBase = Math.max(0.01, pBase.y - pApex.y);
  const dxApexTip = Math.max(0.01, pApex.x - pTip.x);

  if (isMobile) {
    const targetHeight = h * 0.72;
    const maxSpanX = w * 0.84;
    const unitPx = Math.min(
      targetHeight / dyApexBase,
      maxSpanX / Math.max(0.01, dxApexLeft + dxApexRight),
    );
    const apexX = Math.min(w * 0.92, w - 8 - dxApexRight * unitPx);
    const baseY = h * 0.92;
    const anchorX = apexX - pApex.x * unitPx;
    const anchorY = baseY - pBase.y * unitPx;
    return {
      width: w,
      height: h,
      isMobile: true,
      unitPx,
      anchorX,
      anchorY,
      apexX,
      apexY: anchorY + pApex.y * unitPx,
      baseX: anchorX + pBase.x * unitPx,
      baseY,
      tipX: anchorX + pTip.x * unitPx,
      tipY: anchorY + pTip.y * unitPx,
    };
  }

  const maxRightX = w - FRAME_CORNER_PAD;
  const apexY = Math.max(76, h * 0.088);
  const heightUnit = (h * 0.96) / dyApexBase;
  const minTipX = w * 0.24;
  const maxWidthUnit = Math.max(
    10,
    (maxRightX - minTipX) / (dxApexTip + dxApexRight),
  );
  const unitPx = Math.min(heightUnit, maxWidthUnit);
  const apexX = maxRightX - dxApexRight * unitPx;
  const anchorX = apexX - pApex.x * unitPx;
  const anchorY = apexY - pApex.y * unitPx;

  return {
    width: w,
    height: h,
    isMobile: false,
    unitPx,
    anchorX,
    anchorY,
    apexX,
    apexY,
    baseX: anchorX + pBase.x * unitPx,
    baseY: anchorY + pBase.y * unitPx,
    tipX: anchorX + pTip.x * unitPx,
    tipY: anchorY + pTip.y * unitPx,
  };
}

function createEmptyBucket(): Bucket {
  return { polys: [], lines: [] };
}

function extendBBox(box: BBox2D, pt: Point2D): void {
  if (pt[0] < box.minX) box.minX = pt[0];
  if (pt[1] < box.minY) box.minY = pt[1];
  if (pt[0] > box.maxX) box.maxX = pt[0];
  if (pt[1] > box.maxY) box.maxY = pt[1];
}

function createBBox(): BBox2D {
  return { minX: Infinity, minY: Infinity, maxX: -Infinity, maxY: -Infinity };
}

function polyNormalWorld(verts: readonly Vec3[]): Vec3 {
  if (verts.length < 3) return [0, 0, 1];
  const e1 = sub3(verts[1], verts[0]);
  const e2 = sub3(verts[2], verts[0]);
  return norm3(cross3(e1, e2));
}

function buildUprightProunBasis(): { u: Vec3; v: Vec3; w: Vec3 } {
  // Upright axonometric Proun space in camera view: yaw +45 deg around screen-up, pitch +34 deg
  // compensates for the cube's elevated sky position so the top bone-white diamond reads crisply.
  const yaw = (45 * Math.PI) / 180;
  const pitch = (34 * Math.PI) / 180;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const rot = (x: number, y: number, z: number): Vec3 => {
    const x1 = x * cy + z * sy;
    const y1 = y;
    const z1 = -x * sy + z * cy;
    return [x1, y1 * cp - z1 * sp, y1 * sp + z1 * cp];
  };
  return {
    u: norm3(camToWorldDir(rot(1, 0, 0))),
    v: norm3(camToWorldDir(rot(0, 1, 0))),
    w: norm3(camToWorldDir(rot(0, 0, 1))),
  };
}

export function buildProunTowerGeometry(
  w: number,
  h: number,
): TowerSceneGeometry {
  const layout = computeTowerLayout(w, h);
  const buckets: Bucket[] = Array.from({ length: 7 }, () =>
    createEmptyBucket(),
  );
  const frontBucket = createEmptyBucket();

  let rawQuadCount = 0;
  let keptQuadCount = 0;
  let monolithSlabs = 0;
  let cantileverElements = 0;

  const getBucket = (idx: number): Bucket =>
    idx === 8 ? frontBucket : buckets[idx];

  const emitPoly = (
    bucketIdx: number,
    verts: readonly Vec3[],
    material: MaterialKey,
    strokeKind: Poly3D["strokeKind"] = "ink",
    lineWidth = 1.2,
    opts?: {
      cullBackface?: boolean;
      expectedOutward?: Vec3;
      lineJoin?: CanvasLineJoin;
      zBias?: number;
    },
  ) => {
    rawQuadCount += 1;
    let ordered = verts;
    let nWorld = polyNormalWorld(ordered);
    if (opts?.expectedOutward && dot3(nWorld, opts.expectedOutward) < 0) {
      ordered = [...ordered].reverse();
      nWorld = scale3(nWorld, -1);
    }
    const camVerts = ordered.map(worldToCam);
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i < camVerts.length; i++) {
      cx += camVerts[i][0];
      cy += camVerts[i][1];
      cz += camVerts[i][2];
    }
    const invN = 1 / Math.max(1, camVerts.length);
    const centerCam: Vec3 = [cx * invN, cy * invN, cz * invN];
    const nCam = worldToCam(nWorld);
    const cull = opts?.cullBackface ?? true;
    if (cull) {
      const viewVec: Vec3 = [
        -centerCam[0],
        -centerCam[1],
        FOCAL - centerCam[2],
      ];
      if (dot3(nCam, viewVec) <= 0.0001) {
        return;
      }
    }
    keptQuadCount += 1;
    const pts = ordered.map((v) => projectWorldToScreen(v, layout));
    getBucket(bucketIdx).polys.push({
      pts,
      normalWorld: nWorld,
      normalCam: nCam,
      centerCam,
      zSort: centerCam[2] + (opts?.zBias ?? 0),
      material,
      strokeKind,
      lineWidth,
      lineJoin: opts?.lineJoin,
      cullBackface: cull,
    });
  };

  const emitLine = (
    bucketIdx: number,
    aW: Vec3,
    bW: Vec3,
    colorKind: Line3D["colorKind"],
    lineWidth: number,
    opts?: { dash?: readonly number[]; cap?: CanvasLineCap; zBias?: number },
  ) => {
    const ca = worldToCam(aW);
    const cb = worldToCam(bW);
    getBucket(bucketIdx).lines.push({
      a: projectWorldToScreen(aW, layout),
      b: projectWorldToScreen(bW, layout),
      zSort: (ca[2] + cb[2]) * 0.5 + (opts?.zBias ?? 0),
      colorKind,
      lineWidth,
      dash: opts?.dash,
      cap: opts?.cap,
    });
  };

  const addBox = (
    bucketIdx: number,
    center: Vec3,
    axisU: Vec3,
    axisV: Vec3,
    axisW: Vec3,
    hu: number,
    hv: number,
    hw: number,
    material: MaterialKey,
    strokeKind: Poly3D["strokeKind"] = "ink",
    lineWidth = 1.2,
    zBias = 0,
  ) => {
    const u = scale3(axisU, hu);
    const v = scale3(axisV, hv);
    const ww = scale3(axisW, hw);
    const p = (su: number, sv: number, sw: number): Vec3 =>
      add3(center, add3(scale3(u, su), add3(scale3(v, sv), scale3(ww, sw))));

    const faces: readonly { verts: readonly Vec3[]; out: Vec3 }[] = [
      {
        verts: [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
        out: axisW,
      },
      {
        verts: [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)],
        out: scale3(axisW, -1),
      },
      {
        verts: [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)],
        out: axisU,
      },
      {
        verts: [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)],
        out: scale3(axisU, -1),
      },
      {
        verts: [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)],
        out: axisV,
      },
      {
        verts: [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
        out: scale3(axisV, -1),
      },
    ];
    for (let i = 0; i < faces.length; i++) {
      emitPoly(bucketIdx, faces[i].verts, material, strokeKind, lineWidth, {
        expectedOutward: faces[i].out,
        zBias,
      });
    }
  };

  // Watertight architectural monolith slab broad along w with oblique top cut sloping w0 -> w1.
  // layerOrder * 20 guarantees deterministic architectural back-to-front ordering while depth-sorting
  // each individual slab's own 6 faces accurately.
  const addMonolithSlab = (
    bucketIdx: number,
    layerOrder: number,
    u0: number,
    u1: number,
    vBot: number,
    vTopW0: number,
    vTopW1: number,
    w0: number,
    w1: number,
    material: MaterialKey,
    strokeKind: Poly3D["strokeKind"],
    lineWidth: number,
    opts?: {
      faceFilter?: "all" | "bottomOnly" | "sidesOnly" | "noBottom";
      rimFrontCorner?: boolean;
    },
  ) => {
    const p000 = towerToWorld(u0, vBot, w0);
    const p100 = towerToWorld(u1, vBot, w0);
    const p110 = towerToWorld(u1, vTopW0, w0);
    const p010 = towerToWorld(u0, vTopW0, w0);
    const p001 = towerToWorld(u0, vBot, w1);
    const p101 = towerToWorld(u1, vBot, w1);
    const p111 = towerToWorld(u1, vTopW1, w1);
    const p011 = towerToWorld(u0, vTopW1, w1);

    const topOut = towerDirToWorld(0, w1 - w0, vTopW0 - vTopW1);
    const zBias = layerOrder * 20;
    const filter = opts?.faceFilter ?? "all";

    if (filter === "bottomOnly") {
      emitPoly(
        bucketIdx,
        [p000, p100, p101, p001],
        material,
        strokeKind,
        lineWidth,
        { expectedOutward: scale3(T_V, -1), zBias },
      );
      return;
    }

    // Front (+w)
    emitPoly(
      bucketIdx,
      [p001, p101, p111, p011],
      material,
      strokeKind,
      lineWidth,
      { expectedOutward: T_W, zBias },
    );
    // Back (-w)
    emitPoly(
      bucketIdx,
      [p100, p000, p010, p110],
      material,
      strokeKind,
      lineWidth,
      { expectedOutward: scale3(T_W, -1), zBias },
    );
    // Left (-u)
    emitPoly(
      bucketIdx,
      [p000, p001, p011, p010],
      material,
      strokeKind,
      lineWidth,
      { expectedOutward: scale3(T_U, -1), zBias },
    );
    // Right (+u)
    emitPoly(
      bucketIdx,
      [p101, p100, p110, p111],
      material,
      strokeKind,
      lineWidth,
      { expectedOutward: T_U, zBias },
    );

    if (filter === "all" || filter === "noBottom") {
      // Top (oblique cut sweeping up-right along +w)
      emitPoly(
        bucketIdx,
        [p011, p111, p110, p010],
        material,
        strokeKind,
        lineWidth,
        { expectedOutward: topOut, zBias },
      );
    }

    if (filter === "all") {
      // Bottom (-v)
      emitPoly(
        bucketIdx,
        [p000, p100, p101, p001],
        material,
        strokeKind,
        lineWidth,
        { expectedOutward: scale3(T_V, -1), zBias },
      );
    }

    if (opts?.rimFrontCorner) {
      emitLine(bucketIdx, p001, p011, "rim", 1.1, { zBias: zBias + 0.15 });
    }
  };

  // =========================================================================
  // Floating Proun Wireframe Cube & Inner Vermilion Core coordinate setup
  // =========================================================================
  const cubeBasis = buildUprightProunBasis();
  const cubeCenter = towerToWorld(-2.58, 6.26, -0.5);
  const cageHalf = 0.84;
  const tubeHalf = 0.056;
  const coreHalf = 0.42;

  const cubeCornerWorld = (sx: number, sy: number, sz: number): Vec3 =>
    add3(
      cubeCenter,
      add3(
        scale3(cubeBasis.u, sx * cageHalf),
        add3(
          scale3(cubeBasis.v, sy * cageHalf),
          scale3(cubeBasis.w, sz * cageHalf),
        ),
      ),
    );

  const cageBBox = createBBox();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        extendBBox(
          cageBBox,
          projectWorldToScreen(cubeCornerWorld(sx, sy, sz), layout),
        );
      }
    }
  }
  const coreBBoxRest = createBBox();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const p = add3(
          cubeCenter,
          add3(
            scale3(cubeBasis.u, sx * coreHalf),
            add3(
              scale3(cubeBasis.v, sy * coreHalf),
              scale3(cubeBasis.w, sz * coreHalf),
            ),
          ),
        );
        extendBBox(coreBBoxRest, projectWorldToScreen(p, layout));
      }
    }
  }

  // =========================================================================
  // BUCKET 0 — Intentionally empty (zero stray wires/lines, faithful to preview)
  // =========================================================================

  // =========================================================================
  // BUCKET 1 — Strictly coaxial red counterweight tail (identical v & w as front beam)
  // =========================================================================
  addMonolithSlab(
    1,
    0,
    U_TAIL_LEFT,
    U_TAIL_RIGHT,
    V_BEAM_BOT,
    V_BEAM_TOP,
    V_BEAM_TOP,
    W_BEAM_BACK,
    W_BEAM_FRONT,
    "redBeam",
    "ink",
    1.25,
  );
  cantileverElements += 1;

  // =========================================================================
  // BUCKET 2 — 4 clean upper vertical monolith slabs rising OUT OF deck (back-to-front by u)
  // Drawn before the full deck so the deck soffit and fascia cleanly cap all lower edges.
  // =========================================================================
  addMonolithSlab(
    2,
    0,
    0.84,
    1.32,
    V_DECK_TOP,
    7.12,
    7.38,
    -0.5,
    1.14,
    "blackSlab",
    "darkEdge",
    1.25,
    { faceFilter: "noBottom", rimFrontCorner: true },
  );
  monolithSlabs += 1;

  addMonolithSlab(
    2,
    1,
    0.42,
    0.78,
    V_DECK_TOP,
    9.54,
    9.92,
    -0.3,
    1.28,
    "steelSlab",
    "ink",
    1.25,
    { faceFilter: "noBottom" },
  );
  monolithSlabs += 1;

  // Hero bone-ivory main spire slab (broad along w, iconic oblique peak).
  addMonolithSlab(
    2,
    2,
    U_SPIRE_LEFT,
    U_SPIRE_RIGHT,
    V_DECK_TOP,
    V_SPIRE_TOP_W0,
    V_SPIRE_TOP_W1,
    W_SPIRE_BACK,
    W_SPIRE_FRONT,
    "ivorySlab",
    "ink",
    1.3,
    { faceFilter: "noBottom" },
  );
  monolithSlabs += 1;

  // Dark vertical shadow recess separating front steel fin from hero ivory spire.
  addMonolithSlab(
    2,
    3,
    -0.12,
    U_SPIRE_LEFT,
    V_DECK_TOP,
    8.7,
    9.02,
    -1.7,
    0.18,
    "blackSlab",
    "ink",
    1.0,
    { faceFilter: "noBottom" },
  );

  // Foreground-left cool steel shear fin flanking the floating Proun cage.
  addMonolithSlab(
    2,
    4,
    -0.58,
    -0.12,
    V_DECK_TOP,
    8.66,
    9.02,
    -1.86,
    0.16,
    "steelSlab",
    "ink",
    1.25,
    { faceFilter: "noBottom" },
  );
  monolithSlabs += 1;

  // =========================================================================
  // BUCKET 3 — Full solid cantilevered ivory deck (matte-black soffit + ivory fascia)
  // =========================================================================
  addMonolithSlab(
    3,
    0,
    U_DECK_LEFT,
    U_DECK_RIGHT,
    V_DECK_BOT,
    V_DECK_TOP,
    V_DECK_TOP,
    W_DECK_BACK,
    W_DECK_FRONT,
    "deckSlab",
    "darkEdge",
    1.15,
    { faceFilter: "bottomOnly" },
  );
  addMonolithSlab(
    3,
    1,
    U_DECK_LEFT,
    U_DECK_RIGHT,
    V_DECK_BOT,
    V_DECK_TOP,
    V_DECK_TOP,
    W_DECK_BACK,
    W_DECK_FRONT,
    "deckSlab",
    "ink",
    1.3,
    { faceFilter: "sidesOnly" },
  );
  cantileverElements += 1;

  // =========================================================================
  // BUCKET 4 — 4 clean lower vertical monolith slabs beneath deck (back-to-front by u)
  // Drawn after the deck soffit so lower piers rise cleanly up to the underside.
  // =========================================================================
  addMonolithSlab(
    4,
    0,
    0.84,
    1.32,
    V_BASE_DEEP,
    V_DECK_BOT,
    V_DECK_BOT,
    -0.5,
    1.14,
    "blackSlab",
    "darkEdge",
    1.2,
    { rimFrontCorner: true },
  );
  addMonolithSlab(
    4,
    1,
    0.4,
    0.78,
    V_BASE_DEEP,
    V_DECK_BOT,
    V_DECK_BOT,
    -0.3,
    1.28,
    "pierSlab",
    "darkEdge",
    1.2,
    { rimFrontCorner: true },
  );
  // Continuous lower hero ivory slab with unstroked cast shadow directly beneath deck overhang.
  addMonolithSlab(
    4,
    2,
    U_SPIRE_LEFT,
    U_SPIRE_RIGHT,
    V_BASE_DEEP,
    V_DECK_BOT,
    V_DECK_BOT,
    -1.16,
    1.32,
    "ivorySlab",
    "ink",
    1.25,
  );
  emitPoly(
    4,
    [
      towerToWorld(U_SPIRE_LEFT - 0.002, V_DECK_BOT - 0.56, -1.15),
      towerToWorld(U_SPIRE_LEFT - 0.002, V_DECK_BOT - 0.56, 1.31),
      towerToWorld(U_SPIRE_LEFT - 0.002, V_DECK_BOT - 0.01, 1.31),
      towerToWorld(U_SPIRE_LEFT - 0.002, V_DECK_BOT - 0.01, -1.15),
    ],
    "ivoryDeckShadow",
    "none",
    0,
    { expectedOutward: scale3(T_U, -1), zBias: 3 * 20 },
  );
  emitPoly(
    4,
    [
      towerToWorld(U_SPIRE_LEFT, V_DECK_BOT - 0.56, 1.322),
      towerToWorld(U_SPIRE_RIGHT, V_DECK_BOT - 0.56, 1.322),
      towerToWorld(U_SPIRE_RIGHT, V_DECK_BOT - 0.01, 1.322),
      towerToWorld(U_SPIRE_LEFT, V_DECK_BOT - 0.01, 1.322),
    ],
    "ivoryDeckShadow",
    "none",
    0,
    { expectedOutward: T_W, zBias: 3 * 20 },
  );
  // Continuous lower front-left steel slab with unstroked deck & red-beam cast shadows.
  addMonolithSlab(
    4,
    4,
    -0.58,
    -0.1,
    V_BASE_DEEP,
    V_DECK_BOT,
    V_DECK_BOT,
    -1.86,
    0.16,
    "steelSlab",
    "ink",
    1.25,
  );
  emitPoly(
    4,
    [
      towerToWorld(-0.582, V_DECK_BOT - 0.48, -1.85),
      towerToWorld(-0.582, V_DECK_BOT - 0.48, 0.15),
      towerToWorld(-0.582, V_DECK_BOT - 0.01, 0.15),
      towerToWorld(-0.582, V_DECK_BOT - 0.01, -1.85),
    ],
    "steelDeckShadow",
    "none",
    0,
    { expectedOutward: scale3(T_U, -1), zBias: 5 * 20 },
  );
  emitPoly(
    4,
    [
      towerToWorld(-0.58, V_DECK_BOT - 0.48, 0.162),
      towerToWorld(-0.1, V_DECK_BOT - 0.48, 0.162),
      towerToWorld(-0.1, V_DECK_BOT - 0.01, 0.162),
      towerToWorld(-0.58, V_DECK_BOT - 0.01, 0.162),
    ],
    "steelDeckShadow",
    "none",
    0,
    { expectedOutward: T_W, zBias: 5 * 20 },
  );
  // Crisp dark cast-shadow band directly beneath the overhanging vermilion cantilever slab.
  emitPoly(
    4,
    [
      towerToWorld(-0.583, V_BEAM_BOT - 0.34, -0.62),
      towerToWorld(-0.583, V_BEAM_BOT - 0.34, 0.155),
      towerToWorld(-0.583, V_BEAM_BOT + 0.04, 0.155),
      towerToWorld(-0.583, V_BEAM_BOT + 0.04, -0.62),
    ],
    "black",
    "none",
    0,
    { expectedOutward: scale3(T_U, -1), zBias: 6 * 20 },
  );

  // =========================================================================
  // BUCKET 5 — Anchor portal collar + hero left cantilever vermilion solid slab
  // =========================================================================
  // Recessed matte-black penetration portal collar anchoring the beam cleanly into the ivory spire.
  addMonolithSlab(
    5,
    0,
    -0.06,
    0.06,
    V_BEAM_BOT - 0.06,
    V_BEAM_TOP + 0.06,
    V_BEAM_TOP + 0.06,
    W_BEAM_BACK - 0.04,
    W_BEAM_FRONT + 0.04,
    "blackSlab",
    "darkEdge",
    1.15,
  );
  addMonolithSlab(
    5,
    1,
    U_BEAM_LEFT,
    U_BEAM_RIGHT_CUT,
    V_BEAM_BOT,
    V_BEAM_TOP,
    V_BEAM_TOP,
    W_BEAM_BACK,
    W_BEAM_FRONT,
    "redBeam",
    "ink",
    1.3,
  );
  cantileverElements += 1;

  // =========================================================================
  // BUCKET 6 — Floating Proun wireframe cube rear square-section frame bars
  // =========================================================================
  const cubeCorners: { key: Vec3; pos: Vec3; zCam: number }[] = [];
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pos = cubeCornerWorld(sx, sy, sz);
        cubeCorners.push({ key: [sx, sy, sz], pos, zCam: worldToCam(pos)[2] });
      }
    }
  }
  cubeCorners.sort((a, b) => a.zCam - b.zCam);
  const farCorner = cubeCorners[0];
  const nearCorner = cubeCorners[cubeCorners.length - 1];

  const rearNeighbors: readonly Vec3[] = [
    [-farCorner.key[0], farCorner.key[1], farCorner.key[2]],
    [farCorner.key[0], -farCorner.key[1], farCorner.key[2]],
    [farCorner.key[0], farCorner.key[1], -farCorner.key[2]],
  ];
  for (const nk of rearNeighbors) {
    const p1 = cubeCornerWorld(nk[0], nk[1], nk[2]);
    const isU = nk[0] !== farCorner.key[0];
    const isV = nk[1] !== farCorner.key[1];
    const mid = lerp3(farCorner.pos, p1, 0.5);
    const barHalf = cageHalf - tubeHalf * 0.14;
    const thick = tubeHalf * 0.62;
    addBox(
      6,
      mid,
      cubeBasis.u,
      cubeBasis.v,
      cubeBasis.w,
      isU ? barHalf : thick,
      isV ? barHalf : thick,
      !isU && !isV ? barHalf : thick,
      "steelSlab",
      "ink",
      1.05,
    );
  }

  // =========================================================================
  // BUCKET 8 — Floating Proun wireframe cube FRONT extruded mitered rings
  // =========================================================================
  const emitMiteredFrameRing = (
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    outward: Vec3,
    inwardDepthDir: Vec3,
    material: MaterialKey,
    insetRatio: number,
    zBias: number,
  ) => {
    const c = scale3(add3(add3(p0, p1), add3(p2, p3)), 0.25);
    const outer = [p0, p1, p2, p3] as const;
    const inner = outer.map((p) =>
      lerp3(p, c, insetRatio),
    ) as unknown as readonly [Vec3, Vec3, Vec3, Vec3];
    const wallDepth = 0.055;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const wi = add3(inner[i], scale3(inwardDepthDir, wallDepth));
      const wj = add3(inner[j], scale3(inwardDepthDir, wallDepth));
      emitPoly(
        8,
        [inner[i], inner[j], wj, wi],
        "steelDeckShadow",
        "ink",
        0.75,
        {
          cullBackface: false,
          zBias: zBias - 0.025,
        },
      );
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      emitPoly(
        8,
        [outer[i], outer[j], inner[j], inner[i]],
        material,
        "none",
        0,
        { expectedOutward: outward, zBias },
      );
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      emitLine(8, outer[i], outer[j], "ink", 1.25, { zBias: zBias + 0.015 });
      emitLine(8, inner[i], inner[j], "ink", 1.15, { zBias: zBias + 0.015 });
    }
  };

  const nU = nearCorner.key[0];
  const nV = nearCorner.key[1];
  const nW = nearCorner.key[2];

  const topNormal = scale3(cubeBasis.v, nV);
  const faceAOut = scale3(cubeBasis.u, nU);
  const faceBOut = scale3(cubeBasis.w, nW);

  const faceTop: readonly [Vec3, Vec3, Vec3, Vec3] = [
    cubeCornerWorld(-1, nV, -1),
    cubeCornerWorld(1, nV, -1),
    cubeCornerWorld(1, nV, 1),
    cubeCornerWorld(-1, nV, 1),
  ];
  const faceA: readonly [Vec3, Vec3, Vec3, Vec3] = [
    cubeCornerWorld(nU, -1, -1),
    cubeCornerWorld(nU, -1, 1),
    cubeCornerWorld(nU, 1, 1),
    cubeCornerWorld(nU, 1, -1),
  ];
  const faceB: readonly [Vec3, Vec3, Vec3, Vec3] = [
    cubeCornerWorld(-1, -1, nW),
    cubeCornerWorld(1, -1, nW),
    cubeCornerWorld(1, 1, nW),
    cubeCornerWorld(-1, 1, nW),
  ];

  const ax = projectWorldToScreen(
    scale3(add3(faceA[0], faceA[2]), 0.5),
    layout,
  )[0];
  const bx = projectWorldToScreen(
    scale3(add3(faceB[0], faceB[2]), 0.5),
    layout,
  )[0];
  const leftFace =
    ax < bx ? { pts: faceA, out: faceAOut } : { pts: faceB, out: faceBOut };
  const rightFace =
    ax < bx ? { pts: faceB, out: faceBOut } : { pts: faceA, out: faceAOut };

  emitMiteredFrameRing(
    leftFace.pts[0],
    leftFace.pts[1],
    leftFace.pts[2],
    leftFace.pts[3],
    leftFace.out,
    scale3(leftFace.out, -1),
    "white",
    0.14,
    0.04,
  );
  emitMiteredFrameRing(
    rightFace.pts[0],
    rightFace.pts[1],
    rightFace.pts[2],
    rightFace.pts[3],
    rightFace.out,
    scale3(rightFace.out, -1),
    "cageRight",
    0.14,
    0.045,
  );
  emitMiteredFrameRing(
    faceTop[0],
    faceTop[1],
    faceTop[2],
    faceTop[3],
    topNormal,
    scale3(topNormal, -1),
    "white",
    0.135,
    0.055,
  );
  emitLine(8, nearCorner.pos, cubeCornerWorld(nU, -nV, nW), "ink", 1.35, {
    zBias: 0.09,
  });

  // Depth-sort primitives inside each bucket so painters' order is exact in every view.
  for (const b of buckets) {
    b.polys.sort((a, b2) => a.zSort - b2.zSort);
    b.lines.sort((a, b2) => a.zSort - b2.zSort);
  }
  frontBucket.polys.sort((a, b2) => a.zSort - b2.zSort);
  frontBucket.lines.sort((a, b2) => a.zSort - b2.zSort);

  return {
    layout,
    backBuckets: buckets,
    frontBucket,
    coreCube: {
      centerWorld: cubeCenter,
      basisU: cubeBasis.u,
      basisV: cubeBasis.v,
      basisW: cubeBasis.w,
      half: coreHalf,
      bboxRest: coreBBoxRest,
    },
    cageBBox,
    stats: {
      monolithSlabs,
      cantileverElements,
      rawQuadCount,
      keptQuadCount,
    },
    crownRadiusPx: APEX_SPAN * layout.unitPx,
  };
}

function parseRgb(triplet: string): [number, number, number] {
  const parts = triplet.split(",");
  return [Number(parts[0]) || 0, Number(parts[1]) || 0, Number(parts[2]) || 0];
}

function mixRgb(a: string, b: string, t: number, alpha: number): string {
  const k = Math.min(1, Math.max(0, t));
  const [r0, g0, b0] = parseRgb(a);
  const [r1, g1, b1] = parseRgb(b);
  const r = Math.round(r0 + (r1 - r0) * k);
  const g = Math.round(g0 + (g1 - g0) * k);
  const bl = Math.round(b0 + (b1 - b0) * k);
  return `rgba(${r}, ${g}, ${bl}, ${alpha.toFixed(3)})`;
}

function shadeMaterial(
  material: MaterialKey,
  nWorld: Vec3,
  pal: TowerPalette,
  alpha: number,
): string {
  const a = alpha.toFixed(3);
  const du = dot3(nWorld, T_U);
  const dv = dot3(nWorld, T_V);
  const dw = dot3(nWorld, T_W);
  switch (material) {
    case "ivorySlab":
      if (du < -0.5) return `rgba(${pal.white}, ${a})`;
      if (dv < -0.5) return `rgba(${pal.black}, ${a})`;
      if (dw > 0.5) {
        return `rgba(${pal.isNight ? pal.steel : pal.steelHi}, ${a})`;
      }
      return `rgba(${pal.white}, ${a})`;
    case "ivoryDeckShadow":
      if (du < -0.5) {
        return mixRgb(pal.steel, pal.steelHi, pal.isNight ? 0.5 : 0.25, alpha);
      }
      if (dw > 0.5) return `rgba(${pal.steelDark}, ${a})`;
      return `rgba(${pal.black}, ${a})`;
    case "deckSlab":
      if (dv < -0.5) return `rgba(${pal.black}, ${a})`;
      if (du < -0.5) return `rgba(${pal.white}, ${a})`;
      if (dw > 0.5) {
        return mixRgb(pal.white, pal.steelHi, pal.isNight ? 0.08 : 0.06, alpha);
      }
      return `rgba(${pal.white}, ${a})`;
    case "steelSlab":
      if (du < -0.5) return `rgba(${pal.steelHi}, ${a})`;
      if (dv < -0.5) return `rgba(${pal.black}, ${a})`;
      if (dw > 0.5) return `rgba(${pal.steelDark}, ${a})`;
      return `rgba(${pal.steel}, ${a})`;
    case "steelDeckShadow":
      if (du < -0.5) return `rgba(${pal.steelDark}, ${a})`;
      return `rgba(${pal.black}, ${a})`;
    case "pierSlab":
      if (du < -0.5) return `rgba(${pal.steelDark}, ${a})`;
      return `rgba(${pal.black}, ${a})`;
    case "blackSlab":
      if (du < -0.5) {
        return mixRgb(
          pal.black,
          pal.steelDark,
          pal.isNight ? 0.28 : 0.14,
          alpha,
        );
      }
      return `rgba(${pal.black}, ${a})`;
    case "redBeam":
      if (du < -0.5) return `rgba(${pal.vermilionHi}, ${a})`;
      if (dv < -0.5) return `rgba(${pal.black}, ${a})`;
      if (dw > 0.5) return `rgba(${pal.vermilion}, ${a})`;
      if (du > 0.5) return `rgba(${pal.vermilionLo}, ${a})`;
      return `rgba(${pal.vermilionHi}, ${a})`;
    case "cageRight":
      return mixRgb(pal.white, pal.steelHi, pal.isNight ? 0.36 : 0.32, alpha);
    case "white":
      return `rgba(${pal.white}, ${a})`;
    case "black":
      return `rgba(${pal.black}, ${a})`;
  }
}

function strokeForKind(
  kind: Poly3D["strokeKind"],
  pal: TowerPalette,
  alpha: number,
): string | null {
  if (kind === "none") return null;
  if (kind === "darkEdge") {
    return pal.isNight
      ? `rgba(${pal.wire}, ${(0.28 * alpha).toFixed(3)})`
      : `rgba(${pal.ink}, ${(0.94 * alpha).toFixed(3)})`;
  }
  return `rgba(${pal.ink}, ${(0.96 * alpha).toFixed(3)})`;
}

function lineColorForKind(
  kind: Line3D["colorKind"],
  pal: TowerPalette,
  alpha: number,
): string {
  switch (kind) {
    case "wire":
      return `rgba(${pal.wire}, ${((pal.isNight ? 0.72 : 0.9) * alpha).toFixed(3)})`;
    case "rim":
      return `rgba(${pal.rim}, ${((pal.isNight ? 0.88 : 0.96) * alpha).toFixed(3)})`;
    case "draft":
      return `rgba(${pal.line}, ${((pal.isNight ? 0.24 : 0.32) * alpha).toFixed(3)})`;
    case "ink":
      return `rgba(${pal.ink}, ${(0.95 * alpha).toFixed(3)})`;
  }
}

function tracePoly(
  ctx: CanvasRenderingContext2D,
  pts: readonly Point2D[],
): void {
  if (pts.length === 0) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
}

function drawBucket(
  ctx: CanvasRenderingContext2D,
  bucket: Bucket,
  pal: TowerPalette,
  alphaScale: number,
): void {
  let li = 0;
  let pi = 0;
  let isDashed = false;
  while (li < bucket.lines.length || pi < bucket.polys.length) {
    const nextLine = bucket.lines[li];
    const nextPoly = bucket.polys[pi];
    if (nextLine && (!nextPoly || nextLine.zSort <= nextPoly.zSort)) {
      ctx.strokeStyle = lineColorForKind(nextLine.colorKind, pal, alphaScale);
      ctx.lineWidth = nextLine.lineWidth;
      ctx.lineCap = nextLine.cap ?? "butt";
      if (nextLine.dash && nextLine.dash.length > 0) {
        ctx.setLineDash([...nextLine.dash]);
        isDashed = true;
      } else if (isDashed) {
        ctx.setLineDash([]);
        isDashed = false;
      }
      ctx.beginPath();
      ctx.moveTo(nextLine.a[0], nextLine.a[1]);
      ctx.lineTo(nextLine.b[0], nextLine.b[1]);
      ctx.stroke();
      li += 1;
    } else if (nextPoly) {
      tracePoly(ctx, nextPoly.pts);
      ctx.fillStyle = shadeMaterial(
        nextPoly.material,
        nextPoly.normalWorld,
        pal,
        alphaScale,
      );
      ctx.fill();
      const stroke = strokeForKind(nextPoly.strokeKind, pal, alphaScale);
      if (stroke && nextPoly.lineWidth > 0) {
        if (isDashed) {
          ctx.setLineDash([]);
          isDashed = false;
        }
        ctx.strokeStyle = stroke;
        ctx.lineWidth = nextPoly.lineWidth;
        ctx.lineJoin = nextPoly.lineJoin ?? "miter";
        ctx.stroke();
      }
      pi += 1;
    }
  }
  if (isDashed) {
    ctx.setLineDash([]);
  }
}

export function renderTowerBackBucket(
  ctx: CanvasRenderingContext2D,
  geom: TowerSceneGeometry,
  pal: TowerPalette,
  bucketIndex: number,
  alphaScale = 1,
): void {
  const bucket = geom.backBuckets[bucketIndex];
  if (!bucket) return;
  ctx.save();
  ctx.miterLimit = 2.6;
  drawBucket(ctx, bucket, pal, alphaScale);
  ctx.restore();
}

export function renderTowerBackLayer(
  ctx: CanvasRenderingContext2D,
  geom: TowerSceneGeometry,
  pal: TowerPalette,
  alphaScale = 1,
): void {
  ctx.save();
  ctx.miterLimit = 2.6;
  for (let i = 0; i < geom.backBuckets.length; i++) {
    drawBucket(ctx, geom.backBuckets[i], pal, alphaScale);
  }
  ctx.restore();
}

export function renderTowerFrontLayer(
  ctx: CanvasRenderingContext2D,
  geom: TowerSceneGeometry,
  pal: TowerPalette,
  alphaScale = 1,
): void {
  ctx.save();
  ctx.miterLimit = 2.6;
  drawBucket(ctx, geom.frontBucket, pal, alphaScale);
  ctx.restore();
}

export type ProunCoreDynamicState = {
  scroll?: number;
  pointerX?: number;
  pointerY?: number;
  transmitting?: number;
  coreSpin?: number;
  coreFloatPhase?: number;
};

function rotateAroundAxis(vec: Vec3, axis: Vec3, angleRad: number): Vec3 {
  const c = Math.cos(angleRad);
  const s = Math.sin(angleRad);
  const d = dot3(axis, vec);
  const cr = cross3(axis, vec);
  return [
    vec[0] * c + cr[0] * s + axis[0] * d * (1 - c),
    vec[1] * c + cr[1] * s + axis[1] * d * (1 - c),
    vec[2] * c + cr[2] * s + axis[2] * d * (1 - c),
  ];
}

// Upper-left-front camera-space key light matching the outer wireframe cage's
// bright top diamond, warm-lit left face, and deep-shaded right face.
const CORE_LIGHT_CAM: Vec3 = norm3([-0.68, 0.58, 0.45]);

function resolveProunCorePose(
  geom: TowerSceneGeometry,
  now: number,
  advance: boolean,
  dyn?: ProunCoreDynamicState,
) {
  const { centerWorld, basisU, basisV, basisW, half } = geom.coreCube;
  const transmitting = Math.min(1, Math.max(0, dyn?.transmitting ?? 0));
  const floatPhase = dyn?.coreFloatPhase ?? now * 0.00095;
  const scrollNorm = Math.min(1, Math.max(0, dyn?.scroll ?? 0.5));
  const ptrX = Math.min(1, Math.max(-1, dyn?.pointerX ?? 0));
  const ptrY = Math.min(1, Math.max(-1, dyn?.pointerY ?? 0));

  // Coaxial upright turntable spin strictly around the outer cage's vertical axis (basisV)
  // so vertical edges stay parallel to the cage posts and top elevation stays locked at 24.2°.
  const baseSpin = advance ? (dyn?.coreSpin ?? now * 0.00035) : 0;
  const scrollYaw = (scrollNorm - 0.5) * 0.36;
  const pointerYaw = ptrX * 0.1;
  const coreYaw = baseSpin + scrollYaw + pointerYaw;

  const u1 = norm3(rotateAroundAxis(basisU, basisV, coreYaw));
  const w1 = norm3(rotateAroundAxis(basisW, basisV, coreYaw));

  // Gentle vertical levitation along basisV + restrained camera-plane pointer parallax.
  const levitation = advance
    ? Math.sin(floatPhase) * (0.028 + transmitting * 0.014)
    : 0;
  const parallax = camToWorldDir([ptrX * 0.036, -ptrY * 0.028, 0]);
  const center = add3(centerWorld, add3(scale3(basisV, levitation), parallax));

  return {
    center,
    uAxis: u1,
    vAxis: basisV,
    wAxis: w1,
    half,
    transmitting,
  };
}

export function computeProunCoreBBox(
  geom: TowerSceneGeometry,
  now: number,
  advance: boolean,
  dyn?: ProunCoreDynamicState,
): BBox2D {
  const { center, uAxis, vAxis, wAxis, half } = resolveProunCorePose(
    geom,
    now,
    advance,
    dyn,
  );
  const u = scale3(uAxis, half);
  const v = scale3(vAxis, half);
  const w = scale3(wAxis, half);
  const box = createBBox();
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const pt = add3(
          center,
          add3(scale3(u, sx), add3(scale3(v, sy), scale3(w, sz))),
        );
        extendBBox(box, projectWorldToScreen(pt, geom.layout));
      }
    }
  }
  return box;
}

export function renderProunCoreDynamic(
  ctx: CanvasRenderingContext2D,
  geom: TowerSceneGeometry,
  pal: TowerPalette,
  alphaScale: number,
  now: number,
  advance: boolean,
  dyn?: ProunCoreDynamicState,
): void {
  const { center, uAxis, vAxis, wAxis, half } = resolveProunCorePose(
    geom,
    now,
    advance,
    dyn,
  );

  // Pure coaxial spinning vermilion Proun core inside the orthogonal wireframe cage.
  const u = scale3(uAxis, half);
  const v = scale3(vAxis, half);
  const ww = scale3(wAxis, half);
  const p = (su: number, sv: number, sw: number): Vec3 =>
    add3(center, add3(scale3(u, su), add3(scale3(v, sv), scale3(ww, sw))));

  const rawFaces: readonly {
    verts: readonly Vec3[];
    out: Vec3;
    isTop: boolean;
  }[] = [
    {
      verts: [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)],
      out: vAxis,
      isTop: true,
    },
    {
      verts: [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
      out: wAxis,
      isTop: false,
    },
    {
      verts: [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)],
      out: uAxis,
      isTop: false,
    },
    {
      verts: [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)],
      out: scale3(uAxis, -1),
      isTop: false,
    },
    {
      verts: [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)],
      out: scale3(wAxis, -1),
      isTop: false,
    },
    {
      verts: [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
      out: scale3(vAxis, -1),
      isTop: false,
    },
  ];

  const visible: {
    pts: readonly Point2D[];
    z: number;
    nCam: Vec3;
    isTop: boolean;
  }[] = [];
  for (let i = 0; i < rawFaces.length; i++) {
    const f = rawFaces[i];
    const camVerts = f.verts.map(worldToCam);
    const centerCam: Vec3 = [
      (camVerts[0][0] + camVerts[1][0] + camVerts[2][0] + camVerts[3][0]) *
        0.25,
      (camVerts[0][1] + camVerts[1][1] + camVerts[2][1] + camVerts[3][1]) *
        0.25,
      (camVerts[0][2] + camVerts[1][2] + camVerts[2][2] + camVerts[3][2]) *
        0.25,
    ];
    const nCam = norm3(worldToCam(f.out));
    const viewVec: Vec3 = [-centerCam[0], -centerCam[1], FOCAL - centerCam[2]];
    if (dot3(nCam, viewVec) <= 0.0001) continue;
    const pts = f.verts.map((pt) => projectWorldToScreen(pt, geom.layout));
    visible.push({
      pts,
      z: centerCam[2],
      nCam,
      isTop: f.isTop,
    });
  }

  visible.sort((a, b) => a.z - b.z);

  ctx.save();
  ctx.miterLimit = 2.6;
  const ink = `rgba(${pal.ink}, ${(0.96 * alphaScale).toFixed(3)})`;
  for (let i = 0; i < visible.length; i++) {
    const f = visible[i];
    tracePoly(ctx, f.pts);
    if (f.isTop) {
      ctx.fillStyle = `rgba(${pal.vermilionHi}, ${alphaScale.toFixed(3)})`;
    } else {
      const ndlCam = dot3(f.nCam, CORE_LIGHT_CAM);
      const s = Math.min(1, Math.max(0, (ndlCam + 0.52) / 1.04));
      ctx.fillStyle =
        s <= 0.5
          ? mixRgb(pal.vermilionLo, pal.vermilion, s * 2, alphaScale)
          : mixRgb(
              pal.vermilion,
              pal.vermilionHi,
              (s - 0.5) * 2 * 0.72,
              alphaScale,
            );
    }
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = "miter";
    ctx.stroke();
  }
  ctx.restore();
}
