import assert from "node:assert/strict";
import test from "node:test";
import {
  buildProunTowerGeometry,
  computeProunCoreBBox,
  computeTowerLayout,
  FRAME_CORNER_PAD,
  renderProunCoreDynamic,
  renderTowerBackLayer,
  renderTowerFrontLayer,
  type TowerPalette,
} from "../src/scripts/layout-runtime/art-scenes/proun-tower-3d";

const MOCK_PALETTE: TowerPalette = {
  isNight: true,
  vermilion: "218, 52, 35",
  vermilionHi: "238, 76, 56",
  vermilionLo: "146, 28, 20",
  line: "239, 229, 208",
  ink: "12, 11, 12",
  wire: "226, 216, 196",
  rim: "234, 224, 204",
  steelHi: "134, 148, 164",
  steel: "106, 120, 136",
  steelDark: "68, 78, 92",
  steelBack: "48, 56, 68",
  white: "239, 230, 209",
  black: "24, 24, 28",
};

function createMockCtx() {
  let ops = 0;
  const noop = () => {
    ops += 1;
  };
  const ctx = {
    miterLimit: 10,
    fillStyle: "",
    strokeStyle: "",
    lineWidth: 1,
    lineJoin: "miter",
    lineCap: "butt",
    save: noop,
    restore: noop,
    beginPath: noop,
    closePath: noop,
    moveTo: noop,
    lineTo: noop,
    rect: noop,
    clip: noop,
    fill: noop,
    stroke: noop,
    fillRect: noop,
    strokeRect: noop,
    setLineDash: noop,
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    getOps: () => ops,
  };
}

test("proun tower geometry produces finite coordinates across target viewports", () => {
  const viewports = [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [390, 844],
  ] as const;

  for (const [w, h] of viewports) {
    const geom = buildProunTowerGeometry(w, h);
    assert.ok(
      geom.backBuckets.length === 7,
      `expected 7 back buckets for ${w}x${h}`,
    );
    assert.ok(
      geom.frontBucket.polys.length > 0,
      `expected front polygons for ${w}x${h}`,
    );

    const checkFinite = (n: number, label: string) => {
      assert.ok(Number.isFinite(n), `non-finite ${label} for ${w}x${h}: ${n}`);
    };
    checkFinite(geom.layout.apexX, "apexX");
    checkFinite(geom.layout.apexY, "apexY");
    checkFinite(geom.layout.tipX, "tipX");
    checkFinite(geom.layout.tipY, "tipY");
    checkFinite(geom.crownRadiusPx, "crownRadiusPx");

    for (const bucket of [...geom.backBuckets, geom.frontBucket]) {
      for (const poly of bucket.polys) {
        for (const [px, py] of poly.pts) {
          checkFinite(px, "poly.x");
          checkFinite(py, "poly.y");
        }
      }
      for (const line of bucket.lines) {
        checkFinite(line.a[0], "line.a.x");
        checkFinite(line.a[1], "line.a.y");
        checkFinite(line.b[0], "line.b.x");
        checkFinite(line.b[1], "line.b.y");
      }
    }
  }
});

test("proun tower apex stays inside upper-right sky across desktop and mobile", () => {
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [390, 844],
  ] as const) {
    const layout = computeTowerLayout(w, h);
    if (w >= 768) {
      assert.ok(
        layout.apexX >= w * 0.9 && layout.apexX <= w - FRAME_CORNER_PAD,
        `apexX out of upper-right range for ${w}x${h}: ${layout.apexX}`,
      );
      assert.ok(
        layout.apexY >= 48 && layout.apexY <= h * 0.2,
        `desktop apexY out of upper range for ${w}x${h}: ${layout.apexY}`,
      );
    } else {
      assert.ok(
        layout.apexX >= w * 0.8 && layout.apexX <= w * 0.95,
        `mobile apexX out of range for ${w}x${h}: ${layout.apexX}`,
      );
      assert.ok(
        layout.apexY > 0 && layout.apexY < h * 0.6,
        `mobile apexY out of range for ${w}x${h}: ${layout.apexY}`,
      );
      assert.ok(
        layout.tipX >= w * 0.06 && layout.tipX <= w * 0.3,
        `mobile tipX out of range for ${w}x${h}: ${layout.tipX}`,
      );
    }
  }
});

test("cantilever I-beam and geometry stay naturally framed without horizontal clipping", () => {
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    const geom = buildProunTowerGeometry(w, h);
    const layout = geom.layout;
    assert.ok(
      layout.tipX >= w * 0.52 && layout.tipX <= w * 0.72,
      `expected desktop tipX in [0.52w, 0.72w] for ${w}x${h}, got ${layout.tipX}`,
    );
    let maxPolyX = -Infinity;
    for (const bucket of [...geom.backBuckets, geom.frontBucket]) {
      for (const poly of bucket.polys) {
        for (const [px] of poly.pts) {
          if (px > maxPolyX) maxPolyX = px;
        }
      }
    }
    const targetRightX = w - FRAME_CORNER_PAD;
    assert.ok(
      Math.abs(maxPolyX - targetRightX) <= 0.5,
      `expected desktop maxPolyX aligned with w-${FRAME_CORNER_PAD} (${targetRightX}) for ${w}x${h}, got ${maxPolyX}`,
    );
  }

  const mobileGeom = buildProunTowerGeometry(390, 844);
  for (const bucket of [...mobileGeom.backBuckets, mobileGeom.frontBucket]) {
    for (const poly of bucket.polys) {
      for (const [px] of poly.pts) {
        assert.ok(
          px >= 0 && px <= 390,
          `mobile vertex out of horizontal viewport for 390x844: x=${px}`,
        );
      }
    }
  }
});

test("inner vermilion Proun core sits strictly inside outer wireframe cage bounding box", () => {
  const geom = buildProunTowerGeometry(1280, 720);
  const core = geom.coreCube.bboxRest;
  const cage = geom.cageBBox;
  assert.ok(
    core.minX > cage.minX,
    `core.minX (${core.minX}) should be > cage.minX (${cage.minX})`,
  );
  assert.ok(
    core.maxX < cage.maxX,
    `core.maxX (${core.maxX}) should be < cage.maxX (${cage.maxX})`,
  );
  assert.ok(
    core.minY > cage.minY,
    `core.minY (${core.minY}) should be > cage.minY (${cage.minY})`,
  );
  assert.ok(
    core.maxY < cage.maxY,
    `core.maxY (${core.maxY}) should be < cage.maxY (${cage.maxY})`,
  );
});

test("monolith architecture emits staggered shear slabs and interlocking cantilevers with back-face culling", () => {
  const geom = buildProunTowerGeometry(1280, 720);
  assert.ok(
    geom.stats.monolithSlabs >= 4,
    `expected >= 4 monolith shear slabs, got ${geom.stats.monolithSlabs}`,
  );
  assert.ok(
    geom.stats.cantileverElements >= 3,
    `expected >= 3 cantilever elements, got ${geom.stats.cantileverElements}`,
  );
  assert.ok(
    geom.stats.keptQuadCount > 0 &&
      geom.stats.keptQuadCount < geom.stats.rawQuadCount,
    `expected back-face culling to reduce quads (${geom.stats.keptQuadCount}/${geom.stats.rawQuadCount})`,
  );
});

test("tower render passes execute cleanly against mock canvas 2D context", () => {
  const geom = buildProunTowerGeometry(1280, 720);
  const mock = createMockCtx();
  renderTowerBackLayer(mock.ctx, geom, MOCK_PALETTE, 1);
  renderProunCoreDynamic(mock.ctx, geom, MOCK_PALETTE, 1, 2400, true);
  renderTowerFrontLayer(mock.ctx, geom, MOCK_PALETTE, 1);
  assert.ok(
    mock.getOps() > 200,
    `expected substantial draw operations, got ${mock.getOps()}`,
  );
});

test("rotated and parallaxed Proun core remains strictly inside outer cage bounds", () => {
  const geom = buildProunTowerGeometry(1280, 720);
  const cage = geom.cageBBox;
  const spins = [
    0,
    Math.PI / 3,
    (2 * Math.PI) / 3,
    Math.PI,
    (4 * Math.PI) / 3,
    (5 * Math.PI) / 3,
  ];
  for (const coreSpin of spins) {
    for (const coreFloatPhase of [0, Math.PI * 0.5, Math.PI * 1.5]) {
      for (const scroll of [0, 0.5, 1]) {
        for (const pointerX of [-1, 1]) {
          for (const pointerY of [-1, 1]) {
            const core = computeProunCoreBBox(geom, 1500, true, {
              scroll,
              pointerX,
              pointerY,
              transmitting: 1,
              coreSpin,
              coreFloatPhase,
            });
            assert.ok(
              core.minX > cage.minX &&
                core.maxX < cage.maxX &&
                core.minY > cage.minY &&
                core.maxY < cage.maxY,
              `core clipped cage at spin=${coreSpin.toFixed(2)} float=${coreFloatPhase.toFixed(2)} scroll=${scroll} ptr=(${pointerX},${pointerY}): ${JSON.stringify({ core, cage })}`,
            );
          }
        }
      }
    }
  }
});

test("coaxial Proun cube stays strictly inside outer cage and renders cleanly across 12 angles in night and day palettes", () => {
  const geom = buildProunTowerGeometry(1440, 900);
  const cage = geom.cageBBox;
  const dayPalette: TowerPalette = {
    isNight: false,
    vermilion: "204, 42, 26",
    vermilionHi: "224, 54, 34",
    vermilionLo: "138, 26, 18",
    line: "20, 18, 18",
    ink: "16, 14, 14",
    wire: "20, 18, 18",
    rim: "249, 244, 232",
    steelHi: "122, 134, 148",
    steel: "88, 100, 114",
    steelDark: "52, 60, 72",
    steelBack: "32, 38, 48",
    white: "249, 244, 232",
    black: "20, 18, 20",
  };
  for (let i = 0; i < 12; i++) {
    const coreSpin = (i / 12) * Math.PI * 2;
    const dyn = {
      scroll: 0.5,
      pointerX: 0,
      pointerY: 0,
      transmitting: 0,
      coreSpin,
      coreFloatPhase: i * 0.5,
    };
    const core = computeProunCoreBBox(geom, 1000, true, dyn);
    assert.ok(
      core.minX > cage.minX &&
        core.maxX < cage.maxX &&
        core.minY > cage.minY &&
        core.maxY < cage.maxY,
      `coaxial core escaped cage at step ${i} (${coreSpin.toFixed(2)} rad): ${JSON.stringify({ core, cage })}`,
    );
    const nightMock = createMockCtx();
    renderProunCoreDynamic(
      nightMock.ctx,
      geom,
      MOCK_PALETTE,
      1,
      1000,
      true,
      dyn,
    );
    const dayMock = createMockCtx();
    renderProunCoreDynamic(dayMock.ctx, geom, dayPalette, 1, 1000, true, dyn);
    assert.ok(
      nightMock.getOps() > 10 && dayMock.getOps() > 10,
      `expected valid draw ops at step ${i}`,
    );
  }
});
