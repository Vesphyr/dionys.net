import { spawnSync } from "node:child_process";

const candidates =
  process.platform === "win32" ? ["python", "python3"] : ["python3", "python"];

let ran = false;

for (const cmd of candidates) {
  const probe = spawnSync(cmd, ["-c", "import fontTools"], {
    stdio: "ignore",
  });
  if (probe.status !== 0) continue;

  const result = spawnSync(cmd, ["scripts/subset-ui-font.py"], {
    stdio: "inherit",
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  ran = true;
  break;
}

if (!ran) {
  if (process.env.CI) {
    console.error(
      "[subset-ui-font] No Python interpreter with fontTools found in CI.",
    );
    process.exit(1);
  }
  console.warn(
    "[subset-ui-font] Skipping font subsetting locally (Python with fontTools not found); using existing UI font.",
  );
}
