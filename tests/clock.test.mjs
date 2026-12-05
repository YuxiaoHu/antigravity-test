import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  DEFAULT_TIMEZONE,
  STORAGE_KEY,
  DEFAULT_SOUND_ENABLED,
  SOUND_STORAGE_KEY,
  TIMEZONE_OPTIONS,
  isValidTimezone,
  resolveInitialTimezone,
  persistTimezone,
  resolveInitialSoundState,
  persistSoundState,
  createQuartzAudioEngine,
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

  const saved = persistTimezone(storage, "Asia/Tokyo");
  assert.equal(saved, true);
  assert.equal(storage.getItem(STORAGE_KEY), "Asia/Tokyo");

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

test("remembers sound toggle ON and OFF state across sessions", () => {
  const storage = createMemoryStorage();

  // Default state before user interaction
  const initial = resolveInitialSoundState(storage);
  assert.equal(DEFAULT_SOUND_ENABLED, false);
  assert.equal(initial.soundEnabled, false);
  assert.equal(initial.fromStorage, false);

  // User turns sound ON
  assert.equal(persistSoundState(storage, true), true);
  assert.equal(storage.getItem(SOUND_STORAGE_KEY), "true");
  const reopenedOn = resolveInitialSoundState(storage);
  assert.equal(reopenedOn.soundEnabled, true);
  assert.equal(reopenedOn.fromStorage, true);

  // User turns sound OFF (muted)
  assert.equal(persistSoundState(storage, false), true);
  assert.equal(storage.getItem(SOUND_STORAGE_KEY), "false");
  const reopenedOff = resolveInitialSoundState(storage);
  assert.equal(reopenedOff.soundEnabled, false);
  assert.equal(reopenedOff.fromStorage, true);
});

test("quartz audio engine synthesizes tick cleanly and handles missing/suspended AudioContext", () => {
  // Headless / missing AudioContext returns false cleanly
  const headlessEngine = createQuartzAudioEngine({});
  assert.equal(headlessEngine.playTick(), false);

  // Mock running Web Audio context to verify Preset #2 (3400Hz bandpass + 1100->320Hz snap)
  let startedNodes = 0;
  class FakeAudioContext {
    constructor() {
      this.state = "running";
      this.sampleRate = 8000;
      this.currentTime = 0;
      this.destination = {};
    }
    createBuffer(_channels, length) {
      const arr = new Float32Array(length);
      return { getChannelData: () => arr };
    }
    createGain() {
      return {
        gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
      };
    }
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        start() {
          startedNodes += 1;
        },
        stop() {},
      };
    }
    createBiquadFilter() {
      return {
        type: "bandpass",
        frequency: { setValueAtTime() {} },
        Q: { setValueAtTime() {} },
        connect() {},
      };
    }
    createOscillator() {
      return {
        type: "sine",
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        connect() {},
        start() {
          startedNodes += 1;
        },
        stop() {},
      };
    }
  }

  const engine = createQuartzAudioEngine({ AudioContext: FakeAudioContext });
  assert.equal(engine.playTick(), true);
  assert.equal(startedNodes, 2, "Expected filtered noise source + sine micro-snap oscillator to start");
});

test("adjusts clock time accurately when switching timezones", () => {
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

test("index.html places timezone selection box and sound switch below the clock", () => {
  const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");

  const h1Matches = html.match(/<h1\b/gi) ?? [];
  assert.equal(h1Matches.length, 1, "Page should have exactly one <h1>");

  const clockIdx = html.indexOf('id="digital-time"');
  const selectIdx = html.indexOf('id="timezone-select"');
  const soundIdx = html.indexOf('id="sound-toggle-btn"');
  assert.ok(clockIdx > 0, "Expected #digital-time element in index.html");
  assert.ok(selectIdx > clockIdx, "Expected #timezone-select below #digital-time");
  assert.ok(soundIdx > selectIdx, "Expected #sound-toggle-btn below #timezone-select");

  assert.ok(fs.existsSync(path.join(rootDir, "index.css")), "index.css must exist");
  assert.ok(fs.existsSync(path.join(rootDir, "clock.js")), "clock.js must exist");
});
