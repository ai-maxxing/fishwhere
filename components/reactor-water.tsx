'use client';

import { useEffect, useRef, type RefObject } from 'react';
import { alleyHeight, alleyWidth, drawAlleyDepth, drawAlleyWeather, drawPoolSurface, drawReactorCore, drawReleaseSplash, drawSpillway, drawWaterReflections, field, reactor, releaseWater, smooth } from '@/lib/reactor-environment';
import { drawReleasePulse } from '@/lib/reactor-field';
import { drawReactorIllumination } from '@/lib/reactor-illumination';
import { fishPose, liberationDuration, reactionDuration, returnDuration, smoothFishHeading, splashAt, type FishTransition } from '@/lib/reactor-fish';

import type { createReactorSpatial } from '@/lib/reactor-spatial';
import type { ReactorSound } from '@/lib/reactor-sound';

const reactorAssets = '/assets/worlds/reactor-alley';
export const reactorBackdrop = `${reactorAssets}/neon-chamber.webp`;

type Props = {
  progress: number;
  paused: boolean;
  inspection: number;
  onLiberated: (freed: boolean) => void;
  sound: RefObject<ReactorSound | null>;
};

export default function ReactorWater({ progress, paused, inspection, onLiberated, sound }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controls = useRef({ progress, paused, inspection, onLiberated });
  const wake = useRef<() => void>(() => {});

  useEffect(() => {
    controls.current = { progress, paused, inspection, onLiberated };
    wake.current();
  }, [progress, paused, inspection, onLiberated]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d', { alpha: false, desynchronized: true });
    function showStaticBackdrop() {
      const update = () => controls.current.onLiberated(controls.current.progress === 1);
      wake.current = update;
      update();
      return () => { wake.current = () => {}; };
    }
    if (!canvas || !ctx) return showStaticBackdrop();
    const surface = canvas;
    const painter = ctx;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let spatial: ReturnType<typeof createReactorSpatial> | undefined;
    let disposed = false;
    const backdrop = new Image();
    const scenery = document.createElement('canvas');
    scenery.width = 1254;
    scenery.height = 706;
    const sceneryContext = scenery.getContext('2d', {alpha: false});
    if (!sceneryContext) return showStaticBackdrop();
    const landscape = sceneryContext;
    let sceneryTime = -10;
    let sceneryDirty = true;
    let frame = 0;
    let previous = 0;
    let rendered = 0;
    let cssWidth = 1;
    let cssHeight = 1;
    let resolution = 1;
    let averageCost = 0;
    let nextQualityCheck = 0;
    let resolutionDirty = false;
    let time = 0;
    let target = controls.current.progress;
    let shown = target;
    let pose = fishPose(0, target, target === 1, 0);
    let velocity = {x: 0, y: 0, z: 0};
    let transition: FishTransition | undefined;
    let inspected = controls.current.inspection;
    let pulseStart = -10;
    let freed = target === 1;
    let splashPlayed = false;
    let breakStart = -10;
    let scale = 1;
    let offsetX = 0;
    let offsetY = 0;
    let cameraX = 0;
    let cameraY = 0;
    let cursorX = 0;
    let cursorY = 0;
    let hover = false;
    let hasBackdrop = false;

    function canAnimate() {
      return !document.hidden && !controls.current.paused && !preference.matches;
    }

    function signal(value: boolean) {
      if (freed !== value) {
        freed = value;
        controls.current.onLiberated(value);
      }
    }

    function draw(now: number) {
      const renderStart = performance.now();
      frame = 0;
      const motion = canAnimate();
      if (document.hidden) return;
      if (motion && rendered && now - rendered < (spatial?.usesSoftware() ? 27 : 14)) {
        frame = requestAnimationFrame(draw);
        return;
      }
      // Keep scene time continuous across frame rates and stop it while hidden.
      const delta = motion && previous ? (now - previous) / 1000 : 0;
      previous = motion ? now : 0;
      rendered = now;
      time += delta;

      const next = controls.current.progress;
      const changed = next !== target;
      if (changed) {
        if (next > target) {
          sound.current?.thunder(.62 - next * .3);
          if (next === 1 && !motion) sound.current?.splash();
        }
        breakStart = motion && next > target ? time : -10;
        splashPlayed = false;
        transition = motion ? { kind: next === 1 ? 'liberate' : target === 1 ? 'return' : 'react', started: time, from: pose, velocity } : undefined;
        if (next < 1) signal(false);
        target = next;
        pulseStart = motion && next < 1 ? time : -10;
      }
      if (controls.current.inspection !== inspected) {
        inspected = controls.current.inspection;
        pulseReactor();
      }
      const elapsed = transition ? time - transition.started : 0;
      if (motion && transition?.kind === 'liberate' && elapsed >= splashAt && !splashPlayed) {
        splashPlayed = true;
        sound.current?.splash();
        sound.current?.thunder(.42);
      }
      const duration = transition?.kind === 'liberate' ? liberationDuration
        : transition?.kind === 'return' ? returnDuration : reactionDuration;
      const reduceTransition = !!transition && preference.matches;
      if (transition && (reduceTransition || elapsed >= duration)) transition = undefined;
      if (target === 1 && !transition) signal(true);
      if (motion) shown += (target - shown) * (1 - Math.exp(-delta * 2.8));
      else if (!transition) shown = target;
      if (Math.abs(target - shown) < .001) shown = target;

      const liberating = transition?.kind === 'liberate';
      const release = target === 1 ? (liberating ? smooth(.50, 3.94, elapsed) : 1)
        : transition?.kind === 'return' ? 1 - smooth(0, 1.82, elapsed) : 0;
      const burst = liberating ? smooth(2.52, 2.72, elapsed) * (1 - smooth(2.79, 3.52, elapsed)) : 0;
      const pulse = 1 - smooth(0, 1.7, time - pulseStart);
      const breakAge = time - breakStart;
      const surge = liberating
        ? smooth(0, .24, elapsed) * (1 - smooth(.61, 1.37, elapsed))
        : smooth(0, .16, breakAge) * (1 - smooth(.41, 1.19, breakAge));
      const nextPose = fishPose(time, shown, target === 1, cameraX, transition);
      if (delta > 0) {
        const blend = 1 - Math.exp(-delta * 6);
        const rate = blend / delta;
        velocity = {
          x: velocity.x * (1 - blend) + (nextPose.x - pose.x) * rate,
          y: velocity.y * (1 - blend) + (nextPose.y - pose.y) * rate,
          z: velocity.z * (1 - blend) + (nextPose.z - pose.z) * rate,
        };
        pose = smoothFishHeading(pose, nextPose, delta);
      } else if (changed || reduceTransition) {
        pose = nextPose;
        velocity = {x: 0, y: 0, z: 0};
      }

      if (resolutionDirty) {
        resolutionDirty = false;
        resizeSurface();
      }
      const width = surface.width;
      const height = surface.height;
      const drift = motion ? 1 - Math.exp(-delta * 3) : 0;
      cameraX += ((motion ? cursorX : 0) - cameraX) * drift;
      cameraY += ((motion ? cursorY : 0) - cameraY) * drift;
      scale = Math.max(width / alleyWidth, height / alleyHeight) * 1.018;
      const visibleWidth = width / scale;
      // On portrait screens the orbit contracts towards the core, keeping the
      // connection in view while preserving the full-bleed chamber.
      const framing = 1 - release;
      const orbitX = field.x + 27 - shown * 75;
      const mobileOrbit = Math.max(orbitX, reactor.x - visibleWidth * .58);
      const compressedX = mobileOrbit + (pose.x - orbitX) * Math.min(1, visibleWidth / 690);
      const displayPose = {
        ...pose, x: pose.x + (compressedX - pose.x) * framing,
        size: pose.size * Math.min(1, visibleWidth / 520),
      };
      const narrow = 1 - smooth(1.03, 1.43, width / height);
      const follow = displayPose.x + (reactor.x - displayPose.x) * .36 * framing;
      const focusX = alleyWidth * .49 + (follow - alleyWidth * .49) * narrow;
      const verticalCrop = Math.max(0, alleyHeight - height / scale);
      const focusY = alleyHeight * .51 + verticalCrop * .38 * smooth(555, releaseWater.y, pose.y);
      offsetX = Math.min(0, Math.max(width - alleyWidth * scale, width / 2 - focusX * scale - cameraX * 18 * scale));
      offsetY = Math.min(0, Math.max(height - alleyHeight * scale, height / 2 - focusY * scale - cameraY * 11 * scale));

      painter.setTransform(1, 0, 0, 1, 0, 0);
      painter.fillStyle = '#07101c';
      painter.fillRect(0, 0, width, height);
      painter.setTransform(scale, 0, 0, scale, offsetX, offsetY);
      // Ambient lighting changes slowly. Cache the wide, blended layers so
      // the koi and electric arcs can render independently on each frame.
      const sceneryInterval = spatial?.usesSoftware() ? .065 / resolution : .042;
      if (sceneryDirty || !motion || time - sceneryTime >= sceneryInterval) {
        landscape.setTransform(scenery.width / alleyWidth, 0, 0, scenery.height / alleyHeight, 0, 0);
        if (hasBackdrop) {
          landscape.drawImage(backdrop, 0, 0, alleyWidth, alleyHeight);
          drawWaterReflections(landscape, backdrop, time, surge);
        } else {
          landscape.fillStyle = '#07101c';
          landscape.fillRect(0, 0, alleyWidth, alleyHeight);
        }
        landscape.fillStyle = `rgba(5,12,28,${.10 - shown * .065})`;
        landscape.fillRect(0, 0, alleyWidth, alleyHeight);
        drawAlleyDepth(landscape, time, shown, pulse, surge);
        drawReactorIllumination(landscape, time, .43 + pulse * .30 + Number(hover) * .12, release, surge);
        drawReactorCore(landscape, time, shown, pulse, Number(hover), release, surge);
        sceneryDirty = false;
        sceneryTime = time;
      }
      painter.drawImage(scenery, 0, 0, alleyWidth, alleyHeight);
      if (hasBackdrop) drawSpillway(painter, backdrop, time, shown);
      drawReleasePulse(painter, burst);
      spatial?.draw(painter, width, height, scale, offsetX, offsetY, displayPose, time, Math.min(.10, delta),
        Math.max(pulse, burst * .7), target === 1 && !liberating ? 1 : shown, breakAge, liberating ? elapsed : -1);
      if (hasBackdrop) drawPoolSurface(painter, backdrop, displayPose.x, displayPose.y, displayPose.size, time);
      if (liberating) drawReleaseSplash(painter, elapsed - splashAt);
      const clearing = liberating ? smooth(.21, 1.18, elapsed) * (1 - smooth(3.1, liberationDuration, elapsed)) : 0;
      drawAlleyWeather(painter, time, shown, cameraX * 14, cameraY * 9, clearing);

      const cost = performance.now() - renderStart;
      if (motion && spatial && delta > 0) {
        averageCost += (cost - averageCost) * .12;
        if (now > nextQualityCheck && time > 1.2) {
          const nextResolution = averageCost > 22 ? Math.max(.72, resolution - .14)
            : averageCost < 10 ? Math.min(1, resolution + .14) : resolution;
          if (nextResolution !== resolution) {
            resolution = nextResolution;
            resolutionDirty = true;
          }
          nextQualityCheck = now + 2800;
        }
      }
      if (motion) frame = requestAnimationFrame(draw);
    }

    function schedule() {
      if (!frame && !document.hidden) frame = requestAnimationFrame(draw);
    }

    function suspend() {
      previous = 0;
      rendered = 0;
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
      schedule();
    }

    function point(event: PointerEvent | MouseEvent) {
      const bounds = surface.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width;
      const y = (event.clientY - bounds.top) / bounds.height;
      return { x, y, near: Math.hypot((x * surface.width - offsetX) / scale - reactor.x,
        (y * surface.height - offsetY) / scale - reactor.y) < Math.min(reactor.rx, reactor.ry) };
    }

    function move(event: PointerEvent) {
      if (event.pointerType === 'touch' || !canAnimate()) return;
      const position = point(event);
      cursorX = position.x * 2 - 1;
      cursorY = position.y * 2 - 1;
      hover = position.near;
      surface.style.cursor = hover ? 'pointer' : '';
    }

    function leave() {
      cursorX = 0;
      cursorY = 0;
      hover = false;
      surface.style.cursor = '';
    }

    function pulseReactor() {
      sound.current?.thunder();
      pulseStart = time;
      if (target < 1 && canAnimate()) transition = { kind: 'react', started: time, from: pose, velocity };
    }

    function inspect(event: MouseEvent) {
      if (!point(event).near) return;
      pulseReactor();
      schedule();
    }

    function resizeSurface() {
      const ratio = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(1_450_000 / (cssWidth * cssHeight))) * resolution;
      const nextWidth = Math.max(1, Math.round(cssWidth * ratio));
      const nextHeight = Math.max(1, Math.round(cssHeight * ratio));
      if (surface.width !== nextWidth) surface.width = nextWidth;
      if (surface.height !== nextHeight) surface.height = nextHeight;
    }

    const size = new ResizeObserver(([entry]) => {
      cssWidth = Math.max(1, entry.contentRect.width);
      cssHeight = Math.max(1, entry.contentRect.height);
      resizeSurface();
      schedule();
    });
    size.observe(surface);
    preference.addEventListener('change', schedule);
    document.addEventListener('visibilitychange', suspend);
    surface.addEventListener('pointermove', move);
    surface.addEventListener('pointerleave', leave);
    surface.addEventListener('click', inspect);
    void import('@/lib/reactor-spatial').then(({ createReactorSpatial }) => {
      if (disposed) return;
      spatial = createReactorSpatial();
      schedule();
    }).catch(() => {
      if (!disposed) surface.dataset.spatial = 'unavailable';
    });
    backdrop.onload = () => {
      hasBackdrop = true;
      sceneryDirty = true;
      surface.style.visibility = 'visible';
      schedule();
    };
    backdrop.src = reactorBackdrop;
    wake.current = schedule;

    return () => {
      cancelAnimationFrame(frame);
      size.disconnect();
      preference.removeEventListener('change', schedule);
      document.removeEventListener('visibilitychange', suspend);
      surface.removeEventListener('pointermove', move);
      surface.removeEventListener('pointerleave', leave);
      surface.removeEventListener('click', inspect);
      disposed = true;
      spatial?.dispose();
      backdrop.onload = null;
      wake.current = () => {};
    };
  }, [sound]);

  return <canvas className="reactor-water" ref={canvasRef} aria-hidden="true" />;
}
