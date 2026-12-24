let speaker: AudioContext | undefined;

/** Two short peeps. Made on the spot, so there is no sound file, and only ever after somebody presses something. */
export function peep() {
  try {
    speaker ??= new AudioContext();
    void speaker.resume();
    for (const wait of [0, 0.24]) {
      for (const pitch of [415, 523]) {
        const tone = speaker.createOscillator();
        const volume = speaker.createGain();
        const from = speaker.currentTime + wait;
        tone.type = "sawtooth";
        tone.frequency.value = pitch;
        volume.gain.setValueAtTime(0, from);
        volume.gain.linearRampToValueAtTime(0.05, from + 0.015);
        volume.gain.setValueAtTime(0.05, from + 0.14);
        volume.gain.linearRampToValueAtTime(0, from + 0.19);
        tone.connect(volume).connect(speaker.destination);
        tone.start(from);
        tone.stop(from + 0.2);
      }
    }
  } catch {
    // No sound here. The auto still flashes and hops.
  }
}
