import { describe, expect, test } from "bun:test";
import { claimMediaFocus, isChatMediaPlaying, releaseMediaFocus } from "./mediaFocus";

const player = () => {
  const p = { paused: true, ended: false, pause() { p.paused = true; }, play() { p.paused = false; } };
  return p;
};

describe("chat media focus", () => {
  test("starting one recording pauses the other recording", () => {
    const a = player(); const b = player();
    a.play(); claimMediaFocus(a);
    b.play(); claimMediaFocus(b);
    expect(a.paused).toBe(true);
    expect(b.paused).toBe(false);
    releaseMediaFocus(a); releaseMediaFocus(b);
  });
  test("UI tones are suppressed only while chat media is really playing", () => {
    const a = player();
    claimMediaFocus(a);
    expect(isChatMediaPlaying()).toBe(false);
    a.play();
    expect(isChatMediaPlaying()).toBe(true);
    a.pause();
    expect(isChatMediaPlaying()).toBe(false);
    a.play(); releaseMediaFocus(a);
    expect(isChatMediaPlaying()).toBe(false);
  });
});
