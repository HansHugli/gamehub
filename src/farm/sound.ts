// Mossbank Farm: the sounds, made in code from tones and hiss. Nothing is loaded.
//
// A browser lets a page make sound only after a touch, so the first touch wakes the sound.
// A phone set to silent stays silent.
//
// The music (its notes are in music.ts) is played through the same clock, with its own volume.
//
// A phone can also leave the sound dead after the page was away (a locked screen, another app):
// it may say it is running and play nothing. So the sound is made anew on the first touch after
// the page comes back, and whenever its clock is found standing still.

import { playNote, trackOf } from "./music.ts";

export type Sound =
  | "step"
  | "till"
  | "water"
  | "refill"
  | "plant"
  | "harvest"
  | "gather"
  | "chop"
  | "fell"
  | "mine"
  | "crack"
  | "cut"
  | "place"
  | "lift"
  | "coin"
  | "drop"
  | "make"
  | "eat"
  | "no"
  | "tap"
  | "open"
  | "talk"
  | "chime"
  | "sour"
  | "goal"
  | "sleep"
  | "morning"
  | "cluck"
  | "moo"
  | "bark"
  | "mew"
  | "cast"
  | "nibble"
  | "bite"
  | "catch"
  | "cook";

interface Tone {
  /** Hertz at the start, and at the end when it slides. */
  f: number;
  to?: number;
  /** Seconds it lasts, and seconds after the start of the sound that it begins. */
  d: number;
  at?: number;
  /** How loud, from 0 to 1. */
  v: number;
  wave?: OscillatorType;
}
interface Hiss {
  d: number;
  at?: number;
  v: number;
  kind: BiquadFilterType;
  /** The filter's frequency at the start, and at the end when it sweeps. */
  f: number;
  to?: number;
  /** Seconds to swell from nothing; a hiss is sudden without it. */
  swell?: number;
}
type Part = Tone | Hiss;

const C5 = 523.25;
const E5 = 659.25;
const G5 = 783.99;
const C6 = 1046.5;
const E6 = 1318.5;
const G6 = 1568;

const knock = (at: number): Part[] => [
  { d: 0.06, at, v: 0.4, kind: "bandpass", f: 1100 },
  { f: 190, to: 90, d: 0.08, at, v: 0.22, wave: "triangle" },
];

/** Each sound, as the tones and hisses it is made of. */
export const SOUNDS: Readonly<Record<Sound, readonly Part[]>> = {
  step: [{ d: 0.05, v: 0.15, kind: "bandpass", f: 700 }],
  till: [
    { d: 0.13, v: 0.35, kind: "lowpass", f: 650, to: 250 },
    { f: 120, to: 60, d: 0.11, v: 0.3 },
  ],
  water: [{ d: 0.38, v: 0.45, kind: "bandpass", f: 2600, to: 1300, swell: 0.06 }],
  refill: [
    { d: 0.3, v: 0.14, kind: "lowpass", f: 900, swell: 0.05 },
    { f: 320, to: 620, d: 0.07, v: 0.16 },
    { f: 380, to: 740, d: 0.07, at: 0.1, v: 0.16 },
    { f: 440, to: 860, d: 0.08, at: 0.2, v: 0.16 },
  ],
  plant: [{ f: 480, to: 760, d: 0.08, v: 0.2 }],
  harvest: [
    { f: 520, to: 880, d: 0.09, v: 0.22, wave: "triangle" },
    { f: 880, to: 1320, d: 0.11, at: 0.07, v: 0.2, wave: "triangle" },
  ],
  gather: [
    { f: 660, to: 990, d: 0.08, v: 0.18, wave: "triangle" },
    { f: 990, to: 1480, d: 0.1, at: 0.06, v: 0.16, wave: "triangle" },
  ],
  chop: knock(0),
  fell: [
    { d: 0.4, v: 0.4, kind: "lowpass", f: 900, to: 180 },
    { f: 130, to: 40, d: 0.32, v: 0.4 },
    { d: 0.08, at: 0.02, v: 0.3, kind: "highpass", f: 2500 },
  ],
  mine: [
    { f: 1500, to: 950, d: 0.06, v: 0.22, wave: "triangle" },
    { d: 0.04, v: 0.25, kind: "highpass", f: 3200 },
  ],
  crack: [
    { f: 1500, to: 700, d: 0.07, v: 0.22, wave: "triangle" },
    { d: 0.22, v: 0.35, kind: "lowpass", f: 1800, to: 500 },
    { f: 95, to: 50, d: 0.18, v: 0.3 },
  ],
  cut: [{ d: 0.13, v: 0.22, kind: "highpass", f: 1800, to: 4200, swell: 0.03 }],
  place: [
    { f: 300, d: 0.04, v: 0.16, wave: "square" },
    { f: 200, d: 0.06, at: 0.05, v: 0.16, wave: "square" },
  ],
  lift: [{ f: 220, to: 440, d: 0.09, v: 0.18, wave: "triangle" }],
  coin: [
    { f: E6, d: 0.07, v: 0.16, wave: "triangle" },
    { f: 1760, d: 0.22, at: 0.07, v: 0.16, wave: "triangle" },
  ],
  drop: [
    { f: 210, to: 120, d: 0.1, v: 0.25 },
    { d: 0.05, v: 0.2, kind: "lowpass", f: 500 },
  ],
  make: [...knock(0), ...knock(0.12), ...knock(0.24), { f: 880, to: 1320, d: 0.14, at: 0.38, v: 0.18, wave: "triangle" }],
  eat: [
    { d: 0.05, v: 0.6, kind: "bandpass", f: 900 },
    { d: 0.05, at: 0.12, v: 0.6, kind: "bandpass", f: 750 },
    { d: 0.06, at: 0.24, v: 0.6, kind: "bandpass", f: 850 },
  ],
  no: [{ f: 170, to: 115, d: 0.18, v: 0.16, wave: "triangle" }],
  tap: [{ f: 700, d: 0.035, v: 0.13 }],
  open: [{ f: 500, to: 660, d: 0.07, v: 0.13 }],
  talk: [
    { f: 420, d: 0.05, v: 0.14, wave: "triangle" },
    { f: 520, d: 0.05, at: 0.07, v: 0.14, wave: "triangle" },
    { f: 460, d: 0.07, at: 0.14, v: 0.14, wave: "triangle" },
  ],
  chime: [
    { f: C6, d: 0.16, v: 0.16, wave: "triangle" },
    { f: E6, d: 0.16, at: 0.09, v: 0.16, wave: "triangle" },
    { f: G6, d: 0.3, at: 0.18, v: 0.16, wave: "triangle" },
  ],
  sour: [{ f: 311, to: 233, d: 0.3, v: 0.16, wave: "triangle" }],
  goal: [
    { f: C5, d: 0.12, v: 0.18, wave: "triangle" },
    { f: E5, d: 0.12, at: 0.1, v: 0.18, wave: "triangle" },
    { f: G5, d: 0.12, at: 0.2, v: 0.18, wave: "triangle" },
    { f: C6, d: 0.45, at: 0.3, v: 0.2, wave: "triangle" },
    { f: E6, d: 0.45, at: 0.3, v: 0.1 },
  ],
  sleep: [
    { f: G5, d: 0.4, v: 0.14 },
    { f: E5, d: 0.4, at: 0.26, v: 0.14 },
    { f: C5, d: 0.4, at: 0.52, v: 0.14 },
    { f: 392, d: 0.8, at: 0.78, v: 0.14 },
  ],
  cluck: [
    { f: 620, to: 880, d: 0.05, v: 0.2, wave: "square" },
    { f: 700, to: 940, d: 0.05, at: 0.09, v: 0.2, wave: "square" },
    { f: 760, to: 520, d: 0.09, at: 0.19, v: 0.2, wave: "square" },
    { d: 0.04, v: 0.12, kind: "bandpass", f: 1800 },
  ],
  moo: [
    { f: 150, to: 118, d: 0.62, v: 0.26, wave: "sawtooth" },
    { f: 302, to: 236, d: 0.6, v: 0.1, wave: "triangle" },
    { d: 0.6, v: 0.06, kind: "lowpass", f: 500, swell: 0.1 },
  ],
  // a puppy's two yaps, and a kitten's mew
  bark: [
    { f: 560, to: 330, d: 0.08, v: 0.22, wave: "sawtooth" },
    { d: 0.06, v: 0.14, kind: "bandpass", f: 1500 },
    { f: 600, to: 340, d: 0.09, at: 0.15, v: 0.22, wave: "sawtooth" },
    { d: 0.06, at: 0.15, v: 0.14, kind: "bandpass", f: 1500 },
  ],
  mew: [
    { f: 680, to: 1040, d: 0.13, v: 0.15, wave: "triangle" },
    { f: 1040, to: 760, d: 0.26, at: 0.12, v: 0.15, wave: "triangle" },
  ],
  cast: [
    { d: 0.2, v: 0.2, kind: "highpass", f: 1200, to: 3600, swell: 0.06 },
    { f: 520, to: 170, d: 0.09, at: 0.3, v: 0.2 },
    { d: 0.1, at: 0.3, v: 0.2, kind: "bandpass", f: 1500 },
  ],
  nibble: [{ f: 760, to: 520, d: 0.05, v: 0.1 }],
  bite: [
    { f: 430, to: 130, d: 0.13, v: 0.3 },
    { d: 0.16, v: 0.3, kind: "bandpass", f: 1900, to: 900 },
    { f: 1320, d: 0.08, at: 0.06, v: 0.16, wave: "triangle" },
  ],
  catch: [
    { d: 0.3, v: 0.32, kind: "bandpass", f: 2400, to: 900, swell: 0.03 },
    { f: C5, d: 0.12, at: 0.12, v: 0.16, wave: "triangle" },
    { f: E5, d: 0.12, at: 0.21, v: 0.16, wave: "triangle" },
    { f: G5, d: 0.26, at: 0.3, v: 0.16, wave: "triangle" },
  ],
  cook: [
    { d: 0.5, v: 0.13, kind: "highpass", f: 4200, swell: 0.06 },
    { d: 0.5, v: 0.08, kind: "bandpass", f: 2600, to: 3400, swell: 0.1 },
    { f: G6, d: 0.3, at: 0.46, v: 0.1, wave: "triangle" },
  ],
  morning: [
    { f: C5, d: 0.2, v: 0.14, wave: "triangle" },
    { f: E5, d: 0.2, at: 0.14, v: 0.14, wave: "triangle" },
    { f: G5, d: 0.4, at: 0.28, v: 0.14, wave: "triangle" },
    { f: 2500, to: 3300, d: 0.06, at: 0.62, v: 0.08 },
    { f: 2700, to: 3500, d: 0.06, at: 0.72, v: 0.08 },
    { f: 2400, to: 3100, d: 0.08, at: 0.9, v: 0.07 },
  ],
};

const hissOf = new WeakMap<BaseAudioContext, AudioBuffer>();
/** A second of hiss, made once for each place sound is played. */
function hiss(ctx: BaseAudioContext): AudioBuffer {
  let buffer = hissOf.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hissOf.set(ctx, buffer);
  }
  return buffer;
}

/** Sets a sound to play at a time on any audio clock: the live one, or one that only renders. */
export function schedule(ctx: BaseAudioContext, out: AudioNode, name: Sound, when: number): void {
  for (const part of SOUNDS[name]) {
    const start = when + (part.at ?? 0);
    const end = start + part.d;
    const gain = ctx.createGain();
    gain.connect(out);
    const swell = "kind" in part ? (part.swell ?? 0.004) : 0.006;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(part.v, start + Math.min(swell, part.d / 2));
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    if ("kind" in part) {
      const source = ctx.createBufferSource();
      source.buffer = hiss(ctx);
      source.loop = true;
      const filter = ctx.createBiquadFilter();
      filter.type = part.kind;
      filter.frequency.setValueAtTime(part.f, start);
      if (part.to) filter.frequency.exponentialRampToValueAtTime(part.to, end);
      source.connect(filter).connect(gain);
      source.onended = () => gain.disconnect();
      source.start(start, Math.random() * 0.5);
      source.stop(end + 0.02);
    } else {
      const osc = ctx.createOscillator();
      osc.type = part.wave ?? "sine";
      osc.frequency.setValueAtTime(part.f, start);
      if (part.to) osc.frequency.exponentialRampToValueAtTime(part.to, end);
      osc.connect(gain);
      osc.onended = () => gain.disconnect();
      osc.start(start);
      osc.stop(end + 0.02);
    }
  }
}

// ---------------------------------------------------------------- the live sound

const MASTER = 1;
const RAIN = 0.12;
/** A clock that has stood still across touches this many milliseconds apart is dead. */
const DEAD_AFTER = 1200;

let live: AudioContext | null = null;
let master: GainNode | null = null;
let rain: GainNode | null = null;
let muted = false;
let raining = false;
/** The page was away since the sound was made: the sound may be dead, whatever it says. */
let stale = false;
/** When the clock was last looked at, what it read, and since when it has not moved. */
let seenAt = 0;
let seenClock = 0;
let stuckSince: number | null = null;
const lastPlayed = new Map<Sound, number>();

/** The music has its own volume and its own switch: it does not pass through the sounds' volume. */
const MUSIC = 0.5;
/** How far ahead of the clock notes are set to play, and how often more are set, in seconds. */
const AHEAD = 0.6;
const EVERY = 0.15;
let music: GainNode | null = null;
let band: GainNode | null = null;
let musicOn = true;
/** The season whose tune is playing, or null for none yet. */
let tune: number | null = null;
let calm = false;
/** The half beat of the tune that comes next, and when on the audio clock it is due. */
let step = 0;
let dueAt = 0;
let ticking = false;

function level(node: GainNode, value: number, over: number): void {
  if (!live) return;
  node.gain.cancelScheduledValues(live.currentTime);
  node.gain.setTargetAtTime(value, live.currentTime, over);
}

/** Makes the sound: one volume for everything, and rain that runs all the time, turned up when it rains. */
function build(now: number): void {
  let ctx: AudioContext;
  try {
    ctx = new AudioContext();
  } catch {
    return; // the browser has none to give just now: the next touch asks again
  }
  live = ctx;
  master = ctx.createGain();
  master.gain.value = muted ? 0 : MASTER;
  master.connect(ctx.destination);
  rain = ctx.createGain();
  rain.gain.value = 0;
  const source = ctx.createBufferSource();
  source.buffer = hiss(ctx);
  source.loop = true;
  const low = ctx.createBiquadFilter();
  low.type = "lowpass";
  low.frequency.value = 2400;
  const high = ctx.createBiquadFilter();
  high.type = "highpass";
  high.frequency.value = 500;
  source.connect(low).connect(high).connect(rain).connect(master);
  source.start();
  level(rain, raining ? RAIN : 0, 0.4);
  // the music: the players, a soft echo of them, and the volume
  music = ctx.createGain();
  music.gain.value = musicOn ? MUSIC : 0;
  music.connect(ctx.destination);
  band = ctx.createGain();
  band.connect(music);
  const echo = ctx.createDelay(1);
  echo.delayTime.value = 0.31;
  const again = ctx.createGain();
  again.gain.value = 0.3;
  const far = ctx.createGain();
  far.gain.value = 0.3;
  band.connect(echo);
  echo.connect(again).connect(echo);
  echo.connect(far).connect(music);
  // a new clock starts at nothing: the tune goes on from where it was
  dueAt = 0;
  if (!ticking) {
    ticking = true;
    window.setInterval(tick, EVERY * 1000);
  }
  stale = false;
  seenAt = now;
  seenClock = ctx.currentTime;
  stuckSince = null;
  lastPlayed.clear();
}

/** Throws the sound away, so that the next touch makes it anew. */
function drop(): void {
  const old = live;
  live = null;
  master = null;
  rain = null;
  music = null;
  band = null;
  if (old && old.state !== "closed") void old.close().catch(() => undefined);
}

/** True when the sound was asked to run and its clock still stands where it stood a while ago. */
function dead(now: number): boolean {
  if (!live) return false;
  if (live.state === "closed") return true;
  if (now - seenAt < 400) return false; // the same touch: too soon to tell
  const moved = live.state === "running" && live.currentTime > seenClock;
  seenAt = now;
  seenClock = live.currentTime;
  if (moved) {
    stuckSince = null;
    return false;
  }
  if (stuckSince === null) {
    stuckSince = now;
    return false;
  }
  return now - stuckSince >= DEAD_AFTER;
}

/** Call from every touch. The first makes the sound; a later one wakes it, or makes it anew if it has died. */
export function wake(): void {
  if (typeof AudioContext === "undefined" || document.hidden) return;
  const now = performance.now();
  if (live && (stale || dead(now))) drop();
  if (!live) build(now);
  if (live && live.state !== "running") void live.resume().catch(() => undefined);
}

export function play(name: Sound): void {
  if (muted || !live || !master || live.state !== "running") return;
  // the same sound twice in a blink is one sound
  const now = live.currentTime;
  if (now - (lastPlayed.get(name) ?? -1) < 0.03) return;
  lastPlayed.set(name, now);
  schedule(live, master, name, now + 0.005);
}

export function isMuted(): boolean {
  return muted;
}
export function setMuted(value: boolean): void {
  muted = value;
  if (master) level(master, muted ? 0 : MASTER, 0.02);
}

/** Sets the notes of the next moments to play. Runs a few times a second for as long as the page lives. */
function tick(): void {
  if (!live || !band || live.state !== "running" || !musicOn || tune === null) return;
  const now = live.currentTime;
  // just begun, or fallen behind while the page was away: pick up from now
  if (dueAt < now) dueAt = now + 0.1;
  const track = trackOf(tune, calm);
  while (dueAt < now + AHEAD) {
    for (const note of track.steps[step % track.steps.length] ?? []) playNote(live, band, note, dueAt);
    dueAt += track.stepTime;
    step++;
  }
}

export function isMusicOn(): boolean {
  return musicOn;
}
export function setMusicOn(value: boolean): void {
  if (value && !musicOn) {
    step = 0;
    dueAt = 0;
  }
  musicOn = value;
  if (music) level(music, musicOn ? MUSIC : 0, 0.08);
}

/** Which season's tune to play, and whether to play it the calm way of the night and the rain. A new season starts its tune from the top. */
export function setTune(season: number, quiet: boolean): void {
  calm = quiet;
  if (season === tune) return;
  tune = season;
  step = 0;
}

/** Stops the tune for some seconds, as for the night, then starts it from the top. */
export function restTune(seconds: number): void {
  step = 0;
  dueAt = live ? live.currentTime + seconds : 0;
}

/** Turns the sound of rain up or down. */
export function setRain(on: boolean): void {
  raining = on;
  if (rain) level(rain, on ? RAIN : 0, 0.5);
}

/**
 * A page that is not on screen makes no sound. Once it has been away the sound is not trusted:
 * the next touch makes it anew, which is the one thing a phone always allows.
 */
export function setHidden(hidden: boolean): void {
  if (!hidden || !live) return;
  stale = true;
  if (live.state === "running") void live.suspend().catch(() => undefined);
}
