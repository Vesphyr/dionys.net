import { spawnSync } from "node:child_process";

const candidates =
  process.platform === "win32" ? ["python", "python3"] : ["python3", "python"];

let ran = false;

for (const cmd of candidates) {
  const probe = spawnSync(cmd, ["-c", "import playwright"], {
    stdio: "ignore",
  });
  if (probe.status !== 0) continue;

  const result = spawnSync(cmd, ["scripts/verify-e2e.py"], {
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
      "[verify-e2e] No Python interpreter with playwright found in CI.",
    );
    process.exit(1);
  }
  console.warn(
    "[verify-e2e] Skipping E2E verification locally (Python with playwright not found).",
  );
}
