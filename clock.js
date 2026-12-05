/**
 * World Timepiece — Core Clock, Timezone & Quartz Tick Sound Persistence Module
 * Defaults to Seattle time (America/Los_Angeles) and remembers timezone + sound state in localStorage.
 */

export const DEFAULT_TIMEZONE = "America/Los_Angeles";
export const STORAGE_KEY = "world_clock_selected_timezone";
export const HOUR_FORMAT_STORAGE_KEY = "world_clock_use_24h";

export const DEFAULT_SOUND_ENABLED = false;
export const SOUND_STORAGE_KEY = "world_clock_sound_enabled";

export const TIMEZONE_OPTIONS = [
  { value: "America/Los_Angeles", label: "Seattle · Pacific Time (US & Canada)" },
  { value: "America/Anchorage", label: "Anchorage · Alaska Time" },
  { value: "Pacific/Honolulu", label: "Honolulu · Hawaii Time" },
  { value: "America/Denver", label: "Denver · Mountain Time" },
  { value: "America/Chicago", label: "Chicago · Central Time" },
  { value: "America/New_York", label: "New York · Eastern Time" },
  { value: "America/Toronto", label: "Toronto · Eastern Time" },
  { value: "America/Sao_Paulo", label: "São Paulo · Brasília Time" },
  { value: "UTC", label: "UTC · Coordinated Universal Time" },
  { value: "Europe/London", label: "London · UK Time" },
  { value: "Europe/Paris", label: "Paris · Central European Time" },
  { value: "Europe/Berlin", label: "Berlin · Central European Time" },
  { value: "Europe/Zurich", label: "Zurich · Central European Time" },
  { value: "Africa/Cairo", label: "Cairo · Eastern European Time" },
  { value: "Asia/Dubai", label: "Dubai · Gulf Standard Time" },
  { value: "Asia/Kolkata", label: "Mumbai · India Standard Time" },
  { value: "Asia/Bangkok", label: "Bangkok · Indochina Time" },
  { value: "Asia/Singapore", label: "Singapore · Singapore Time" },
  { value: "Asia/Shanghai", label: "Shanghai / Beijing · China Standard Time" },
  { value: "Asia/Taipei", label: "Taipei · Taipei Standard Time" },
  { value: "Asia/Hong_Kong", label: "Hong Kong · Hong Kong Time" },
  { value: "Asia/Seoul", label: "Seoul · Korea Standard Time" },
  { value: "Asia/Tokyo", label: "Tokyo · Japan Standard Time" },
  { value: "Australia/Sydney", label: "Sydney · Australian Eastern Time" },
  { value: "Pacific/Auckland", label: "Auckland · New Zealand Time" },
];

/**
 * Checks whether an IANA timezone identifier is supported by the runtime.
 * @param {string | null | undefined} timeZone
 * @returns {boolean}
 */
export function isValidTimezone(timeZone) {
  if (typeof timeZone !== "string" || timeZone.trim() === "") {
    return false;
  }
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves the active timezone from storage, falling back to Seattle (America/Los_Angeles).
 * @param {Pick<Storage, "getItem"> | null | undefined} storage
 * @returns {{ timeZone: string, fromStorage: boolean }}
 */
export function resolveInitialTimezone(storage) {
  try {
    const saved = storage?.getItem(STORAGE_KEY);
    if (saved && isValidTimezone(saved)) {
      return { timeZone: saved, fromStorage: true };
    }
  } catch {
    // Ignore storage read errors (e.g., restricted privacy mode)
  }
  return { timeZone: DEFAULT_TIMEZONE, fromStorage: false };
}

/**
 * Persists the user's selected timezone to storage.
 * @param {Pick<Storage, "setItem"> | null | undefined} storage
 * @param {string} timeZone
 * @returns {boolean}
 */
export function persistTimezone(storage, timeZone) {
  if (!isValidTimezone(timeZone)) {
    return false;
  }
  try {
    storage?.setItem(STORAGE_KEY, timeZone);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves saved sound on/off state from storage.
 * @param {Pick<Storage, "getItem"> | null | undefined} storage
 * @returns {{ soundEnabled: boolean, fromStorage: boolean }}
 */
export function resolveInitialSoundState(storage) {
  try {
    const saved = storage?.getItem(SOUND_STORAGE_KEY);
    if (saved === "true") {
      return { soundEnabled: true, fromStorage: true };
    }
    if (saved === "false") {
      return { soundEnabled: false, fromStorage: true };
    }
  } catch {
    // Ignore storage read errors
  }
  return { soundEnabled: DEFAULT_SOUND_ENABLED, fromStorage: false };
}

/**
 * Persists sound on/off preference to storage.
 * @param {Pick<Storage, "setItem"> | null | undefined} storage
 * @param {boolean} enabled
 * @returns {boolean}
 */
export function persistSoundState(storage, enabled) {
  try {
    storage?.setItem(SOUND_STORAGE_KEY, String(Boolean(enabled)));
    return true;
  } catch {
    return false;
  }
}

/**
 * Creates a Web Audio synthesizer for Preset #2: Crisp Quartz Watch Click.
 * Handles browser autoplay suspension and unlocks automatically on first user interaction if needed.
 * @param {Window & typeof globalThis | undefined} [win=globalThis.window]
 * @param {() => void} [onStateChange]
 */
export function createQuartzAudioEngine(win = globalThis.window, onStateChange = () => {}) {
  let audioCtx = null;
  let noiseBuffer = null;

  function ensureContext() {
    if (!win) return null;
    const AudioCtx = win.AudioContext || win.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
      const sampleRate = audioCtx.sampleRate;
      const length = Math.floor(sampleRate * 0.08);
      noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.012));
      }
      audioCtx.addEventListener?.("statechange", onStateChange);
    }

    if (audioCtx.state === "suspended") {
      audioCtx.resume().then(onStateChange).catch(() => {});
    }
    return audioCtx;
  }

  function playTick(gainLevel = 0.65) {
    const ctx = ensureContext();
    if (!ctx || !noiseBuffer || ctx.state !== "running") {
      return false;
    }

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(gainLevel, now);
    master.connect(ctx.destination);

    // High-precision quartz stepper transient (bandpass 3400 Hz, Q=6)
    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(3400, now);
    bp.Q.setValueAtTime(6.0, now);

    const clickGain = ctx.createGain();
    clickGain.gain.setValueAtTime(0.8, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.01);

    noise.connect(bp);
    bp.connect(clickGain);
    clickGain.connect(master);
    noise.start(now);
    noise.stop(now + 0.015);

    // Crisp micro-snap body (1100 Hz -> 320 Hz in 8ms)
    const snapOsc = ctx.createOscillator();
    snapOsc.type = "sine";
    snapOsc.frequency.setValueAtTime(1100, now);
    snapOsc.frequency.exponentialRampToValueAtTime(320, now + 0.008);

    const snapGain = ctx.createGain();
    snapGain.gain.setValueAtTime(0.18, now);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.009);

    snapOsc.connect(snapGain);
    snapGain.connect(master);
    snapOsc.start(now);
    snapOsc.stop(now + 0.012);

    return true;
  }

  function isSuspended() {
    return Boolean(audioCtx && audioCtx.state === "suspended");
  }

  return {
    ensureContext,
    playTick,
    isSuspended,
  };
}

/**
 * Returns a friendly display label for a given timezone.
 * @param {string} timeZone
 * @returns {string}
 */
export function getTimezoneDisplayName(timeZone) {
  const match = TIMEZONE_OPTIONS.find((opt) => opt.value === timeZone);
  if (match) {
    return match.label.split(" · ")[0];
  }
  const parts = timeZone.split("/");
  return parts[parts.length - 1].replace(/_/g, " ");
}

/**
 * Computes formatted digital fields and analog hand angles for a Date in a target timezone.
 * @param {Date} date
 * @param {string} timeZone
 * @param {boolean} [use24Hour=false]
 */
export function getClockSnapshot(date, timeZone, use24Hour = false) {
  const safeZone = isValidTimezone(timeZone) ? timeZone : DEFAULT_TIMEZONE;

  const numericParts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeZone,
    hour12: false,
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);

  const partValue = (type) =>
    numericParts.find((p) => p.type === type)?.value ?? "00";

  const hours24 = Number.parseInt(partValue("hour"), 10) % 24;
  const minutes = Number.parseInt(partValue("minute"), 10);
  const seconds = Number.parseInt(partValue("second"), 10);

  let displayHourStr;
  let periodText = "";
  if (use24Hour) {
    displayHourStr = String(hours24).padStart(2, "0");
  } else {
    const hour12 = hours24 % 12 || 12;
    displayHourStr = String(hour12).padStart(2, "0");
    periodText = hours24 >= 12 ? "PM" : "AM";
  }

  const timeText = `${displayHourStr}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

  const dateText = new Intl.DateTimeFormat("en-US", {
    timeZone: safeZone,
    weekday: "long",
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);

  const shortZoneParts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeZone,
    timeZoneName: "short",
  }).formatToParts(date);
  const shortZone =
    shortZoneParts.find((p) => p.type === "timeZoneName")?.value ?? safeZone;

  const offsetParts = new Intl.DateTimeFormat("en-US", {
    timeZone: safeZone,
    timeZoneName: "shortOffset",
  }).formatToParts(date);
  const rawOffset =
    offsetParts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  const gmtOffset = rawOffset === "GMT" ? "UTC±00:00" : rawOffset.replace("GMT", "UTC");

  // Analog clock angles (0 deg = 12 o'clock)
  const secondAngle = seconds * 6;
  const minuteAngle = minutes * 6 + seconds * 0.1;
  const hourAngle = (hours24 % 12) * 30 + minutes * 0.5 + seconds * (0.5 / 60);

  return {
    timeZone: safeZone,
    cityName: getTimezoneDisplayName(safeZone),
    timeText,
    periodText,
    dateText,
    shortZone,
    gmtOffset,
    isoString: date.toISOString(),
    hours24,
    minutes,
    seconds,
    hourAngle,
    minuteAngle,
    secondAngle,
  };
}

/**
 * Builds the 60 SVG minute/hour tick marks inside a target <g> element.
 * @param {Document} doc
 * @param {Element | null} ticksGroup
 */
function buildDialTicks(doc, ticksGroup) {
  if (!ticksGroup) return;
  const svgNs = "http://www.w3.org/2000/svg";
  ticksGroup.innerHTML = "";
  for (let i = 0; i < 60; i += 1) {
    const line = doc.createElementNS(svgNs, "line");
    const isMajor = i % 5 === 0;
    line.setAttribute("x1", "100");
    line.setAttribute("y1", isMajor ? "10" : "12");
    line.setAttribute("x2", "100");
    line.setAttribute("y2", isMajor ? "20" : "16.5");
    line.setAttribute(
      "class",
      isMajor ? "dial-tick-major" : "dial-tick-minor"
    );
    line.setAttribute("transform", `rotate(${i * 6} 100 100)`);
    ticksGroup.appendChild(line);
  }
}

/**
 * Initializes the live clock application in a browser DOM.
 * @param {Document} [doc=globalThis.document]
 * @param {Storage | undefined} [storage=globalThis.localStorage]
 */
export function initClockApp(doc = globalThis.document, storage = globalThis.localStorage) {
  if (!doc) return null;

  const selectEl = doc.getElementById("timezone-select");
  const timeEl = doc.getElementById("digital-time");
  const periodEl = doc.getElementById("digital-period");
  const dateEl = doc.getElementById("clock-date");
  const cityEl = doc.getElementById("city-heading");
  const offsetEl = doc.getElementById("clock-zone-badge");
  const statusEl = doc.getElementById("persistence-status");
  const resetBtn = doc.getElementById("reset-timezone-btn");
  const formatBtn = doc.getElementById("format-toggle-btn");
  const soundRowEl = doc.getElementById("sound-control-row");
  const soundToggleBtn = doc.getElementById("sound-toggle-btn");
  const soundStatusEl = doc.getElementById("sound-status");
  const iconSoundOn = doc.getElementById("icon-sound-on");
  const iconSoundOff = doc.getElementById("icon-sound-off");
  const hourHand = doc.getElementById("hand-hour");
  const minuteHand = doc.getElementById("hand-minute");
  const secondHand = doc.getElementById("hand-second");
  const ticksGroup = doc.getElementById("dial-ticks");

  buildDialTicks(doc, ticksGroup);

  const initialTz = resolveInitialTimezone(storage);
  let activeTimezone = initialTz.timeZone;

  const initialSound = resolveInitialSoundState(storage);
  let soundEnabled = initialSound.soundEnabled;

  let use24Hour = false;
  try {
    use24Hour = storage?.getItem(HOUR_FORMAT_STORAGE_KEY) === "true";
  } catch {
    use24Hour = false;
  }

  const win = doc.defaultView || globalThis.window;
  const audioEngine = createQuartzAudioEngine(win, () => {
    updateSoundUI();
  });

  // If user previously left sound ON, try to initialize/resume audio immediately,
  // and also unlock seamlessly on first gesture if browser autoplay policy suspended it.
  if (soundEnabled) {
    audioEngine.ensureContext();
  }

  function unlockAudioOnGesture() {
    if (soundEnabled && audioEngine.isSuspended()) {
      audioEngine.ensureContext();
    }
  }

  if (win) {
    win.addEventListener("pointerdown", unlockAudioOnGesture, { passive: true });
    win.addEventListener("keydown", unlockAudioOnGesture, { passive: true });
    win.addEventListener("touchstart", unlockAudioOnGesture, { passive: true });
  }

  // Populate timezone <select> options, ensuring saved custom timezone is present if valid
  if (selectEl) {
    selectEl.innerHTML = "";
    const optionsList = [...TIMEZONE_OPTIONS];
    if (!optionsList.some((o) => o.value === activeTimezone)) {
      optionsList.unshift({
        value: activeTimezone,
        label: `${getTimezoneDisplayName(activeTimezone)} (${activeTimezone})`,
      });
    }
    for (const opt of optionsList) {
      const optionNode = doc.createElement("option");
      optionNode.value = opt.value;
      optionNode.textContent = opt.label;
      selectEl.appendChild(optionNode);
    }
    selectEl.value = activeTimezone;
  }

  function updateStatusText(fromSaved) {
    if (statusEl) {
      if (fromSaved) {
        statusEl.textContent = `Remembered timezone · ${activeTimezone}`;
      } else if (activeTimezone === DEFAULT_TIMEZONE) {
        statusEl.textContent = `Default timezone · Seattle (${DEFAULT_TIMEZONE})`;
      } else {
        statusEl.textContent = `Saved preference · ${activeTimezone}`;
      }
    }
    if (resetBtn) {
      resetBtn.hidden = activeTimezone === DEFAULT_TIMEZONE;
    }
    if (formatBtn) {
      formatBtn.textContent = use24Hour ? "24H" : "12H";
      formatBtn.setAttribute("aria-pressed", String(use24Hour));
    }
  }

  function updateSoundUI() {
    if (soundToggleBtn) {
      soundToggleBtn.setAttribute("aria-checked", String(soundEnabled));
    }
    if (soundRowEl) {
      soundRowEl.setAttribute("data-sound-on", String(soundEnabled));
    }
    if (iconSoundOn) {
      iconSoundOn.hidden = !soundEnabled;
    }
    if (iconSoundOff) {
      iconSoundOff.hidden = soundEnabled;
    }
    if (soundStatusEl) {
      if (!soundEnabled) {
        soundStatusEl.textContent = "Muted · state remembered";
      } else if (audioEngine.isSuspended()) {
        soundStatusEl.textContent = "On · click anywhere to resume audio";
      } else {
        soundStatusEl.textContent = "On · crisp quartz tick every second";
      }
    }
  }

  let lastTickedSecond = null;

  function renderNow(fromSecondTick = false) {
    const snap = getClockSnapshot(new Date(), activeTimezone, use24Hour);

    if (timeEl) {
      timeEl.textContent = snap.timeText;
      timeEl.setAttribute("datetime", snap.isoString);
    }
    if (periodEl) {
      periodEl.textContent = snap.periodText;
      periodEl.hidden = use24Hour;
    }
    if (dateEl) {
      dateEl.textContent = snap.dateText;
    }
    if (cityEl) {
      cityEl.textContent = `${snap.cityName} · ${snap.shortZone}`;
    }
    if (offsetEl) {
      offsetEl.textContent = snap.gmtOffset;
    }
    if (hourHand) {
      hourHand.setAttribute("transform", `rotate(${snap.hourAngle} 100 100)`);
    }
    if (minuteHand) {
      minuteHand.setAttribute("transform", `rotate(${snap.minuteAngle} 100 100)`);
    }
    if (secondHand) {
      secondHand.setAttribute("transform", `rotate(${snap.secondAngle} 100 100)`);
    }

    if (fromSecondTick && snap.seconds !== lastTickedSecond) {
      lastTickedSecond = snap.seconds;
      if (soundEnabled) {
        audioEngine.playTick();
      }
    } else if (lastTickedSecond === null) {
      lastTickedSecond = snap.seconds;
    }
  }

  if (selectEl) {
    selectEl.addEventListener("change", (event) => {
      const chosen = event.target.value;
      if (isValidTimezone(chosen)) {
        activeTimezone = chosen;
        persistTimezone(storage, chosen);
        updateStatusText(false);
        renderNow(false);
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      activeTimezone = DEFAULT_TIMEZONE;
      persistTimezone(storage, DEFAULT_TIMEZONE);
      if (selectEl) {
        selectEl.value = DEFAULT_TIMEZONE;
      }
      updateStatusText(false);
      renderNow(false);
    });
  }

  if (formatBtn) {
    formatBtn.addEventListener("click", () => {
      use24Hour = !use24Hour;
      try {
        storage?.setItem(HOUR_FORMAT_STORAGE_KEY, String(use24Hour));
      } catch {
        // Ignore storage write errors
      }
      updateStatusText(false);
      renderNow(false);
    });
  }

  if (soundToggleBtn) {
    soundToggleBtn.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      persistSoundState(storage, soundEnabled);
      if (soundEnabled) {
        audioEngine.ensureContext();
        audioEngine.playTick();
      }
      updateSoundUI();
    });
  }

  updateStatusText(initialTz.fromStorage);
  updateSoundUI();
  renderNow(false);

  // Align ticks cleanly with the system second boundary so the clock never drifts
  let timerId = null;
  function scheduleNextTick() {
    const delay = 1000 - (Date.now() % 1000) + 4;
    timerId = setTimeout(() => {
      renderNow(true);
      scheduleNextTick();
    }, delay);
  }
  scheduleNextTick();

  return {
    getActiveTimezone: () => activeTimezone,
    isSoundEnabled: () => soundEnabled,
    stop: () => {
      if (timerId !== null) clearTimeout(timerId);
    },
  };
}

// Auto-initialize when loaded directly in a browser document
if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initClockApp());
  } else {
    initClockApp();
  }
}
