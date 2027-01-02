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
  | "steel"
  | "steelBack"
  | "steelHero"
  | "vermilion"
  | "vermilionFixedHi"
  | "vermilionFixedMid"
  | "vermilionFixedLo"
  | "black"
  | "white"
  | "strutLight";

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
  rimOverlay?: boolean;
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

export type SignalPath2D = {
  readonly from: Point2D;
  readonly to: Point2D;
  readonly kind: "cable" | "mast";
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
  /** Diagnostics proving double-layer truss & back-face culling worked. */
  stats: {
    outerTrussMembers: number;
    innerTrussMembers: number;
    rawQuadCount: number;
    keptQuadCount: number;
  };
  /** Projected 2D paths for animated upward signal pulses. */
  signalPaths: readonly SignalPath2D[];
  /** Apex finial hub projection helper & crown radius in screen px. */
  crownRadiusPx: number;
};

// Right-handed architectural coordinates:
// Tower-local (u, v, w):
//   v: mast axis (-0.7 anchored below floor -> 9.4 top collar -> 10.65 finial hub -> 11.02 crown center)
//   u: cantilever I-beam axis (-3.70 left tip -> 0 mast core -> +1.78 right tail)
//   w: front-back depth (+w toward viewer)
export const TOWER_TILT_RAD = (23.5 * Math.PI) / 180;
const COS_TILT = Math.cos(TOWER_TILT_RAD);
const SIN_TILT = Math.sin(TOWER_TILT_RAD);

const CAM_YAW_RAD = (25 * Math.PI) / 180;
const COS_YAW = Math.cos(CAM_YAW_RAD);
const SIN_YAW = Math.sin(CAM_YAW_RAD);

const CAM_PITCH_RAD = (-10 * Math.PI) / 180;
const COS_PITCH = Math.cos(CAM_PITCH_RAD);
const SIN_PITCH = Math.sin(CAM_PITCH_RAD);

// Telephoto architectural lens keeps monumental verticals crisp while giving genuine 3D convergence.
const FOCAL = 36;

// Constructivist screenprint key light (upper-left-front).
const RAW_LIGHT: Vec3 = [-0.55, 0.72, 0.42];
const LIGHT_LEN = Math.hypot(RAW_LIGHT[0], RAW_LIGHT[1], RAW_LIGHT[2]);
const LIGHT_DIR: Vec3 = [
  RAW_LIGHT[0] / LIGHT_LEN,
  RAW_LIGHT[1] / LIGHT_LEN,
  RAW_LIGHT[2] / LIGHT_LEN,
];

// Structural key elevations & dimensions in tower-local units.
export const FRAME_CORNER_PAD = 16;
const V_COLLAR = 9.4;
const V_FINIAL_HUB = 10.6;
const V_CROWN_CENTER = 10.98;
const CROWN_RADIUS = 0.35;
const CROWN_YAW_RAD = (14 * Math.PI) / 180;
const COS_CROWN_YAW = Math.cos(CROWN_YAW_RAD);
const SIN_CROWN_YAW = Math.sin(CROWN_YAW_RAD);
const U_BEAM_LEFT = -3.72;
const U_BEAM_RIGHT = 1.82;
const V_BEAM_CENTER = 3.45;

// Progressive bay elevations extended deeply below floor so ultrawide/16:9 bases never float.
const BAY_VS: readonly number[] = [
  -2.1, -1.0, 0.05, 1.12, 2.2, 3.26, 4.3, 5.34, 6.36, 7.38, 8.4, 9.4,
];

// Square mast rotated gently so front-left face reads broader/brighter and front-right recedes sharply.
const MAST_YAW_RAD = (2 * Math.PI) / 180;
const INNER_TRUSS_RATIO = 0.48;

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

const CROWN_CENTER_WORLD = towerToWorld(0, V_CROWN_CENTER, 0);
const CROWN_BASIS_U = towerDirToWorld(1, 0, 0);
const CROWN_BASIS_V = towerDirToWorld(0, 1, 0);
const CROWN_BASIS_W = towerDirToWorld(0, 0, 1);

function crownPointWorld(x: number, y: number, z: number): Vec3 {
  const rx = x * COS_CROWN_YAW + z * SIN_CROWN_YAW;
  const rz = -x * SIN_CROWN_YAW + z * COS_CROWN_YAW;
  return add3(
    CROWN_CENTER_WORLD,
    add3(
      scale3(CROWN_BASIS_U, rx),
      add3(scale3(CROWN_BASIS_V, y), scale3(CROWN_BASIS_W, rz)),
    ),
  );
}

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
  const pApex = projectWorldNorm(towerToWorld(0, V_CROWN_CENTER, 0));
  const pBase = projectWorldNorm(towerToWorld(0, 0, 0));
  const pTip = projectWorldNorm(towerToWorld(U_BEAM_LEFT, V_BEAM_CENTER, 0));

  const dyApexBase = Math.max(0.01, pBase.y - pApex.y);
  const dxApexTip = Math.max(0.01, pApex.x - pTip.x);

  if (isMobile) {
    const targetHeight = h * 0.72;
    const maxSpanX = w * 0.78;
    const unitPx = Math.min(targetHeight / dyApexBase, maxSpanX / dxApexTip);
    const apexX = w * 0.89;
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

  const crownRingXs = [
    projectWorldNorm(crownPointWorld(-CROWN_RADIUS, 0, 0)).x,
    projectWorldNorm(crownPointWorld(0, 0, CROWN_RADIUS)).x,
    projectWorldNorm(crownPointWorld(CROWN_RADIUS, 0, 0)).x,
    projectWorldNorm(crownPointWorld(0, 0, -CROWN_RADIUS)).x,
  ];
  const dxApexRight = Math.max(0, ...crownRingXs.map((x) => x - pApex.x));
  const maxRightX = w - FRAME_CORNER_PAD;
  const apexY = Math.max(82, h * 0.11);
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

function mastHalfWidth(v: number): number {
  // Smooth taper continues gently below v=0 so extended subterranean bays flare architecturally.
  const t = Math.min(1, Math.max(-0.35, v / V_COLLAR));
  return 0.78 + (0.28 - 0.78) * t;
}

function mastNodeLocal(v: number, cornerIdx: number, scaleFactor = 1): Vec3 {
  const hw = mastHalfWidth(v) * scaleFactor;
  // Corner order: 0 = FL (left), 1 = FM (front hero), 2 = FR (right), 3 = BK (back)
  const baseAngles = [Math.PI, Math.PI * 0.5, 0, -Math.PI * 0.5];
  const a = baseAngles[cornerIdx] + MAST_YAW_RAD;
  // Scale by sqrt(2) so hw represents half-width across diagonals matching crisp axonometric stance.
  const r = hw * 1.18;
  return [Math.cos(a) * r, v, Math.sin(a) * r];
}

function mastNodeWorld(v: number, cornerIdx: number, scaleFactor = 1): Vec3 {
  const local = mastNodeLocal(v, cornerIdx, scaleFactor);
  return towerToWorld(local[0], local[1], local[2]);
}

function memberRadiusScale(v: number): number {
  const t = Math.min(1, Math.max(0, v / V_COLLAR));
  return 1.0 - 0.42 * t;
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
  let outerTrussMembers = 0;
  let innerTrussMembers = 0;

  const getBucket = (idx: number): Bucket =>
    idx === 8 ? frontBucket : buckets[idx];

  const emitPoly = (
    bucketIdx: number,
    verts: readonly Vec3[],
    material: MaterialKey,
    strokeKind: Poly3D["strokeKind"] = "ink",
    lineWidth = 1.15,
    opts?: {
      cullBackface?: boolean;
      expectedOutward?: Vec3;
      lineJoin?: CanvasLineJoin;
      rimOverlay?: boolean;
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
      rimOverlay: opts?.rimOverlay,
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
    lineWidth = 1.15,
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

  const addTaperedBeam = (
    bucketIdx: number,
    p0: Vec3,
    p1: Vec3,
    r0: number,
    r1: number,
    upHint: Vec3,
    material: MaterialKey,
    strokeKind: Poly3D["strokeKind"] = "ink",
    lineWidth = 1.0,
    opts?: { caps?: boolean; zBias?: number },
  ) => {
    const dir = norm3(sub3(p1, p0));
    let sideA = cross3(dir, upHint);
    if (Math.hypot(sideA[0], sideA[1], sideA[2]) < 1e-4) {
      sideA = cross3(dir, [1, 0, 0]);
    }
    sideA = norm3(sideA);
    const sideB = norm3(cross3(dir, sideA));

    const ring0: readonly Vec3[] = [
      add3(p0, add3(scale3(sideA, r0), scale3(sideB, r0))),
      add3(p0, add3(scale3(sideA, -r0), scale3(sideB, r0))),
      add3(p0, add3(scale3(sideA, -r0), scale3(sideB, -r0))),
      add3(p0, add3(scale3(sideA, r0), scale3(sideB, -r0))),
    ];
    const ring1: readonly Vec3[] = [
      add3(p1, add3(scale3(sideA, r1), scale3(sideB, r1))),
      add3(p1, add3(scale3(sideA, -r1), scale3(sideB, r1))),
      add3(p1, add3(scale3(sideA, -r1), scale3(sideB, -r1))),
      add3(p1, add3(scale3(sideA, r1), scale3(sideB, -r1))),
    ];

    const outDirs: readonly Vec3[] = [
      sideB,
      scale3(sideA, -1),
      scale3(sideB, -1),
      sideA,
    ];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      emitPoly(
        bucketIdx,
        [ring0[i], ring0[j], ring1[j], ring1[i]],
        material,
        strokeKind,
        lineWidth,
        { expectedOutward: outDirs[i], zBias: opts?.zBias },
      );
    }
    if (opts?.caps) {
      emitPoly(
        bucketIdx,
        [ring0[3], ring0[2], ring0[1], ring0[0]],
        material,
        strokeKind,
        lineWidth,
        {
          expectedOutward: scale3(dir, -1),
          zBias: opts?.zBias,
        },
      );
      emitPoly(
        bucketIdx,
        [ring1[0], ring1[1], ring1[2], ring1[3]],
        material,
        strokeKind,
        lineWidth,
        {
          expectedOutward: dir,
          zBias: opts?.zBias,
        },
      );
    }
  };

  const tU = towerDirToWorld(1, 0, 0);
  const tV = towerDirToWorld(0, 1, 0);
  const tW = towerDirToWorld(0, 0, 1);

  // I-beam cross-section dimensions in tower-local (v, w) coordinates.
  const BEAM_TOP_V = V_BEAM_CENTER + 0.44;
  const BEAM_FLANGE_T = 0.118;
  const BEAM_WEB_TOP_V = BEAM_TOP_V - BEAM_FLANGE_T;
  const BEAM_WEB_BOT_V = V_BEAM_CENTER - 0.34;
  const BEAM_BOT_V = BEAM_WEB_BOT_V - BEAM_FLANGE_T;
  const BEAM_FLANGE_HW = 0.46;
  const BEAM_WEB_HW = 0.072;

  const drawIBeamSegment = (
    bucketIdx: number,
    u0: number,
    u1: number,
    includeStiffeners: readonly number[],
  ) => {
    const uMid = (u0 + u1) * 0.5;
    const hLen = (u1 - u0) * 0.5;

    // Lower flange matte-black underside soffit + crisp vermilion lips
    addBox(
      bucketIdx,
      towerToWorld(uMid, BEAM_BOT_V + BEAM_FLANGE_T * 0.5, 0),
      tU,
      tV,
      tW,
      hLen,
      BEAM_FLANGE_T * 0.5,
      BEAM_FLANGE_HW,
      "vermilionFixedMid",
      "ink",
      1.15,
      -0.02,
    );
    // Explicit dark soffit plate slightly recessed underneath so low-angle view gives bold matte-black weight.
    emitPoly(
      bucketIdx,
      [
        towerToWorld(u0, BEAM_BOT_V - 0.002, -BEAM_FLANGE_HW),
        towerToWorld(u1, BEAM_BOT_V - 0.002, -BEAM_FLANGE_HW),
        towerToWorld(u1, BEAM_BOT_V - 0.002, BEAM_FLANGE_HW),
        towerToWorld(u0, BEAM_BOT_V - 0.002, BEAM_FLANGE_HW),
      ],
      "black",
      "darkEdge",
      1.15,
      { expectedOutward: scale3(tV, -1), zBias: -0.01 },
    );

    // Central vermilion structural web
    addBox(
      bucketIdx,
      towerToWorld(uMid, (BEAM_WEB_TOP_V + BEAM_WEB_BOT_V) * 0.5, 0),
      tU,
      tV,
      tW,
      hLen,
      (BEAM_WEB_TOP_V - BEAM_WEB_BOT_V) * 0.5,
      BEAM_WEB_HW,
      "vermilionFixedMid",
      "ink",
      1.15,
      0.01,
    );

    // Vertical structural web stiffener ribs with dark cast shadow edge
    for (const su of includeStiffeners) {
      addBox(
        bucketIdx,
        towerToWorld(
          su,
          (BEAM_WEB_TOP_V + BEAM_WEB_BOT_V) * 0.5,
          BEAM_WEB_HW + 0.085,
        ),
        tU,
        tV,
        tW,
        0.044,
        (BEAM_WEB_TOP_V - BEAM_WEB_BOT_V) * 0.5,
        0.085,
        "vermilionFixedLo",
        "ink",
        1.05,
        0.03,
      );
      emitPoly(
        bucketIdx,
        [
          towerToWorld(su + 0.044, BEAM_WEB_TOP_V, BEAM_WEB_HW + 0.006),
          towerToWorld(su + 0.115, BEAM_WEB_TOP_V, BEAM_WEB_HW + 0.006),
          towerToWorld(su + 0.115, BEAM_WEB_BOT_V, BEAM_WEB_HW + 0.006),
          towerToWorld(su + 0.044, BEAM_WEB_BOT_V, BEAM_WEB_HW + 0.006),
        ],
        "vermilionFixedLo",
        "none",
        0,
        { expectedOutward: tW, zBias: 0.02 },
      );
    }

    // Upper shadowed channel recess directly under top flange (crisp matte-black contrast stripe)
    emitPoly(
      bucketIdx,
      [
        towerToWorld(u0, BEAM_WEB_TOP_V - 0.002, BEAM_WEB_HW),
        towerToWorld(u1, BEAM_WEB_TOP_V - 0.002, BEAM_WEB_HW),
        towerToWorld(u1, BEAM_WEB_TOP_V - 0.002, BEAM_FLANGE_HW),
        towerToWorld(u0, BEAM_WEB_TOP_V - 0.002, BEAM_FLANGE_HW),
      ],
      "black",
      "ink",
      1.05,
      { expectedOutward: scale3(tV, -1), zBias: 0.025 },
    );

    // Top flange crisp vermilion-hi rim
    addBox(
      bucketIdx,
      towerToWorld(uMid, BEAM_TOP_V - BEAM_FLANGE_T * 0.5, 0),
      tU,
      tV,
      tW,
      hLen,
      BEAM_FLANGE_T * 0.5,
      BEAM_FLANGE_HW,
      "vermilionFixedHi",
      "ink",
      1.15,
      0.04,
    );
  };

  // True 12-vertex planar I-beam end cap sharing exact 3D flange & web vertices.
  const drawIBeamEndCap = (
    bucketIdx: number,
    uPos: number,
    outwardSign: 1 | -1,
  ) => {
    const profile: readonly (readonly [number, number])[] = [
      [BEAM_TOP_V, -BEAM_FLANGE_HW],
      [BEAM_TOP_V, BEAM_FLANGE_HW],
      [BEAM_WEB_TOP_V, BEAM_FLANGE_HW],
      [BEAM_WEB_TOP_V, BEAM_WEB_HW],
      [BEAM_WEB_BOT_V, BEAM_WEB_HW],
      [BEAM_WEB_BOT_V, BEAM_FLANGE_HW],
      [BEAM_BOT_V, BEAM_FLANGE_HW],
      [BEAM_BOT_V, -BEAM_FLANGE_HW],
      [BEAM_WEB_BOT_V, -BEAM_FLANGE_HW],
      [BEAM_WEB_BOT_V, -BEAM_WEB_HW],
      [BEAM_WEB_TOP_V, -BEAM_WEB_HW],
      [BEAM_WEB_TOP_V, -BEAM_FLANGE_HW],
    ];
    const verts = profile.map(([vv, ww]) => towerToWorld(uPos, vv, ww));
    emitPoly(
      bucketIdx,
      verts,
      outwardSign < 0 ? "vermilionFixedHi" : "vermilionFixedLo",
      "ink",
      1.3,
      {
        expectedOutward: scale3(tU, outwardSign),
        zBias: 0.08,
      },
    );
  };

  const drawClevisLug = (
    bucketIdx: number,
    uPos: number,
    vBase: number,
    radius: number,
  ) => {
    const segs = 6;
    const hw = 0.05;
    const frontPts: Vec3[] = [];
    const backPts: Vec3[] = [];
    for (let i = 0; i <= segs; i++) {
      const a = Math.PI * (i / segs);
      const du = Math.cos(a) * radius;
      const dv = Math.sin(a) * radius;
      frontPts.push(towerToWorld(uPos + du, vBase + dv, hw));
      backPts.push(towerToWorld(uPos + du, vBase + dv, -hw));
    }
    emitPoly(bucketIdx, frontPts, "steel", "ink", 1.1, {
      expectedOutward: tW,
      zBias: 0.06,
    });
    for (let i = 0; i < segs; i++) {
      emitPoly(
        bucketIdx,
        [frontPts[i], frontPts[i + 1], backPts[i + 1], backPts[i]],
        "steelBack",
        "ink",
        0.9,
        { cullBackface: false, zBias: 0.04 },
      );
    }
  };

  // Sleek low-profile steel anchor gusset plate tucked flush against the underside soffit.
  const drawUnderAnchorTab = (bucketIdx: number, uPos: number) => {
    addBox(
      bucketIdx,
      towerToWorld(uPos, BEAM_BOT_V - 0.032, 0.06),
      tU,
      tV,
      tW,
      0.06,
      0.032,
      0.085,
      "steel",
      "ink",
      0.95,
      0.04,
    );
  };

  // =========================================================================
  // Proun Floating Wireframe Cube & Inner Vermilion Core coordinate setup
  // =========================================================================
  const cubeBasis = buildUprightProunBasis();
  const cubeCenter = towerToWorld(-1.95, 6.25, 0.28);
  const cageHalf = 0.81;
  const tubeHalf = 0.056;
  const coreHalf = 0.4;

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

  // Measure outer cage & resting inner core bounding boxes for verification invariants.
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
  // BUCKET 0 — Axonometric drafting traces & tension guy-wires
  // =========================================================================
  const finialCollar = towerToWorld(0, V_FINIAL_HUB - 0.14, 0);
  const leftLugTopA = towerToWorld(-3.05, BEAM_TOP_V + 0.085, 0.02);
  const leftLugTopB = towerToWorld(-2.86, BEAM_TOP_V + 0.085, -0.05);
  const rightLugTop = towerToWorld(1.48, BEAM_TOP_V + 0.08, 0);

  // Long twin main suspension cables from finial collar to left I-beam lugs
  emitLine(0, finialCollar, leftLugTopA, "wire", 1.3);
  emitLine(0, finialCollar, leftLugTopB, "wire", 1.15);

  // Right suspension cable passing cleanly behind deck outrigger to right I-beam tail lug
  emitLine(0, finialCollar, rightLugTop, "wire", 1.25);

  const signalPaths: SignalPath2D[] = [
    {
      from: projectWorldToScreen(leftLugTopA, layout),
      to: projectWorldToScreen(finialCollar, layout),
      kind: "cable",
    },
    {
      from: projectWorldToScreen(leftLugTopB, layout),
      to: projectWorldToScreen(finialCollar, layout),
      kind: "cable",
    },
    {
      from: projectWorldToScreen(towerToWorld(0, BAY_VS[2], 0), layout),
      to: projectWorldToScreen(finialCollar, layout),
      kind: "mast",
    },
    {
      from: projectWorldToScreen(rightLugTop, layout),
      to: projectWorldToScreen(finialCollar, layout),
      kind: "cable",
    },
  ];

  // Under-sling twin stay cables from left I-beam underside anchor tabs to lower mast FL chord gussets
  const leftUnderA = towerToWorld(-3.0, BEAM_BOT_V - 0.06, 0.06);
  const leftUnderB = towerToWorld(-2.8, BEAM_BOT_V - 0.06, 0.02);
  emitLine(0, leftUnderA, mastNodeWorld(BAY_VS[3], 0), "wire", 1.25);
  emitLine(0, leftUnderB, mastNodeWorld(BAY_VS[2] + 0.52, 0), "wire", 1.1);

  // Drafting projection rays from back/right Proun corners onto mast face
  const mastProjAnchorA = mastNodeWorld(5.9, 0);
  const mastProjAnchorB = mastNodeWorld(5.2, 0);
  const mastProjAnchorC = mastNodeWorld(4.3, 0);
  emitLine(0, cubeCornerWorld(1, 1, -1), mastProjAnchorA, "draft", 0.85, {
    dash: [7, 5],
  });
  emitLine(0, cubeCornerWorld(1, -1, -1), mastProjAnchorB, "draft", 0.85, {
    dash: [7, 5],
  });
  emitLine(0, cubeCornerWorld(1, -1, 1), mastProjAnchorC, "draft", 0.8, {
    dash: [5, 6],
  });

  // Observation deck plane subtle axonometric drafting extensions to the right margin
  emitLine(
    0,
    towerToWorld(1.2, 5.2, 0.2),
    towerToWorld(3.4, 5.2, 0.2),
    "draft",
    0.85,
  );
  emitLine(
    0,
    towerToWorld(1.0, 4.75, -0.15),
    towerToWorld(3.2, 4.75, -0.15),
    "draft",
    0.8,
  );

  // =========================================================================
  // BUCKET 1 — Rear outer truss faces (FL-BK, BK-FR) & inner double-layer space-truss core
  // =========================================================================
  for (let i = 0; i < BAY_VS.length - 1; i++) {
    const v0 = BAY_VS[i];
    const v1 = BAY_VS[i + 1];
    const s = memberRadiusScale((v0 + v1) * 0.5);
    const fl0 = mastNodeWorld(v0, 0);
    const fl1 = mastNodeWorld(v1, 0);
    const fr0 = mastNodeWorld(v0, 2);
    const fr1 = mastNodeWorld(v1, 2);
    const bk0 = mastNodeWorld(v0, 3);
    const bk1 = mastNodeWorld(v1, 3);

    // Rear face FL-BK & BK-FR outer lattice
    addTaperedBeam(
      1,
      fl0,
      bk1,
      0.036 * s,
      0.032 * s,
      tV,
      "steelBack",
      "ink",
      0.8,
    );
    addTaperedBeam(
      1,
      bk0,
      fl1,
      0.036 * s,
      0.032 * s,
      tV,
      "steelBack",
      "ink",
      0.8,
    );
    addTaperedBeam(
      1,
      fl0,
      bk0,
      0.034 * s,
      0.034 * s,
      tU,
      "steelBack",
      "ink",
      0.78,
    );
    addTaperedBeam(
      1,
      bk0,
      fr1,
      0.036 * s,
      0.032 * s,
      tV,
      "steelBack",
      "ink",
      0.8,
    );
    addTaperedBeam(
      1,
      fr0,
      bk1,
      0.036 * s,
      0.032 * s,
      tV,
      "steelBack",
      "ink",
      0.8,
    );
    addTaperedBeam(
      1,
      bk0,
      fr0,
      0.034 * s,
      0.034 * s,
      tU,
      "steelBack",
      "ink",
      0.78,
    );
    outerTrussMembers += 6;

    // Inner secondary core truss (true "双层桁架" spanning bays 0..9)
    if (i < 10) {
      const si = s * 0.72;
      for (let c = 0; c < 4; c++) {
        const cn = (c + 1) % 4;
        const ia0 = mastNodeWorld(v0, c, INNER_TRUSS_RATIO);
        const ia1 = mastNodeWorld(v1, c, INNER_TRUSS_RATIO);
        const ib0 = mastNodeWorld(v0, cn, INNER_TRUSS_RATIO);
        const ib1 = mastNodeWorld(v1, cn, INNER_TRUSS_RATIO);
        // Inner vertical sub-chord
        addTaperedBeam(
          1,
          ia0,
          ia1,
          0.028 * si,
          0.025 * si,
          tU,
          "steelBack",
          "ink",
          0.72,
        );
        // Internal X-web cross-bracing
        addTaperedBeam(
          1,
          ia0,
          ib1,
          0.019 * si,
          0.018 * si,
          tV,
          "steelBack",
          "ink",
          0.62,
        );
        addTaperedBeam(
          1,
          ib0,
          ia1,
          0.019 * si,
          0.018 * si,
          tV,
          "steelBack",
          "ink",
          0.62,
        );
        innerTrussMembers += 3;
      }
    }
  }
  // Rear outer corner chord BK
  addTaperedBeam(
    1,
    mastNodeWorld(BAY_VS[0], 3),
    mastNodeWorld(BAY_VS[BAY_VS.length - 1], 3),
    0.056,
    0.034,
    tU,
    "steelBack",
    "ink",
    0.9,
  );
  outerTrussMembers += 1;

  // Radial tie-diaphragms linking outer mast chords to inner space-truss core at bays 1, 3, 5, 7, 9, 10
  for (const bayIdx of [1, 3, 5, 7, 9, 10]) {
    const v = BAY_VS[bayIdx];
    const s = memberRadiusScale(v) * 0.8;
    for (let c = 0; c < 4; c++) {
      addTaperedBeam(
        1,
        mastNodeWorld(v, c, 1),
        mastNodeWorld(v, c, INNER_TRUSS_RATIO),
        0.022 * s,
        0.02 * s,
        tV,
        "steelBack",
        "ink",
        0.65,
      );
      innerTrussMembers += 1;
    }
  }

  // =========================================================================
  // BUCKET 2 — Right tail I-beam, heavy matte-black stepped saddle,
  //            lower-right knee-brace + gusset fin, multi-tier observation/signal deck
  // =========================================================================
  drawIBeamSegment(2, 0.12, U_BEAM_RIGHT, [1.35]);
  drawIBeamEndCap(2, U_BEAM_RIGHT, 1);
  drawClevisLug(2, 1.48, BEAM_TOP_V, 0.082);

  // Heavy stepped matte-black saddle housing gripping the mast around the I-beam junction
  addBox(
    2,
    towerToWorld(0.4, 3.05, -0.04),
    tU,
    tV,
    tW,
    0.64,
    0.88,
    0.58,
    "black",
    "darkEdge",
    1.25,
    0.02,
  );
  // Lower stepped apron of saddle housing
  addBox(
    2,
    towerToWorld(0.28, 2.25, -0.06),
    tU,
    tV,
    tW,
    0.46,
    0.34,
    0.48,
    "black",
    "darkEdge",
    1.15,
    0.01,
  );
  // Crisp bone-white architectural highlight chamfer ridges on the matte-black saddle
  emitLine(
    2,
    towerToWorld(1.04, 3.93, 0.54),
    towerToWorld(1.04, 2.17, 0.54),
    "rim",
    1.6,
    {
      zBias: 0.12,
    },
  );
  emitLine(
    2,
    towerToWorld(1.04, 2.17, 0.54),
    towerToWorld(0.74, 2.17, 0.54),
    "rim",
    1.45,
    {
      zBias: 0.12,
    },
  );
  emitLine(
    2,
    towerToWorld(0.74, 2.17, 0.54),
    towerToWorld(0.74, 1.91, 0.42),
    "rim",
    1.35,
    {
      zBias: 0.12,
    },
  );

  // Lower-right compression knee-brace strut (two-tone crisp light steel + matte black backing)
  const braceTop = towerToWorld(0.68, 2.02, 0.12);
  const braceBot = towerToWorld(1.06, -0.25, 0.08);
  addTaperedBeam(
    2,
    braceTop,
    braceBot,
    0.072,
    0.088,
    tW,
    "strutLight",
    "ink",
    1.1,
  );
  // Matte-black triangular gusset fin anchoring the knee-brace
  const gussetPts: readonly Vec3[] = [
    towerToWorld(0.76, 1.62, 0.08),
    towerToWorld(1.18, 1.36, 0.08),
    towerToWorld(0.84, 1.0, 0.08),
  ];
  emitPoly(2, gussetPts, "black", "darkEdge", 1.2, {
    cullBackface: false,
    zBias: 0.03,
  });
  // Twin horizontal tie-bars linking gusset back to FR mast chord
  const tieTargetA = mastNodeWorld(1.36, 2);
  const tieTargetB = mastNodeWorld(1.18, 2);
  addTaperedBeam(
    2,
    towerToWorld(0.82, 1.36, 0.08),
    tieTargetA,
    0.03,
    0.03,
    tV,
    "white",
    "ink",
    0.95,
  );
  addTaperedBeam(
    2,
    towerToWorld(0.84, 1.18, 0.08),
    tieTargetB,
    0.03,
    0.03,
    tV,
    "white",
    "ink",
    0.95,
  );
  // Twin tension rods from triangular gusset fin up to right I-beam underside
  emitLine(
    2,
    towerToWorld(1.02, 1.48, 0.06),
    towerToWorld(1.04, BEAM_BOT_V, 0),
    "wire",
    1.15,
  );
  emitLine(
    2,
    towerToWorld(1.18, 1.36, 0.06),
    towerToWorld(1.34, BEAM_BOT_V, 0),
    "wire",
    1.15,
  );
  emitLine(
    2,
    towerToWorld(1.04, BEAM_BOT_V, -0.2),
    towerToWorld(1.04, BEAM_BOT_V, 0.2),
    "rim",
    1.4,
    {
      zBias: 0.1,
    },
  );

  // Multi-tier cantilevered Constructivist observation / signal deck (v = 4.55 .. 6.1)
  // Twin crisp bone-white diagonal support struts anchored cleanly into saddle top
  addTaperedBeam(
    2,
    towerToWorld(0.62, 3.88, 0.12),
    towerToWorld(0.84, 4.62, 0.12),
    0.038,
    0.038,
    tW,
    "white",
    "ink",
    1.0,
  );
  addTaperedBeam(
    2,
    towerToWorld(0.84, 3.88, -0.12),
    towerToWorld(1.08, 4.62, -0.12),
    0.038,
    0.038,
    tW,
    "white",
    "ink",
    1.0,
  );

  // Tier 1: matte-black steel under-chassis tied squarely into mast core
  addBox(
    2,
    towerToWorld(0.64, 4.74, 0.02),
    tU,
    tV,
    tW,
    0.92,
    0.16,
    0.66,
    "black",
    "darkEdge",
    1.15,
    0.01,
  );
  emitLine(
    2,
    towerToWorld(-0.28, 4.58, 0.68),
    towerToWorld(1.56, 4.58, 0.68),
    "rim",
    1.35,
    {
      zBias: 0.1,
    },
  );
  emitLine(
    2,
    towerToWorld(1.56, 4.58, 0.68),
    towerToWorld(1.56, 4.58, -0.64),
    "rim",
    1.35,
    {
      zBias: 0.1,
    },
  );

  // Tier 2: bold cantilevered bone-white terrace slab wrapping the right corner
  addBox(
    2,
    towerToWorld(0.88, 5.02, 0.08),
    tU,
    tV,
    tW,
    1.02,
    0.12,
    0.84,
    "white",
    "ink",
    1.2,
    0.03,
  );

  // Tier 3: stepped steel-grey & matte-black mechanical cabin block
  addBox(
    2,
    towerToWorld(0.72, 5.34, 0.04),
    tU,
    tV,
    tW,
    0.6,
    0.22,
    0.56,
    "steel",
    "ink",
    1.15,
    0.04,
  );
  addBox(
    2,
    towerToWorld(1.08, 5.26, -0.1),
    tU,
    tV,
    tW,
    0.34,
    0.15,
    0.36,
    "black",
    "darkEdge",
    1.15,
    0.035,
  );

  // Tier 4: minimalist open signal gantry frame + tiny vermilion beacon + guy wire to finial collar
  addTaperedBeam(
    2,
    towerToWorld(0.56, 5.56, 0.18),
    towerToWorld(0.68, 6.08, 0.18),
    0.034,
    0.032,
    tW,
    "white",
    "ink",
    0.95,
  );
  addTaperedBeam(
    2,
    towerToWorld(1.08, 5.41, -0.02),
    towerToWorld(1.22, 6.02, -0.02),
    0.034,
    0.032,
    tW,
    "black",
    "darkEdge",
    0.95,
  );
  addBox(
    2,
    towerToWorld(0.95, 6.08, 0.08),
    tU,
    tV,
    tW,
    0.4,
    0.055,
    0.22,
    "black",
    "darkEdge",
    1.15,
    0.05,
  );
  // Constructivist vermilion signal beacon echoing the site's square brand accent.
  addBox(
    2,
    towerToWorld(1.26, 6.18, 0.14),
    tU,
    tV,
    tW,
    0.065,
    0.065,
    0.065,
    "vermilionFixedHi",
    "ink",
    0.95,
    0.08,
  );
  emitLine(2, towerToWorld(1.26, 6.14, 0.06), finialCollar, "wire", 1.1);

  // =========================================================================
  // BUCKET 3 — Front-left mast truss face (FL-FM), gusset collars & left chord FL
  // =========================================================================
  for (let i = 0; i < BAY_VS.length - 1; i++) {
    const v0 = BAY_VS[i];
    const v1 = BAY_VS[i + 1];
    const s = memberRadiusScale((v0 + v1) * 0.5);
    const fl0 = mastNodeWorld(v0, 0);
    const fl1 = mastNodeWorld(v1, 0);
    const fm0 = mastNodeWorld(v0, 1);
    const fm1 = mastNodeWorld(v1, 1);
    addTaperedBeam(3, fl0, fm1, 0.044 * s, 0.04 * s, tV, "steel", "ink", 0.95);
    addTaperedBeam(3, fm0, fl1, 0.044 * s, 0.04 * s, tV, "steel", "ink", 0.95);
    addTaperedBeam(3, fl0, fm0, 0.042 * s, 0.042 * s, tU, "steel", "ink", 0.95);
    outerTrussMembers += 3;
  }
  addTaperedBeam(
    3,
    mastNodeWorld(BAY_VS[0], 0),
    mastNodeWorld(BAY_VS[BAY_VS.length - 1], 0),
    0.072,
    0.044,
    tU,
    "steelHero",
    "ink",
    1.15,
  );
  outerTrussMembers += 1;

  // Compact collar gusset plates at major bay nodes along FL
  for (const bayIdx of [4, 6, 8]) {
    const v = BAY_VS[bayIdx];
    const p = mastNodeWorld(v, 0);
    addBox(3, p, tU, tV, tW, 0.09, 0.09, 0.09, "steel", "ink", 0.95, 0.03);
  }

  // =========================================================================
  // BUCKET 4 — Hero left cantilever vermilion I-beam (passes IN FRONT of FL)
  // =========================================================================
  drawIBeamSegment(4, U_BEAM_LEFT, 0.36, [-2.95, -1.6]);
  drawIBeamEndCap(4, U_BEAM_LEFT, -1);
  drawClevisLug(4, -3.05, BEAM_TOP_V, 0.09);
  drawUnderAnchorTab(4, -3.0);
  drawUnderAnchorTab(4, -2.8);

  // Subtle cast shadow band where foreground chord FM sweeps across the vermilion web
  emitPoly(
    4,
    [
      towerToWorld(-0.34, BEAM_WEB_TOP_V, BEAM_WEB_HW + 0.008),
      towerToWorld(-0.08, BEAM_WEB_TOP_V, BEAM_WEB_HW + 0.008),
      towerToWorld(-0.22, BEAM_WEB_BOT_V, BEAM_WEB_HW + 0.008),
      towerToWorld(-0.48, BEAM_WEB_BOT_V, BEAM_WEB_HW + 0.008),
    ],
    "vermilionFixedLo",
    "none",
    0,
    { expectedOutward: tW, zBias: 0.06 },
  );

  // =========================================================================
  // BUCKET 5 — Front-right mast truss face (FM-FR), hero chords FM/FR, top collar & finial pyramid
  // =========================================================================
  for (let i = 0; i < BAY_VS.length - 1; i++) {
    const v0 = BAY_VS[i];
    const v1 = BAY_VS[i + 1];
    const s = memberRadiusScale((v0 + v1) * 0.5);
    const fm0 = mastNodeWorld(v0, 1);
    const fm1 = mastNodeWorld(v1, 1);
    const fr0 = mastNodeWorld(v0, 2);
    const fr1 = mastNodeWorld(v1, 2);
    addTaperedBeam(5, fm0, fr1, 0.044 * s, 0.04 * s, tV, "steel", "ink", 0.95);
    addTaperedBeam(5, fr0, fm1, 0.044 * s, 0.04 * s, tV, "steel", "ink", 0.95);
    addTaperedBeam(5, fm0, fr0, 0.044 * s, 0.044 * s, tU, "steel", "ink", 0.95);
    outerTrussMembers += 3;
  }

  // Hero foreground chords FM & FR
  addTaperedBeam(
    5,
    mastNodeWorld(BAY_VS[0], 1),
    mastNodeWorld(BAY_VS[BAY_VS.length - 1], 1),
    0.088,
    0.052,
    tU,
    "steelHero",
    "ink",
    1.25,
    { zBias: 0.04 },
  );
  addTaperedBeam(
    5,
    mastNodeWorld(BAY_VS[0], 2),
    mastNodeWorld(BAY_VS[BAY_VS.length - 1], 2),
    0.074,
    0.044,
    tU,
    "steel",
    "ink",
    1.15,
    { zBias: 0.02 },
  );
  outerTrussMembers += 2;

  // Compact collar gusset plates at major bay nodes along FM
  for (const bayIdx of [4, 6, 8, 11]) {
    const v = BAY_VS[bayIdx];
    addBox(
      5,
      mastNodeWorld(v, 1),
      tU,
      tV,
      tW,
      0.1,
      0.1,
      0.1,
      "steelHero",
      "ink",
      1.0,
      0.05,
    );
  }

  // 3D top collar ring + recessed dark inner cavity plate at v = V_COLLAR
  const cFL = mastNodeWorld(V_COLLAR, 0);
  const cFM = mastNodeWorld(V_COLLAR, 1);
  const cFR = mastNodeWorld(V_COLLAR, 2);
  const cBK = mastNodeWorld(V_COLLAR, 3);
  emitPoly(5, [cFL, cFM, cFR, cBK], "black", "darkEdge", 1.1, {
    cullBackface: false,
    zBias: -0.02,
  });
  addTaperedBeam(5, cFL, cFM, 0.058, 0.058, tV, "steelHero", "ink", 1.15, {
    zBias: 0.06,
  });
  addTaperedBeam(5, cFM, cFR, 0.056, 0.056, tV, "steel", "ink", 1.15, {
    zBias: 0.05,
  });

  // Four pyramidal steel finial legs converging to machined hub pin at V_FINIAL_HUB
  const finialHub = towerToWorld(0, V_FINIAL_HUB, 0);
  addTaperedBeam(5, cBK, finialHub, 0.036, 0.022, tU, "steelBack", "ink", 0.9);
  addTaperedBeam(5, cFL, finialHub, 0.048, 0.028, tU, "steel", "ink", 1.05, {
    zBias: 0.04,
  });
  addTaperedBeam(5, cFM, finialHub, 0.052, 0.03, tU, "steelHero", "ink", 1.1, {
    zBias: 0.06,
  });
  addTaperedBeam(5, cFR, finialHub, 0.048, 0.028, tU, "steel", "ink", 1.05, {
    zBias: 0.03,
  });
  addBox(
    5,
    finialHub,
    tU,
    tV,
    tW,
    0.06,
    0.075,
    0.06,
    "black",
    "darkEdge",
    1.05,
    0.08,
  );

  // =========================================================================
  // BUCKET 6 — Floating Proun wireframe cube rear square-section frame bars
  //            (3 interior bars meeting at the farthest hidden corner)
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

  // Emit rear 3 bars incident to the farthest corner (behind dynamic vermilion core).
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
      "black",
      "darkEdge",
      1.0,
    );
  }

  // =========================================================================
  // BUCKET 8 — Floating Proun wireframe cube FRONT extruded mitered rings
  //            + true 3D faceted octahedral broadcast crown
  // =========================================================================
  const emitMiteredFrameRing = (
    p0: Vec3,
    p1: Vec3,
    p2: Vec3,
    p3: Vec3,
    outward: Vec3,
    inwardDepthDir: Vec3,
    material: MaterialKey,
    strokeKind: Poly3D["strokeKind"],
    insetRatio: number,
    zBias: number,
  ) => {
    const c = scale3(add3(add3(p0, p1), add3(p2, p3)), 0.25);
    const outer = [p0, p1, p2, p3] as const;
    const inner = outer.map((p) =>
      lerp3(p, c, insetRatio),
    ) as unknown as readonly [Vec3, Vec3, Vec3, Vec3];
    // Draw subtle 3D inner thickness wall on the shadow-side inner edges first.
    const wallDepth = 0.055;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      const wi = add3(inner[i], scale3(inwardDepthDir, wallDepth));
      const wj = add3(inner[j], scale3(inwardDepthDir, wallDepth));
      emitPoly(8, [inner[i], inner[j], wj, wi], "black", "ink", 0.75, {
        cullBackface: false,
        zBias: zBias - 0.025,
      });
    }
    // Outer ring as 4 mitered trapezoids (zero corner seam overlaps!).
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      emitPoly(
        8,
        [outer[i], outer[j], inner[j], inner[i]],
        material,
        "none",
        0,
        {
          expectedOutward: outward,
          zBias,
        },
      );
    }
    // Crisp continuous ink perimeter strokes on outer & inner edges.
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      emitLine(
        8,
        outer[i],
        outer[j],
        strokeKind === "darkEdge" ? "rim" : "ink",
        strokeKind === "darkEdge" ? 1.05 : 1.25,
        {
          zBias: zBias + 0.015,
        },
      );
      emitLine(
        8,
        inner[i],
        inner[j],
        strokeKind === "darkEdge" ? "rim" : "ink",
        strokeKind === "darkEdge" ? 0.9 : 1.15,
        {
          zBias: zBias + 0.015,
        },
      );
    }
  };

  // Identify the 3 front-facing cube faces meeting at nearCorner.
  const nU = nearCorner.key[0];
  const nV = nearCorner.key[1];
  const nW = nearCorner.key[2];

  // Top face (v = +1), front-left face (u = -1 or w = +1 depending on yaw), front-right face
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

  // Pick left vs right by screen X center so left elevation is crisp bone-white and right is bold matte-black.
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
    "ink",
    0.135,
    0.04,
  );
  emitMiteredFrameRing(
    rightFace.pts[0],
    rightFace.pts[1],
    rightFace.pts[2],
    rightFace.pts[3],
    rightFace.out,
    scale3(rightFace.out, -1),
    "black",
    "darkEdge",
    0.135,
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
    "ink",
    0.13,
    0.055,
  );
  // Crisp front central dividing ridge between left white and right black frame
  emitLine(8, nearCorner.pos, cubeCornerWorld(nU, -nV, nW), "ink", 1.35, {
    zBias: 0.09,
  });

  // True 3D faceted octahedral broadcast crown seated directly on the finial hub
  const crownCenter = CROWN_CENTER_WORLD;
  const octTop = crownPointWorld(0, CROWN_RADIUS * 1.18, 0);
  const octBot = crownPointWorld(0, -CROWN_RADIUS * 1.05, 0);
  const octRing: readonly Vec3[] = [
    crownPointWorld(-CROWN_RADIUS, 0, 0),
    crownPointWorld(0, 0, CROWN_RADIUS),
    crownPointWorld(CROWN_RADIUS, 0, 0),
    crownPointWorld(0, 0, -CROWN_RADIUS),
  ];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const upperMid = scale3(add3(add3(octTop, octRing[i]), octRing[j]), 1 / 3);
    const lowerMid = scale3(add3(add3(octBot, octRing[j]), octRing[i]), 1 / 3);
    emitPoly(8, [octTop, octRing[i], octRing[j]], "white", "ink", 1.35, {
      expectedOutward: sub3(upperMid, crownCenter),
      lineJoin: "round",
      zBias: 0.25,
    });
    // Lower-right front facet gets dramatic Constructivist matte-black contrast.
    const isLowerRightShadow = i === 1;
    emitPoly(
      8,
      [octBot, octRing[j], octRing[i]],
      isLowerRightShadow ? "black" : "white",
      isLowerRightShadow ? "darkEdge" : "ink",
      1.35,
      {
        expectedOutward: sub3(lowerMid, crownCenter),
        lineJoin: "round",
        zBias: 0.24,
      },
    );
  }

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
      outerTrussMembers,
      innerTrussMembers,
      rawQuadCount,
      keptQuadCount,
    },
    signalPaths,
    crownRadiusPx: CROWN_RADIUS * layout.unitPx,
  };
}

function shadeMaterial(
  material: MaterialKey,
  nWorld: Vec3,
  pal: TowerPalette,
  alpha: number,
): string {
  const a = alpha.toFixed(3);
  const ndl = dot3(nWorld, LIGHT_DIR);
  switch (material) {
    case "steelBack":
      return `rgba(${pal.steelBack}, ${(0.96 * alpha).toFixed(3)})`;
    case "steel":
      return ndl > 0.28
        ? `rgba(${pal.steelHi}, ${a})`
        : ndl > -0.18
          ? `rgba(${pal.steel}, ${a})`
          : `rgba(${pal.steelDark}, ${a})`;
    case "steelHero":
      return ndl > 0.1
        ? `rgba(${pal.steelHi}, ${a})`
        : `rgba(${pal.steel}, ${a})`;
    case "strutLight":
      return ndl > 0.1
        ? `rgba(${pal.white}, ${a})`
        : `rgba(${pal.steelHi}, ${a})`;
    case "vermilionFixedHi":
      return `rgba(${pal.vermilionHi}, ${a})`;
    case "vermilionFixedMid":
      return `rgba(${pal.vermilion}, ${a})`;
    case "vermilionFixedLo":
      return `rgba(${pal.vermilionLo}, ${a})`;
    case "vermilion":
      return ndl > 0.36
        ? `rgba(${pal.vermilionHi}, ${a})`
        : ndl > -0.12
          ? `rgba(${pal.vermilion}, ${a})`
          : `rgba(${pal.vermilionLo}, ${a})`;
    case "white":
      return ndl > -0.35
        ? `rgba(${pal.white}, ${a})`
        : `rgba(${pal.steelHi}, ${a})`;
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
  // Draw lines and polygons interleaved by depth without redundant dash resets.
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
  beaconPhase?: number;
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

  // Continuous dual-axis 3D rotation driven by ambient spin, scroll momentum, and fine pointer.
  const baseSpin = advance ? (dyn?.coreSpin ?? now * 0.00045) : 0;
  const scrollYaw = (scrollNorm - 0.5) * 0.42;
  const pointerYaw = ptrX * 0.12;
  const coreYaw = baseSpin + scrollYaw + pointerYaw;

  const u1 = norm3(rotateAroundAxis(basisU, basisV, coreYaw));
  const w1 = norm3(rotateAroundAxis(basisW, basisV, coreYaw));

  const rawPitch = advance
    ? Math.sin(floatPhase * 0.62) * (0.26 + transmitting * 0.08) + ptrY * 0.1
    : 0;
  const corePitch = Math.max(-0.36, Math.min(0.36, rawPitch));
  const v2 = norm3(rotateAroundAxis(basisV, u1, corePitch));
  const w2 = norm3(rotateAroundAxis(w1, u1, corePitch));

  // Subtle vertical levitation + micro camera-plane pointer parallax.
  const levitation = advance
    ? Math.sin(floatPhase) * (0.042 + transmitting * 0.022)
    : 0;
  const parallax = camToWorldDir([ptrX * 0.06, -ptrY * 0.048, 0]);
  const center: Vec3 = [
    centerWorld[0] + parallax[0],
    centerWorld[1] + levitation + parallax[1],
    centerWorld[2] + parallax[2],
  ];

  return {
    center,
    uAxis: u1,
    vAxis: v2,
    wAxis: w2,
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
  const { center, uAxis, vAxis, wAxis, half, transmitting } =
    resolveProunCorePose(geom, now, advance, dyn);

  const u = scale3(uAxis, half);
  const v = scale3(vAxis, half);
  const ww = scale3(wAxis, half);
  const p = (su: number, sv: number, sw: number): Vec3 =>
    add3(center, add3(scale3(u, su), add3(scale3(v, sv), scale3(ww, sw))));

  const rawFaces: readonly {
    verts: readonly Vec3[];
    out: Vec3;
    mat: MaterialKey;
  }[] = [
    {
      verts: [p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)],
      out: vAxis,
      mat: "vermilionFixedHi",
    },
    {
      verts: [p(-1, -1, 1), p(1, -1, 1), p(1, 1, 1), p(-1, 1, 1)],
      out: wAxis,
      mat: "vermilionFixedMid",
    },
    {
      verts: [p(1, -1, 1), p(1, -1, -1), p(1, 1, -1), p(1, 1, 1)],
      out: uAxis,
      mat: "vermilionFixedLo",
    },
    {
      verts: [p(-1, -1, -1), p(-1, -1, 1), p(-1, 1, 1), p(-1, 1, -1)],
      out: scale3(uAxis, -1),
      mat: "vermilionFixedMid",
    },
    {
      verts: [p(1, -1, -1), p(-1, -1, -1), p(-1, 1, -1), p(1, 1, -1)],
      out: scale3(wAxis, -1),
      mat: "vermilionFixedLo",
    },
    {
      verts: [p(-1, -1, -1), p(1, -1, -1), p(1, -1, 1), p(-1, -1, 1)],
      out: scale3(vAxis, -1),
      mat: "vermilionFixedLo",
    },
  ];

  // Cull backfaces and collect visible faces with screen depth and light alignment.
  const visible: {
    pts: readonly Point2D[];
    z: number;
    lightDot: number;
    out: Vec3;
    mat: MaterialKey;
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
    const nCam = worldToCam(f.out);
    const viewVec: Vec3 = [-centerCam[0], -centerCam[1], FOCAL - centerCam[2]];
    if (dot3(nCam, viewVec) <= 0.0001) continue;
    const pts = f.verts.map((pt) => projectWorldToScreen(pt, geom.layout));
    visible.push({
      pts,
      z: centerCam[2],
      lightDot: dot3(f.out, LIGHT_DIR),
      out: f.out,
      mat: f.mat,
    });
  }

  // Assign crisp 3-tier Constructivist graphic shading by directional light dot product across 360° spin.
  const byLight = [...visible].sort((a, b) => b.lightDot - a.lightDot);
  if (byLight.length === 3) {
    byLight[0].mat = "vermilionFixedHi";
    byLight[1].mat = "vermilionFixedMid";
    byLight[2].mat = "vermilionFixedLo";
  } else if (byLight.length === 2) {
    byLight[0].mat = "vermilionFixedHi";
    byLight[1].mat = "vermilionFixedLo";
  } else if (byLight.length === 1) {
    byLight[0].mat = "vermilionFixedHi";
  }
  visible.sort((a, b) => a.z - b.z);

  ctx.save();
  ctx.miterLimit = 2.6;
  const ink = `rgba(${pal.ink}, ${(0.96 * alphaScale).toFixed(3)})`;
  for (let i = 0; i < visible.length; i++) {
    const f = visible[i];
    tracePoly(ctx, f.pts);
    ctx.fillStyle = shadeMaterial(f.mat, f.out, pal, alphaScale);
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.25;
    ctx.lineJoin = "miter";
    ctx.stroke();
  }

  // Minimal Constructivist diamond pulse reticle around the octahedral broadcast crown (zero blur/glow).
  if (advance) {
    const phase = (((dyn?.beaconPhase ?? now * 0.00045) % 1) + 1) % 1;
    const r =
      geom.crownRadiusPx * (1.28 + phase * (1.15 + 0.35 * transmitting));
    const env = Math.sin(phase * Math.PI);
    const ax = geom.layout.apexX;
    const ay = geom.layout.apexY;
    ctx.strokeStyle = `rgba(${pal.vermilion}, ${((0.28 + 0.24 * transmitting) * env * alphaScale).toFixed(3)})`;
    ctx.lineWidth = 1.0 + 0.25 * transmitting;
    ctx.beginPath();
    ctx.moveTo(ax, ay - r);
    ctx.lineTo(ax + r, ay);
    ctx.lineTo(ax, ay + r);
    ctx.lineTo(ax - r, ay);
    ctx.closePath();
    ctx.stroke();

    // Live broadcast mode: counter-phase hairline diamond reticle & cardinal ticks.
    if (transmitting > 0.02) {
      const phase2 = (phase + 0.5) % 1;
      const r2 = geom.crownRadiusPx * (1.16 + phase2 * 1.15);
      const env2 = Math.sin(phase2 * Math.PI);
      ctx.strokeStyle = `rgba(${pal.line}, ${(0.36 * env2 * transmitting * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(ax, ay - r2);
      ctx.lineTo(ax + r2, ay);
      ctx.lineTo(ax, ay + r2);
      ctx.lineTo(ax - r2, ay);
      ctx.closePath();
      ctx.stroke();

      const tick = 3.5;
      const tr = geom.crownRadiusPx * 1.48;
      ctx.strokeStyle = `rgba(${pal.vermilion}, ${(0.52 * transmitting * alphaScale).toFixed(3)})`;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(ax, ay - tr - tick);
      ctx.lineTo(ax, ay - tr + tick);
      ctx.moveTo(ax + tr - tick, ay);
      ctx.lineTo(ax + tr + tick, ay);
      ctx.moveTo(ax, ay + tr - tick);
      ctx.lineTo(ax, ay + tr + tick);
      ctx.moveTo(ax - tr - tick, ay);
      ctx.lineTo(ax - tr + tick, ay);
      ctx.stroke();
    }
  }
  ctx.restore();
}
