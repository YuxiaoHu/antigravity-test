import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_TIMEZONE,
  STORAGE_KEY,
  TIMEZONE_OPTIONS,
  isValidTimezone,
  resolveInitialTimezone,
  persistTimezone,
  getClockSnapshot,
} from "../clock.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");

function createMemoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, String(value));
    },
  };
}

test("defaults to Seattle timezone (America/Los_Angeles) when no preference is stored", () => {
  const storage = createMemoryStorage();
  const initial = resolveInitialTimezone(storage);

  assert.equal(DEFAULT_TIMEZONE, "America/Los_Angeles");
  assert.equal(initial.timeZone, "America/Los_Angeles");
  assert.equal(initial.fromStorage, false);
});

test("remembers selected timezone across sessions and restores it on reopen", () => {
  const storage = createMemoryStorage();

  // User selects Tokyo
  const saved = persistTimezone(storage, "Asia/Tokyo");
  assert.equal(saved, true);
  assert.equal(storage.getItem(STORAGE_KEY), "Asia/Tokyo");

  // Reopen app later using the same storage
  const reopened = resolveInitialTimezone(storage);
  assert.equal(reopened.timeZone, "Asia/Tokyo");
  assert.equal(reopened.fromStorage, true);
});

test("falls back to Seattle if stored timezone value is invalid", () => {
  const storage = createMemoryStorage({ [STORAGE_KEY]: "Mars/Olympus_Mons" });
  const initial = resolveInitialTimezone(storage);

  assert.equal(isValidTimezone("Mars/Olympus_Mons"), false);
  assert.equal(initial.timeZone, "America/Los_Angeles");
  assert.equal(initial.fromStorage, false);
});

test("adjusts clock time accurately when switching timezones", () => {
  // Fixed UTC instant: 2026-12-05T20:15:30Z
  // Seattle (PST, UTC-8): 12:15:30 PM on Saturday, Dec 5, 2026
  // Tokyo (JST, UTC+9):   05:15:30 AM on Sunday, Dec 6, 2026
  const fixedInstant = new Date("2026-12-05T20:15:30.000Z");

  const seattleSnap = getClockSnapshot(fixedInstant, "America/Los_Angeles", false);
  assert.equal(seattleSnap.timeText, "12:15:30");
  assert.equal(seattleSnap.periodText, "PM");
  assert.equal(seattleSnap.hours24, 12);
  assert.equal(seattleSnap.minutes, 15);
  assert.equal(seattleSnap.seconds, 30);
  assert.match(seattleSnap.dateText, /Saturday/);

  const tokyoSnap = getClockSnapshot(fixedInstant, "Asia/Tokyo", false);
  assert.equal(tokyoSnap.timeText, "05:15:30");
  assert.equal(tokyoSnap.periodText, "AM");
  assert.equal(tokyoSnap.hours24, 5);
  assert.match(tokyoSnap.dateText, /Sunday/);

  const tokyo24 = getClockSnapshot(fixedInstant, "Asia/Tokyo", true);
  assert.equal(tokyo24.timeText, "05:15:30");
  assert.equal(tokyo24.periodText, "");

  // Verify analog hand angles at 05:15:30
  assert.equal(tokyoSnap.secondAngle, 180);
  assert.equal(tokyoSnap.minuteAngle, 93);
});

test("all configured TIMEZONE_OPTIONS are valid IANA timezones with Seattle first", () => {
  assert.ok(TIMEZONE_OPTIONS.length >= 15);
  assert.equal(TIMEZONE_OPTIONS[0].value, "America/Los_Angeles");
  for (const option of TIMEZONE_OPTIONS) {
    assert.equal(
      isValidTimezone(option.value),
      true,
      `Expected ${option.value} to be a valid IANA timezone`
    );
  }
});

test("index.html places timezone selection box below the clock and includes required assets", () => {
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");

  const h1Matches = html.match(/<h1\b/gi) ?? [];
  assert.equal(h1Matches.length, 1, "Page should have exactly one <h1>");

  const clockIdx = html.indexOf('id="digital-time"');
  const selectIdx = html.indexOf('id="timezone-select"');
  assert.ok(clockIdx > 0, "Expected #digital-time element in index.html");
  assert.ok(selectIdx > clockIdx, "Expected #timezone-select below #digital-time");

  assert.ok(fs.existsSync(path.join(rootDir, "index.css")), "index.css must exist");
  assert.ok(fs.existsSync(path.join(rootDir, "clock.js")), "clock.js must exist");
});
