import assert from "node:assert/strict";
import test from "node:test";
import {
  formatDateToYYYYMMDD,
  getRunningDays,
} from "../src/utils/date-utils.ts";

test("formatDateToYYYYMMDD respects UTC+8 default and explicit timezone offset", () => {
  assert.equal(
    formatDateToYYYYMMDD(new Date("2026-04-01T00:00:00.000Z")),
    "2026-04-01",
  );
  assert.equal(
    formatDateToYYYYMMDD(new Date("2026-04-01T16:30:00.000Z")),
    "2026-04-02",
  );
  assert.equal(
    formatDateToYYYYMMDD(new Date("2026-04-01T16:30:00.000Z"), 0),
    "2026-04-01",
  );
});

test("getRunningDays respects the configured site timezone", () => {
  assert.equal(
    getRunningDays("2026-03-03", 8, new Date("2026-04-15T00:30:00.000Z")),
    43,
  );

  assert.equal(
    getRunningDays("2026-03-03", -5, new Date("2026-03-04T04:30:00.000Z")),
    0,
  );

  assert.equal(
    getRunningDays("2026-03-03", -5, new Date("2026-03-04T05:30:00.000Z")),
    1,
  );
});
