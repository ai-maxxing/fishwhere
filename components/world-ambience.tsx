'use client';

import { useEffect, useImperativeHandle, useRef, useState, type Ref } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { createWorldSound, type AmbientWorld, type WorldSound } from '@/lib/world-sound';

export type WorldAmbienceControls = { activate: () => void };

type Props = {
  world: AmbientWorld;
  completed: number;
  progress: number;
  freed: boolean;
  ref: Ref<WorldAmbienceControls>;
};

export default function WorldAmbience({world, completed, progress, freed, ref}: Props) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const cues = useRef<WorldSound | null>(null);
  const choice = useRef<'waiting' | 'on' | 'muted'>('waiting');
  const previous = useRef({completed, progress});
  const releasePending = useRef(false);
  const [enabled, setEnabled] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const audio = audioRef.current;
    return () => {
      audio?.pause();
      cues.current?.close();
      cues.current = null;
    };
  }, []);

  useEffect(() => {
    const last = previous.current;
    if (progress < 1) releasePending.current = false;
    if (progress === 1 && last.progress < 1) releasePending.current = true;
    if (completed > last.completed && progress > last.progress) {
      cues.current?.progress(progress);
    }
    if (freed && progress === 1 && releasePending.current) {
      releasePending.current = false;
      cues.current?.release();
    }
    previous.current = {completed, progress};
  }, [completed, progress, freed]);

  function enable() {
    choice.current = 'on';
    setEnabled(true);
    setFailed(false);
    if (typeof AudioContext !== 'undefined') {
      try {
        cues.current ??= createWorldSound(world);
        cues.current.enable();
      } catch {
        // Ambient playback can still work when Web Audio is unavailable.
      }
    }
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.error) audio.load();
    audio.volume = .42;
    void audio.play().catch((error: unknown) => {
      if (choice.current === 'on' && !(error instanceof DOMException && error.name === 'AbortError')) setFailed(true);
    });
  }

  useImperativeHandle(ref, () => ({
    activate() {
      if (choice.current === 'waiting') enable();
      else if (choice.current === 'on') cues.current?.enable();
    },
  }));

  function toggle() {
    if (choice.current !== 'on' || failed) {
      enable();
      return;
    }
    choice.current = 'muted';
    setEnabled(false);
    cues.current?.mute();
    audioRef.current?.pause();
  }

  const label = failed ? 'Retry world sound' : enabled ? 'Mute world sound' : 'Play world sound';

  return (
    <>
      <audio ref={audioRef} src={`/assets/audio/${world}.mp3`} preload="none" loop
        onError={() => { if (choice.current === 'on') setFailed(true); }} />
      <button className="reactor-icon" type="button" onClick={toggle} aria-label={label} title={label}>
        {enabled ? <Volume2 size={19} aria-hidden="true" /> : <VolumeX size={19} aria-hidden="true" />}
      </button>
      {failed && <span className="sr-only" role="status">Sound couldn’t start. Select the speaker to retry.</span>}
    </>
  );
}
