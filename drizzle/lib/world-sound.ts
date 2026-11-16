import type { World } from './worlds';

export type AmbientWorld = Exclude<World['id'], 'cyberpunk-city'>;

const instruments = {
  abyss: { root: 174.61, wave: 'sine', step: 5, decay: .5 },
  dreamcore: { root: 329.63, wave: 'sine', step: 7, decay: .75 },
  'zen-garden': { root: 293.66, wave: 'triangle', step: 5, decay: .44 },
  'dark-academia': { root: 220, wave: 'triangle', step: 3, decay: .6 },
} satisfies Record<AmbientWorld, { root: number; wave: OscillatorType; step: number; decay: number }>;

export function createWorldSound(world: AmbientWorld) {
  const context = new AudioContext();
  const output = context.createGain();
  output.connect(context.destination);
  const { root, wave, step, decay } = instruments[world];

  function play(frequency: number, start: number, duration: number, volume: number) {
    const note = context.createOscillator();
    const envelope = context.createGain();
    note.type = wave;
    note.frequency.value = frequency;
    envelope.gain.setValueAtTime(0, start);
    envelope.gain.linearRampToValueAtTime(volume, start + .035);
    envelope.gain.exponentialRampToValueAtTime(.0005, start + duration);
    note.connect(envelope).connect(output);
    note.onended = () => {
      note.disconnect();
      envelope.disconnect();
    };
    note.start(start);
    note.stop(start + duration);
  }

  function ready() {
    return context.state === 'running' && !document.hidden && output.gain.value > 0;
  }

  return {
    enable() {
      output.gain.value = 1;
      if (context.state !== 'running') void context.resume().catch(() => {});
    },
    mute() { output.gain.value = 0; },
    progress(amount: number) {
      if (!ready()) return;
      const now = context.currentTime;
      const pitch = root * 2 ** (amount * .5);
      play(pitch, now, decay, .12);
      play(pitch * 2 ** (step / 12), now + .09, decay, .092);
    },
    release() {
      if (!ready()) return;
      const now = context.currentTime;
      play(root, now, 1.15, .13);
      play(root * 1.5, now + .11, 1.2, .09);
      play(root * 2, now + .24, 1.3, .077);
    },
    close() { void context.close().catch(() => {}); },
  };
}

export type WorldSound = ReturnType<typeof createWorldSound>;
