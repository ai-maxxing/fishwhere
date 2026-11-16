'use client';

import { useEffect, useRef } from 'react';
import { abyssSurface, cavernHeight, cavernWidth, escapeTime, portalCrossedAt, surfaceVisibleAt } from '@/lib/abyss-scene';
import type { createAbyssLife } from '@/lib/abyss-life';
import { smooth } from '@/lib/reactor-environment';
import { drawSurfaceRefraction } from '@/lib/water-surface';

export const abyssBackdrop = '/assets/worlds/abyss/cavern.webp';

type Props = {
  progress: number;
  paused: boolean;
  onFreed: (freed: boolean) => void;
};

export default function AbyssWater({ progress, paused, onFreed }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useRef({progress, paused, onFreed});
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    controls.current = {progress, paused, onFreed};
    wake.current();
  }, [progress, paused, onFreed]);

  useEffect(() => {
    const surface = canvasRef.current;
    const painter = surface?.getContext('2d', {desynchronized: true});
    if (!surface || !painter) {
      const update = () => controls.current.onFreed(controls.current.progress === 1);
      wake.current = update;
      update();
      return () => { wake.current = () => {}; };
    }
    const canvas = surface;
    const ctx = painter;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let life: ReturnType<typeof createAbyssLife> | undefined;
    let failed = false;
    let disposed = false;
    let time = 0;
    let frame = 0;
    let previous = 0;
    let target = controls.current.progress;
    let level = target;
    let freed = false;
    let elapsed = target === 1 ? escapeTime + 2 : -1;
    let returning = 0;
    let lastTask = -10;
    const cavern = new Image();
    cavern.decoding = 'async';
    let cavernReady = false;
    const ocean = new Image();
    ocean.decoding = 'async';
    let oceanStatus: 'loading' | 'ready' | 'failed' = 'loading';

    function signal(next: boolean) {
      if (freed === next) return;
      freed = next;
      controls.current.onFreed(next);
    }

    function draw(now: number) {
      frame = 0;
      if (document.hidden) return;
      const moving = !preference.matches && !controls.current.paused;
      if (moving && previous && now - previous < 26) {
        schedule();
        return;
      }
      const elapsedSeconds = moving && previous ? (now - previous) / 1000 : 0;
      const delta = Math.min(elapsedSeconds, .12);
      // Let the escape finish under load while keeping a cap on visible jumps.
      const transitionStep = Math.min(elapsedSeconds, .32);
      previous = moving ? now : 0;
      time += delta;
      const next = controls.current.progress;
      if (target !== next) {
        lastTask = next > target ? time : -10;
        if (next === 1) {
          elapsed = moving ? 0 : escapeTime + 2;
          returning = 0;
        } else if (target === 1) {
          returning = moving ? smooth(portalCrossedAt, surfaceVisibleAt, elapsed) : 0;
          elapsed = -1;
          signal(false);
        }
        target = next;
      }

      if (preference.matches) {
        level = target;
        elapsed = target === 1 ? escapeTime + 2 : -1;
        returning = 0;
      } else if (moving) {
        level += (target - level) * (1 - Math.exp(-delta * 2.15));
        returning = Math.max(0, returning - transitionStep * 1.7);
        if (elapsed >= 0 && elapsed < escapeTime + 2) {
          const limit = oceanStatus === 'loading' ? portalCrossedAt : escapeTime + 2;
          elapsed = Math.min(elapsed + transitionStep, limit);
        }
      } else if (target < 1 && !returning) {
        level = target;
      }

      const {width, height} = canvas;
      const scale = Math.max(width / cavernWidth, height / cavernHeight);
      ctx.resetTransform();
      ctx.clearRect(0, 0, width, height);
      ctx.setTransform(scale, 0, 0, scale, (width - cavernWidth * scale) * .55, (height - cavernHeight * scale) * .42);
      const reaction = moving ? Math.sin(Math.PI * smooth(0, 1.2, time - lastTask)) ** 2 : 0;
      const arriving = oceanStatus === 'loading' ? 0 : smooth(portalCrossedAt, surfaceVisibleAt, elapsed);
      if (arriving < 1) life?.drawCavern(ctx, time, delta, level, elapsed, reaction, cavernReady ? cavern : undefined);
      const oceanMix = Math.max(arriving, returning);
      if (oceanMix > 0) {
        ctx.save();
        ctx.globalAlpha = oceanMix;
        if (oceanStatus === 'ready') {
          const horizon = 429;
          ctx.drawImage(ocean, 0, 0, cavernWidth, horizon, 0, 0, cavernWidth, horizon);
          drawSurfaceRefraction(ctx, ocean, 0, horizon, cavernWidth, cavernHeight, time * .78, 26);
        } else drawSeaFallback(ctx);
        ctx.restore();
        if (arriving === 1) life?.drawSurface(ctx, time, delta, elapsed);
      }
      if (target === 1 && (failed || (life && elapsed >= escapeTime && arriving === 1))) signal(true);
      if (moving && life) schedule();
    }

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function wakeOnVisibility() {
      previous = 0;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      schedule();
    }

    const observer = new ResizeObserver(([{contentRect}]) => {
      const {width, height} = contentRect;
      const ratio = Math.min(1, Math.sqrt(950_000 / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      schedule();
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', wakeOnVisibility);
    preference.addEventListener('change', schedule);
    wake.current = schedule;
    cavern.onload = () => {
      cavernReady = true;
      schedule();
    };
    cavern.src = abyssBackdrop;
    ocean.onload = () => {
      oceanStatus = 'ready';
      schedule();
    };
    ocean.onerror = () => {
      oceanStatus = 'failed';
      schedule();
    };
    ocean.src = abyssSurface;
    void import('@/lib/abyss-life').then(({createAbyssLife: create}) => {
      if (disposed) return;
      life = create();
      schedule();
    }).catch(cause => {
      if (disposed) return;
      failed = true;
      console.error('Abyss could not start', cause);
      schedule();
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      cavern.onload = null;
      ocean.onload = ocean.onerror = null;
      document.removeEventListener('visibilitychange', wakeOnVisibility);
      preference.removeEventListener('change', schedule);
      life?.dispose();
      wake.current = () => {};
    };
  }, []);

  return <canvas ref={canvasRef} className="abyss-water" aria-hidden="true" />;
}

function drawSeaFallback(ctx: CanvasRenderingContext2D) {
  const horizon = 429;
  const sky = ctx.createLinearGradient(0, 0, 0, horizon);
  sky.addColorStop(0, '#10304e');
  sky.addColorStop(1, '#80b3b6');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, cavernWidth, horizon);
  const sea = ctx.createLinearGradient(0, horizon, 0, cavernHeight);
  sea.addColorStop(0, '#2d6879');
  sea.addColorStop(1, '#062635');
  ctx.fillStyle = sea;
  ctx.fillRect(0, horizon, cavernWidth, cavernHeight - horizon);
}
