// Mossbank Farm: the music. A tune for each season, written out here note by note and played
// with plain tones, like the sounds. Nothing is loaded.
//
// A tune is sixteen bars: eight, then eight that answer them. It is played through, then four
// bars pass with only the chords, and it begins again. At night and in the rain it is played
// more quietly, with less going on under it.

/** How a tone is shaped: held like a pipe, or struck and left to ring like a bell. */
interface Voice {
  wave: OscillatorType;
  held: boolean;
  /** Seconds a struck tone rings on after its note. */
  ring: number;
  /** How loud a tone an octave above sounds with it, from 0 to 1. */
  over: number;
}

export interface Tune {
  name: string;
  /** Beats a minute, and beats in a bar. */
  bpm: number;
  beats: number;
  /** How loud it is played against the others, so that a held tune and a struck one sound alike. */
  level: number;
  lead: Voice;
  /** How the chords are played under the tune. */
  style: "ripple" | "waltz" | "bells";
  /** The chord of each bar; two names share a bar between them. */
  chords: readonly string[];
  /** What is played over each bar: notes as name:beats, with - for a rest. */
  melody: readonly string[];
}

/** Bars in a tune, and bars of chords alone before it comes round again. */
export const TUNE_BARS = 16;
export const REST_BARS = 4;

export const TUNES: readonly Tune[] = [
  {
    name: "Spring",
    bpm: 96,
    beats: 4,
    level: 0.85,
    lead: { wave: "triangle", held: true, ring: 0.2, over: 0.2 },
    style: "ripple",
    chords: ["C", "Am", "F", "G", "C", "Am", "F G", "C", "F", "C", "Dm", "G", "F", "C", "Dm G", "C"],
    melody: [
      "G5:1 E5:.5 G5:.5 C6:1.5 G5:.5",
      "A5:1 E5:.5 A5:.5 C6:1 B5:.5 A5:.5",
      "A5:1.5 F5:.5 A5:1 C6:1",
      "B5:1 G5:1 D5:2",
      "G5:1 E5:.5 G5:.5 C6:1.5 E6:.5",
      "E6:1 C6:.5 A5:.5 C6:1 A5:1",
      "A5:.5 C6:.5 A5:.5 F5:.5 G5:.5 B5:.5 D6:1",
      "C6:3 -:1",
      "A5:1 C6:1 D6:1.5 C6:.5",
      "G5:1 C6:1 E6:1.5 D6:.5",
      "D6:1 A5:.5 F5:.5 A5:1 D6:1",
      "B5:1.5 A5:.5 G5:2",
      "A5:1 C6:1 D6:1.5 C6:.5",
      "E6:1 C6:.5 G5:.5 C6:2",
      "F5:.5 A5:.5 D6:1 B5:.5 D6:.5 G5:1",
      "E5:.5 G5:.5 C6:3",
    ],
  },
  {
    name: "Summer",
    bpm: 108,
    beats: 4,
    level: 1.2,
    lead: { wave: "triangle", held: false, ring: 0.22, over: 0.35 },
    style: "ripple",
    chords: ["G", "D", "Em", "C", "G", "D", "C", "G", "Em", "C", "G", "D", "Em", "C", "D", "G"],
    melody: [
      "D5:.5 G5:.5 B5:1 A5:.5 G5:.5 B5:1",
      "A5:1 F#5:.5 A5:.5 D6:2",
      "B5:.5 G5:.5 E5:1 G5:.5 B5:.5 E6:1",
      "E6:.5 D6:.5 C6:1 G5:2",
      "D5:.5 G5:.5 B5:1 A5:.5 G5:.5 D6:1",
      "D6:.5 C6:.5 A5:1 F#5:1 A5:1",
      "G5:.5 C6:.5 E6:1 D6:.5 C6:.5 A5:1",
      "G5:3 -:1",
      "E5:1 G5:1 B5:1.5 A5:.5",
      "G5:1 E5:1 C6:2",
      "B5:1 D6:1 B5:.5 A5:.5 G5:1",
      "A5:1.5 F#5:.5 D5:2",
      "E5:1 G5:1 B5:1.5 D6:.5",
      "E6:1 C6:1 G5:1 C6:1",
      "D6:.5 C6:.5 A5:.5 F#5:.5 A5:1 D6:1",
      "B5:1 G5:3",
    ],
  },
  {
    name: "Fall",
    bpm: 92,
    beats: 3,
    level: 0.8,
    lead: { wave: "sine", held: true, ring: 0.25, over: 0.3 },
    style: "waltz",
    chords: ["Am", "F", "C", "G", "Am", "F", "G", "Am", "C", "G", "Am", "Em", "F", "C", "E", "Am"],
    melody: [
      "E5:1 A5:1 C6:1",
      "A5:2 F5:1",
      "G5:1 C6:1 E6:1",
      "D6:2 B5:1",
      "C6:1 B5:1 A5:1",
      "A5:1.5 G5:.5 F5:1",
      "G5:1 B5:1 D6:1",
      "A5:3",
      "E6:1.5 D6:.5 C6:1",
      "B5:2 G5:1",
      "A5:1 C6:1 E6:1",
      "B5:2 G5:1",
      "A5:1 C6:1 A5:1",
      "G5:2 E5:1",
      "G#5:1 B5:1 E6:1",
      "A5:3",
    ],
  },
  {
    name: "Winter",
    bpm: 72,
    beats: 4,
    level: 1.1,
    lead: { wave: "sine", held: false, ring: 0.9, over: 0.3 },
    style: "bells",
    chords: ["Dm", "Bb", "F", "C", "Dm", "Bb", "C", "Dm", "F", "C", "Dm", "Am", "Bb", "F", "A", "Dm"],
    melody: [
      "A5:2 D6:2",
      "D6:1 Bb5:1 F5:2",
      "A5:2 C6:1 A5:1",
      "G5:3 E5:1",
      "F5:1 A5:1 D6:2",
      "D6:1 C6:1 Bb5:2",
      "C6:1 G5:1 E5:1 G5:1",
      "F5:1 D5:3",
      "C6:2 A5:1 F5:1",
      "E5:1 G5:1 C6:2",
      "D6:2 A5:2",
      "C6:1 A5:1 E5:2",
      "D5:1 F5:1 Bb5:2",
      "A5:2 C6:2",
      "C#6:1 A5:1 E5:1 A5:1",
      "D6:3 -:1",
    ],
  },
];

/** The low note of a chord, and the three it is made of. */
const CHORDS: Readonly<Record<string, readonly [string, string, string, string]>> = {
  C: ["C3", "E4", "G4", "C5"],
  G: ["G2", "D4", "G4", "B4"],
  D: ["D3", "F#4", "A4", "D5"],
  A: ["A2", "E4", "A4", "C#5"],
  E: ["E3", "E4", "G#4", "B4"],
  F: ["F2", "F4", "A4", "C5"],
  Bb: ["Bb2", "F4", "Bb4", "D5"],
  Am: ["A2", "E4", "A4", "C5"],
  Dm: ["D3", "F4", "A4", "D5"],
  Em: ["E3", "E4", "G4", "B4"],
};

const SEMITONE: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/** The pitch of a note written like A4, F#5 or Bb2, in hertz. */
export function pitch(name: string): number {
  const found = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!found) throw new Error(`Not a note: ${name}`);
  const semitone = (SEMITONE[found[1] ?? ""] ?? 0) + (found[2] === "#" ? 1 : found[2] === "b" ? -1 : 0);
  const midi = 12 * (Number(found[3]) + 1) + semitone;
  return 440 * 2 ** ((midi - 69) / 12);
}

/** A bar of melody as notes: the hertz of each (0 for a rest) and how many beats it lasts. */
export function barNotes(bar: string): [number, number][] {
  return bar
    .trim()
    .split(/\s+/)
    .map((word) => {
      const [name = "", beats = ""] = word.split(":");
      const length = Number(beats);
      if (!(length > 0)) throw new Error(`Not a length: ${word}`);
      return [name === "-" ? 0 : pitch(name), length];
    });
}

export function chordOf(name: string): readonly [string, string, string, string] {
  const chord = CHORDS[name];
  if (!chord) throw new Error(`Not a chord: ${name}`);
  return chord;
}

/** A tone to play: its pitch, how long, how loud, and its shape. */
export interface Note {
  part: "lead" | "chord" | "bass";
  f: number;
  /** Seconds. */
  d: number;
  v: number;
  voice: Voice;
}

/** A tune laid out in half beats, each with the tones that start on it. */
export interface Track {
  /** Seconds a half beat lasts. */
  stepTime: number;
  steps: readonly (readonly Note[])[];
}

const PLUCK: Voice = { wave: "triangle", held: false, ring: 0.3, over: 0 };
const BELL: Voice = { wave: "sine", held: false, ring: 1.1, over: 0.25 };
const LOW: Voice = { wave: "triangle", held: false, ring: 0.25, over: 0 };

const LEAD = 0.1;
const CHORD = 0.042;
const BASS = 0.075;

const tracks = new Map<string, Track>();

/** The tune of a season as it is played; calm is the quieter way of the night and the rain. */
export function trackOf(season: number, calm: boolean): Track {
  const key = `${season}:${calm}`;
  const kept = tracks.get(key);
  if (kept) return kept;
  const tune = TUNES[season % TUNES.length] ?? TUNES[0]!;
  const beat = 60 / tune.bpm;
  const perBar = tune.beats * 2;
  const steps: Note[][] = Array.from({ length: (TUNE_BARS + REST_BARS) * perBar }, () => []);
  for (let bar = 0; bar < TUNE_BARS + REST_BARS; bar++) {
    const names = (tune.chords[bar % TUNE_BARS] ?? "C").split(" ");
    for (let s = 0; s < perBar; s++) {
      const [low, ...tones] = chordOf(names[Math.floor((s / perBar) * names.length)] ?? "C");
      const here = steps[bar * perBar + s]!;
      const part = (i: number): number => pitch(tones[i % 3] ?? low);
      // the low note comes again wherever the chord changes
      const first = s % (perBar / names.length) === 0;
      switch (tune.style) {
        case "ripple":
          if (first || s === 4) here.push({ part: "bass", f: pitch(low), d: beat * 1.5, v: BASS, voice: LOW });
          if (!calm || s % 2 === 0) here.push({ part: "chord", f: part([0, 1, 2, 1, 0, 1, 2, 1][s] ?? 0), d: beat * 0.5, v: CHORD, voice: PLUCK });
          break;
        case "waltz":
          if (s === 0) here.push({ part: "bass", f: pitch(low), d: beat * 2, v: BASS, voice: LOW });
          else if (s % 2 === 0) for (let i = calm ? 1 : 0; i < 3; i++) here.push({ part: "chord", f: part(i), d: beat * 0.6, v: CHORD * 0.8, voice: PLUCK });
          break;
        case "bells":
          if (first) here.push({ part: "bass", f: pitch(low), d: beat * 3, v: BASS, voice: LOW });
          if (s % 2 === 0 && (!calm || s % 4 === 0)) here.push({ part: "chord", f: part([0, 1, 2, 1][s / 2] ?? 0), d: beat, v: CHORD, voice: BELL });
          break;
      }
    }
    if (bar >= TUNE_BARS) continue;
    let at = 0;
    for (const [f, length] of barNotes(tune.melody[bar] ?? "")) {
      if (f > 0) steps[bar * perBar + Math.round(at * 2)]?.push({ part: "lead", f, d: length * beat, v: calm ? LEAD * 0.6 : LEAD, voice: tune.lead });
      at += length;
    }
  }
  for (const step of steps) for (const note of step) note.v *= tune.level;
  const track: Track = { stepTime: beat / 2, steps };
  tracks.set(key, track);
  return track;
}

function tone(ctx: BaseAudioContext, out: AudioNode, f: number, when: number, d: number, v: number, voice: Voice): void {
  const gain = ctx.createGain();
  gain.connect(out);
  let end: number;
  gain.gain.setValueAtTime(0.0001, when);
  if (voice.held) {
    // a breath in, the note held, and a short breath out
    end = when + d + 0.22;
    gain.gain.linearRampToValueAtTime(v, when + Math.min(0.05, d / 3));
    gain.gain.exponentialRampToValueAtTime(v * 0.6, when + d);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
  } else {
    end = when + d + voice.ring;
    gain.gain.linearRampToValueAtTime(v, when + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
  }
  const osc = ctx.createOscillator();
  osc.type = voice.wave;
  osc.frequency.value = f;
  osc.connect(gain);
  osc.onended = () => gain.disconnect();
  osc.start(when);
  osc.stop(end + 0.02);
}

/** Sets one note to play at a time on any audio clock. */
export function playNote(ctx: BaseAudioContext, out: AudioNode, note: Note, when: number): void {
  tone(ctx, out, note.f, when, note.d, note.v, note.voice);
  if (note.voice.over > 0) tone(ctx, out, note.f * 2, when, note.d * 0.7, note.v * note.voice.over, { ...note.voice, over: 0 });
}
