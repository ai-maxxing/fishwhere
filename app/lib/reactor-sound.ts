export function createReactorSound() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = .65;
  output.connect(context.destination);

  const noise = context.createBuffer(1, Math.round(context.sampleRate * 2.4), context.sampleRate);
  const samples = noise.getChannelData(0);
  let rumble = 0;
  for (let index = 0; index < samples.length; index++) {
    const sample = Math.random() * 2 - 1;
    rumble = rumble * .965 + sample * .035;
    samples[index] = sample * .39 + rumble * 2.5;
  }

  function play(kind: 'thunder' | 'splash', strength: number) {
    if (context.state !== 'running' || document.hidden || output.gain.value === 0) return;
    const splash = kind === 'splash';
    const now = context.currentTime;
    const duration = splash ? .62 : .58 + strength * 1.52;
    const source = context.createBufferSource();
    source.buffer = noise;
    const band = context.createBiquadFilter();
    band.type = 'bandpass';
    band.Q.value = splash ? .73 : .59;
    band.frequency.setValueAtTime(splash ? 1600 : 740 - strength * 280, now);
    band.frequency.exponentialRampToValueAtTime(splash ? 450 : 58, now + duration);

    const gain = context.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(splash ? .44 : .24 + strength * .59, now + .052);
    gain.gain.exponentialRampToValueAtTime(.015, now + duration * .74);
    gain.gain.linearRampToValueAtTime(0, now + duration);
    source.connect(band).connect(gain).connect(output);
    source.onended = () => {
      source.disconnect();
      band.disconnect();
      gain.disconnect();
    };
    source.start(now, splash ? .4 : 0, duration);
  }

  return {
    unlock() {
      if (context.state === 'suspended') void context.resume().catch(() => {});
    },
    mute(muted: boolean) {
      output.gain.value = muted ? 0 : .65;
    },
    thunder(strength = .64) { play('thunder', strength); },
    splash() { play('splash', 0); },
    close() { void context.close().catch(() => {}); },
  };
}

export type ReactorSound = ReturnType<typeof createReactorSound>;
