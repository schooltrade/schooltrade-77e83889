// One chat recording or video plays at a time, and short UI tones stay silent while it does.
// On iOS Safari and Android a Web Audio tone (or a new AudioContext) takes the audio session
// from a playing <audio>/<video>, which is heard as the voice message dropping out and returning
// while its progress keeps moving.

export interface FocusableMedia {
  paused: boolean;
  ended: boolean;
  pause(): void;
}

const registered = new Set<FocusableMedia>();

type AudioSessionNavigator = Navigator & { audioSession?: { type: string } };

/** Call when a chat player starts: pauses every other chat player and asks the browser for a playback session. */
export function claimMediaFocus(media: FocusableMedia) {
  for (const other of registered) if (other !== media && !other.paused) other.pause();
  registered.add(media);
  try {
    const nav = typeof navigator !== "undefined" ? (navigator as AudioSessionNavigator) : undefined;
    if (nav?.audioSession && nav.audioSession.type !== "playback") nav.audioSession.type = "playback";
  } catch { /* optional browser feature */ }
}

/** Call when a player unmounts. */
export function releaseMediaFocus(media: FocusableMedia) {
  registered.delete(media);
}

/** True while any chat recording or video is actually playing. */
export function isChatMediaPlaying() {
  for (const media of registered) if (!media.paused && !media.ended) return true;
  return false;
}
