import assert from "node:assert/strict";
import { test } from "node:test";
import { REST_BARS, TUNES, TUNE_BARS, barNotes, chordOf, pitch, trackOf } from "./music.ts";

test("a note's name gives its pitch", () => {
  assert.equal(pitch("A4"), 440);
  assert.equal(Math.round(pitch("C5") * 100), 52325);
  assert.equal(Math.round(pitch("Bb4")), Math.round(pitch("A#4")));
  assert.equal(pitch("A5"), 880);
  assert.throws(() => pitch("H4"));
  assert.throws(() => pitch("A"));
});

test("there is a tune for each season, sixteen bars long, and every bar is full", () => {
  assert.equal(TUNES.length, 4);
  for (const tune of TUNES) {
    assert.equal(tune.chords.length, TUNE_BARS, `${tune.name}: chords`);
    assert.equal(tune.melody.length, TUNE_BARS, `${tune.name}: melody`);
    tune.melody.forEach((bar, index) => {
      const beats = barNotes(bar).reduce((sum, [, length]) => sum + length, 0);
      assert.equal(beats, tune.beats, `${tune.name}, bar ${index + 1} has ${beats} beats`);
      for (const [f, length] of barNotes(bar)) {
        assert.equal((length * 2) % 1, 0, `${tune.name}, bar ${index + 1}: notes fall on half beats`);
        if (f > 0) assert.ok(f >= 500 && f <= 1400, `${tune.name}, bar ${index + 1}: ${f} Hz is in a phone's good range`);
      }
    });
    for (const bar of tune.chords) {
      const names = bar.split(" ");
      assert.ok(names.length === 1 || names.length === 2, `${tune.name}: ${bar}`);
      for (const name of names) for (const note of chordOf(name)) assert.ok(pitch(note) > 60);
    }
    // it ends where it began, so that it can come round again
    assert.equal(tune.chords[TUNE_BARS - 1], tune.chords[0], tune.name);
  }
});

test("a tune is laid out in half beats: the tune, then bars of chords alone", () => {
  TUNES.forEach((tune, season) => {
    const track = trackOf(season, false);
    const perBar = tune.beats * 2;
    assert.equal(track.steps.length, (TUNE_BARS + REST_BARS) * perBar);
    assert.equal(track.stepTime, 60 / tune.bpm / 2);
    const lead = (from: number, to: number): number => track.steps.slice(from * perBar, to * perBar).reduce((sum, step) => sum + step.filter((note) => note.part === "lead").length, 0);
    const written = tune.melody.reduce((sum, bar) => sum + barNotes(bar).filter(([f]) => f > 0).length, 0);
    assert.equal(lead(0, TUNE_BARS), written, `${tune.name}: every written note is played`);
    assert.equal(lead(TUNE_BARS, TUNE_BARS + REST_BARS), 0, `${tune.name}: the tune rests`);
    for (let bar = 0; bar < TUNE_BARS + REST_BARS; bar++) {
      assert.ok(track.steps[bar * perBar]?.some((note) => note.part === "bass"), `${tune.name}: a low note starts bar ${bar + 1}`);
    }
    for (const step of track.steps) {
      for (const note of step) {
        assert.ok(Number.isFinite(note.f) && note.f > 60 && note.f < 1500, `${tune.name}: ${note.f} Hz`);
        assert.ok(note.d > 0 && note.d < 4 && note.v > 0 && note.v <= 0.13);
      }
    }
    assert.equal(trackOf(season, false), track, "a track is made once");
  });
});

test("the calm way of a tune has the same notes on top, softer, and less under them", () => {
  TUNES.forEach((tune, season) => {
    const full = trackOf(season, false);
    const calm = trackOf(season, true);
    assert.equal(calm.steps.length, full.steps.length);
    assert.equal(calm.stepTime, full.stepTime);
    const count = (track: typeof full, part: string): number => track.steps.reduce((sum, step) => sum + step.filter((note) => note.part === part).length, 0);
    assert.equal(count(calm, "lead"), count(full, "lead"), tune.name);
    assert.ok(count(calm, "chord") < count(full, "chord"), tune.name);
    const loud = (track: typeof full): number => Math.max(...track.steps.flat().filter((note) => note.part === "lead").map((note) => note.v));
    assert.ok(loud(calm) < loud(full), tune.name);
  });
});
