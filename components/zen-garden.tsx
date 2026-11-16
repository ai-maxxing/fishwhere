'use client';

import { useEffect, useRef } from 'react';
import type { createZenScene } from '@/lib/zen-scene';
import WaterWorld, { type WaterWorldMotion, type WaterWorldProps } from './water-world';

export default function ZenGarden(props: WaterWorldProps) {
  return <WaterWorld {...props} name="Zen Garden" theme="zen-garden" renderScene={motion => <Garden {...motion} />} />;
}

function Garden({progress, paused, onFreed}: WaterWorldMotion) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const controls = useRef({progress, paused, onFreed});
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    controls.current = {progress, paused, onFreed};
    wake.current();
  }, [progress, paused, onFreed]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const image = imageRef.current!;
    const painter = canvas.getContext('2d', {desynchronized: true});
    if (!painter) {
      const update = () => controls.current.onFreed(controls.current.progress === 1);
      wake.current = update;
      update();
      return () => { wake.current = () => {}; };
    }
    const ctx = painter;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene: ReturnType<typeof createZenScene> | undefined;
    let disposed = false;
    let failed = false;
    let frame = 0;
    let previous = 0;
    let time = 0;
    let target = controls.current.progress;
    let level = target;
    let trip = target === 1 ? 1 : 0;
    let freed = false;

    function draw(now: number) {
      frame = 0;
      if (document.hidden) return;
      const motion = !controls.current.paused && !preference.matches;
      if (motion && previous && now - previous < 28) {
        schedule();
        return;
      }
      const elapsedSeconds = motion && previous ? (now - previous) / 1000 : 0;
      const delta = Math.min(elapsedSeconds, .1);
      // Let the escape finish under load while keeping a cap on visible jumps.
      const transitionStep = Math.min(elapsedSeconds, .32);
      previous = motion ? now : 0;
      time += delta;
      const next = controls.current.progress;
      if (motion) {
        level += (next - level) * (1 - Math.exp(-delta * 3.3));
        trip = next === 1 ? Math.min(1, trip + transitionStep / 7.2) : Math.max(0, trip - transitionStep / 1.8);
      } else if (preference.matches || next !== target) {
        level = next;
        trip = next === 1 ? 1 : 0;
      }
      target = next;

      const loaded = image.naturalWidth > 0;
      if (loaded) scene?.draw(ctx, image, canvas.width, canvas.height, time, delta, level, trip);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
      const nextFreed = target === 1 && ((trip === 1 && !!scene && loaded) || failed);
      if (nextFreed !== freed) {
        freed = nextFreed;
        controls.current.onFreed(freed);
      }
      if (motion && scene && loaded) schedule();
    }

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function resetClock() {
      previous = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      schedule();
    }

    function imageFailed() {
      failed = true;
      schedule();
    }

    const observer = new ResizeObserver(([{contentRect: {width, height}}]) => {
      const scale = Math.min(1, Math.sqrt(1_050_000 / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      schedule();
    });
    observer.observe(canvas);
    image.addEventListener('load', resetClock);
    image.addEventListener('error', imageFailed);
    document.addEventListener('visibilitychange', resetClock);
    preference.addEventListener('change', resetClock);
    wake.current = schedule;
    void import('@/lib/zen-scene').then(({createZenScene}) => {
      if (disposed) return;
      scene = createZenScene();
      if (image.complete && !image.naturalWidth) failed = true;
      schedule();
    }).catch(cause => {
      if (disposed) return;
      failed = true;
      console.error('Zen Garden could not start', cause);
      schedule();
    });

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      image.removeEventListener('load', resetClock);
      image.removeEventListener('error', imageFailed);
      document.removeEventListener('visibilitychange', resetClock);
      preference.removeEventListener('change', resetClock);
      scene?.dispose();
      wake.current = () => {};
    };
  }, []);

  return (
    <div className="zen-stage" aria-hidden="true">
      <picture>
        <source media="(max-aspect-ratio: 19/20)" srcSet="/assets/worlds/zen-garden/pond-portrait.webp" />
        <img ref={imageRef} src="/assets/worlds/zen-garden/pond.webp" alt="" fetchPriority="high" width="1672" height="941" />
      </picture>
      <canvas ref={canvasRef} />
    </div>
  );
}
