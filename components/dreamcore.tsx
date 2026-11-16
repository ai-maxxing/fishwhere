'use client';

import { useEffect, useRef } from 'react';
import WaterWorld, { type WaterWorldMotion, type WaterWorldProps } from './water-world';
import type { createDreamcoreScene } from '@/lib/dreamcore-scene';
import { seaAsset, sequenceEnd } from '@/lib/dreamcore-layout';

const wideArtwork = '/assets/worlds/dreamcore/sky-islands.webp';
const tallArtwork = '/assets/worlds/dreamcore/sky-islands-portrait.webp';
const portraitQuery = '(max-aspect-ratio: 9/10)';

export default function Dreamcore(props: WaterWorldProps) {
  return <WaterWorld {...props} name="Dreamcore" theme="dreamcore" renderScene={motion => <DreamcoreSky {...motion} />} />;
}

function DreamcoreSky({progress, paused, onFreed}: WaterWorldMotion) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useRef({progress, paused, onFreed});
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    controls.current = {progress, paused, onFreed};
    wake.current();
  }, [progress, paused, onFreed]);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext('2d', {desynchronized: true});
    if (!ctx) {
      controls.current.onFreed(controls.current.progress === 1);
      wake.current = () => controls.current.onFreed(controls.current.progress === 1);
      return () => { wake.current = () => {}; };
    }
    const painter = ctx;
    const portrait = window.matchMedia(portraitQuery);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let scene: ReturnType<typeof createDreamcoreScene> | undefined;
    let disposed = false;
    let unavailable = false;
    let frame = 0;
    let previous = 0;
    let time = 0;
    let level = controls.current.progress;
    let lastTarget = level;
    let travel = level === 1 ? sequenceEnd : 0;
    let freed = false;
    let art = new Image();
    const sea = new Image();
    sea.decoding = 'async';
    sea.onload = sea.onerror = schedule;
    sea.src = seaAsset;

    function setArtwork() {
      art.onload = null;
      art = new Image();
      art.decoding = 'async';
      art.onload = schedule;
      art.src = portrait.matches ? tallArtwork : wideArtwork;
      schedule();
    }

    function draw(now: number) {
      frame = 0;
      if (document.hidden) return;
      const moving = !controls.current.paused && !reduced.matches;
      if (moving && previous && now - previous < 27) {
        schedule();
        return;
      }
      const elapsedSeconds = moving && previous ? (now - previous) / 1000 : 0;
      const delta = Math.min(elapsedSeconds, .12);
      // Let the escape finish under load while keeping a cap on visible jumps.
      const transitionStep = Math.min(elapsedSeconds, .32);
      previous = moving ? now : 0;
      time += delta;
      const target = controls.current.progress;
      if (moving) {
        level += (target - level) * (1 - Math.exp(-delta * 3.8));
        const limit = sea.complete ? sequenceEnd : 4.1;
        if (target === 1 && travel < limit) travel = Math.min(limit, travel + transitionStep);
        else if (target < 1) travel = Math.max(0, travel - transitionStep * 5.5);
      } else if (reduced.matches || target !== lastTarget) {
        level = target;
        travel = target === 1 ? sequenceEnd : 0;
      }
      lastTarget = target;

      painter.resetTransform();
      painter.clearRect(0, 0, canvas.width, canvas.height);
      scene?.draw(painter, canvas.width, canvas.height, portrait.matches, art.naturalWidth ? art : undefined,
        sea.naturalWidth ? sea : undefined, time, delta, level, travel);
      const nextFreed = target === 1 && (travel === sequenceEnd || unavailable);
      if (nextFreed !== freed) {
        freed = nextFreed;
        controls.current.onFreed(freed);
      }
      if (moving && scene) schedule();
    }

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function visibilityChanged() {
      previous = 0;
      cancelAnimationFrame(frame);
      frame = 0;
      schedule();
    }

    const observer = new ResizeObserver(([{contentRect: {width, height}}]) => {
      const ratio = Math.min(1, Math.sqrt(1_050_000 / Math.max(1, width * height)));
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      schedule();
    });
    observer.observe(canvas);
    document.addEventListener('visibilitychange', visibilityChanged);
    portrait.addEventListener('change', setArtwork);
    reduced.addEventListener('change', visibilityChanged);
    wake.current = schedule;
    setArtwork();
    void import('@/lib/dreamcore-scene').then(({createDreamcoreScene}) => {
      if (disposed) return;
      scene = createDreamcoreScene();
      schedule();
    }).catch(cause => {
      if (disposed) return;
      unavailable = true;
      console.error('Dreamcore could not start', cause);
      schedule();
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      art.onload = null;
      sea.onload = sea.onerror = null;
      document.removeEventListener('visibilitychange', visibilityChanged);
      portrait.removeEventListener('change', setArtwork);
      reduced.removeEventListener('change', visibilityChanged);
      scene?.dispose();
      wake.current = () => {};
    };
  }, []);

  return (
    <div className="dreamcore-stage" aria-hidden="true">
      <picture>
        <source media={portraitQuery} srcSet={tallArtwork} />
        <img className="dreamcore-backdrop" src={wideArtwork} alt="" width="1672" height="941" fetchPriority="high" />
      </picture>
      <canvas ref={canvasRef} className="dreamcore-water" />
    </div>
  );
}
