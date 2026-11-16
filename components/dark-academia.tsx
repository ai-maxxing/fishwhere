'use client';

import { useEffect, useRef } from 'react';
import type { createArchiveScene } from '@/lib/archive-scene';
import WaterWorld, { type WaterWorldMotion, type WaterWorldProps } from './water-world';

const escapeDuration = 7.4;
const archive = '/assets/worlds/dark-academia';

export default function DarkAcademia(props: WaterWorldProps) {
  return <WaterWorld {...props} name="Dark Academia" theme="dark-academia"
    completionMessage="Congrats you have freed the fishes." renderScene={motion => <Archive {...motion} />} />;
}

function Archive({progress, paused, onFreed}: WaterWorldMotion) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const roomRef = useRef<HTMLImageElement>(null);
  const controls = useRef({progress, paused, onFreed});
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    controls.current = {progress, paused, onFreed};
    wake.current();
  }, [progress, paused, onFreed]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const room = roomRef.current!;
    const ctx = canvas.getContext('2d', {desynchronized: true});
    if (!ctx) {
      const announce = () => controls.current.onFreed(controls.current.progress === 1);
      wake.current = announce;
      announce();
      return () => { wake.current = () => {}; };
    }

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene: ReturnType<typeof createArchiveScene> | undefined;
    let disposed = false;
    let unavailable = false;
    let raf = 0;
    let last = 0;
    let time = 0;
    let target = controls.current.progress;
    let level = target;
    let trip = target === 1 ? 1 : 0;
    let freed = false;

    function draw(now: number) {
      raf = 0;
      if (document.hidden) return;
      const motion = !reduced.matches && !controls.current.paused;
      if (motion && last && now - last < 27) {
        schedule();
        return;
      }
      const elapsedSeconds = motion && last ? (now - last) / 1000 : 0;
      const delta = Math.min(elapsedSeconds, .11);
      // Let the escape finish under load while keeping a cap on visible jumps.
      const transitionStep = Math.min(elapsedSeconds, .32);
      last = motion ? now : 0;
      time += delta;
      const next = controls.current.progress;
      const loaded = !!scene && room.naturalWidth > 0;
      if (motion && loaded) {
        level += (next - level) * (1 - Math.exp(-delta * 3.6));
        if (next === 1) {
          trip = Math.min(1, trip + transitionStep / escapeDuration);
        } else {
          trip = Math.max(0, trip - transitionStep * .53);
        }
      } else if (reduced.matches || next !== target) {
        level = next;
        trip = next === 1 && !motion ? 1 : 0;
      }
      target = next;
      if (room.naturalWidth) scene?.draw(ctx!, room, canvas.width, canvas.height, time, delta, level, trip);
      const nextFreed = target === 1 && (unavailable || loaded && trip === 1);
      if (freed !== nextFreed) {
        freed = nextFreed;
        controls.current.onFreed(freed);
      }
      if (motion && loaded) schedule();
    }

    function schedule() {
      if (!raf && !document.hidden) raf = requestAnimationFrame(draw);
    }

    function resetClock() {
      last = 0;
      cancelAnimationFrame(raf);
      raf = 0;
      schedule();
    }

    function fallback() {
      unavailable = true;
      schedule();
    }

    const observer = new ResizeObserver(([{contentRect: {width, height}}]) => {
      const ratio = Math.min(1, Math.sqrt(1_050_000 / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      schedule();
    });
    observer.observe(canvas);
    room.addEventListener('load', resetClock);
    room.addEventListener('error', fallback);
    reduced.addEventListener('change', resetClock);
    document.addEventListener('visibilitychange', resetClock);
    wake.current = schedule;
    void import('@/lib/archive-scene').then(({createArchiveScene}) => {
      if (disposed) return;
      scene = createArchiveScene();
      if (room.complete && !room.naturalWidth) unavailable = true;
      schedule();
    }).catch(cause => {
      if (disposed) return;
      console.error('Dark Academia could not start', cause);
      fallback();
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      observer.disconnect();
      room.removeEventListener('load', resetClock);
      room.removeEventListener('error', fallback);
      reduced.removeEventListener('change', resetClock);
      document.removeEventListener('visibilitychange', resetClock);
      scene?.dispose();
      wake.current = () => {};
    };
  }, []);

  return (
    <div className="archive-stage" aria-hidden="true">
      <picture>
        <source media="(max-aspect-ratio: 19/20)" srcSet={`${archive}/library-portrait.webp`} />
        <img ref={roomRef} src={`${archive}/library.webp`} alt="" fetchPriority="high" width="1672" height="941" />
      </picture>
      <canvas ref={canvasRef} />
    </div>
  );
}
