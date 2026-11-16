import { field, releaseWater, smooth } from './reactor-environment';

export const splashAt = 2.62;
export const liberationDuration = 4.38;
export const reactionDuration = 1.65;
export const returnDuration = 2.4;

export type FishPose = {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  roll: number;
  size: number;
  effort: number;
};

type Point = Pick<FishPose, 'x' | 'y' | 'z'>;
export type FishTransition = {
  kind: 'react' | 'return' | 'liberate';
  started: number;
  from: FishPose;
  velocity: Point;
};

const clamp = (value: number, limit: number) => Math.max(-limit, Math.min(limit, value));
const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;

function turn(from: number, to: number, amount: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * amount;
}

function heading(velocity: Point, pitchLimit: number) {
  return {
    yaw: Math.atan2(-velocity.z, velocity.x),
    pitch: clamp(Math.atan2(-velocity.y, Math.hypot(velocity.x, velocity.z)), pitchLimit),
  };
}

function swimPoint(time: number, progress: number, free: boolean, cursor: number): Point {
  const phase = .52 + time * (free ? .35 : .32) + .41 * Math.sin(time * .237) + .18 * Math.sin(time * .51);
  const roam = .86 + .14 * Math.sin(time * .149 + .7);
  const radius = free ? 133 : 28 + progress * 95;
  return {
    x: (free ? releaseWater.x + 18 : field.x + 27 - progress * 75) + Math.sin(phase) * radius * roam + cursor * 8,
    y: (free ? releaseWater.y + 66 : field.y + progress * 56) +
      Math.sin(phase * 1.6 + .28) * (free ? 13 : 14 + progress * 25) + Math.sin(time * .91 + .3) * 4,
    z: 40 + Math.cos(phase) * (free ? 39 : 32 + progress * 34) + Math.sin(time * .27) * 5,
  };
}

function swim(time: number, progress: number, free: boolean, cursor: number): FishPose {
  const point = swimPoint(time, progress, free, cursor);
  const velocity = swimVelocity(time, progress, free, cursor);
  return {
    ...point, ...heading(velocity, .45),
    roll: .12 * Math.sin(time * .32) + .025 * Math.sin(time * 1.1),
    size: free ? 173 : 249,
    effort: .24 + Math.min(.38, Math.hypot(velocity.x, velocity.y, velocity.z) / 150),
  };
}

function swimVelocity(time: number, progress: number, free: boolean, cursor: number) {
  const before = swimPoint(time - .05, progress, free, cursor);
  const after = swimPoint(time + .05, progress, free, cursor);
  return {x: (after.x - before.x) * 10, y: (after.y - before.y) * 10, z: (after.z - before.z) * 10};
}

function coast(point: Point, velocity: Point, time: number): Point {
  return {x: point.x + velocity.x * time, y: point.y + velocity.y * time, z: point.z + velocity.z * time};
}

function glide(from: Point, to: Point, amount: number): Point {
  return {x: mix(from.x, to.x, amount), y: mix(from.y, to.y, amount), z: mix(from.z, to.z, amount)};
}

function escape(transition: FishTransition, elapsed: number): FishPose {
  const {from, velocity} = transition;
  const entry = {x: releaseWater.x - 15, y: releaseWater.y - 18, z: 51};
  const entryVelocity = {x: 78, y: 153, z: -19};
  const waterDuration = .95;
  const u = smooth(0, 1, elapsed / splashAt);
  // Two cubic paths share a tangent at the waterline, so the dive keeps its momentum.
  const inWater = elapsed >= splashAt;
  const duration = inWater ? waterDuration : splashAt;
  const t = Math.min(1, Math.max(0, (elapsed - (inWater ? splashAt : 0)) / duration));
  const a = inWater ? entry : from;
  const b = inWater ? coast(entry, entryVelocity, waterDuration / 3) : coast(from, velocity, splashAt / 3);
  const c = inWater ? {x: releaseWater.x + 70, y: releaseWater.y + 62, z: 22}
    : coast(entry, entryVelocity, -splashAt / 3);
  const d = inWater ? {x: releaseWater.x + 124, y: releaseWater.y + 66, z: 29} : entry;
  const first = glide(glide(a, b, t), glide(b, c, t), t);
  const second = glide(glide(b, c, t), glide(c, d, t), t);
  const direction = {x: second.x - first.x, y: second.y - first.y, z: second.z - first.z};
  const look = heading(direction, .83);
  const release = smooth(.15, .76, elapsed) * (1 - smooth(.76, 1.34, elapsed));
  const point = glide(first, second, t);
  return {
    x: point.x - release * 29, y: point.y - release * 19, z: point.z + release * 11,
    yaw: turn(from.yaw, look.yaw, smooth(.15, 1.15, elapsed)),
    pitch: mix(from.pitch, look.pitch, smooth(.12, 1.09, elapsed)),
    roll: mix(from.roll, .15 * Math.sin(Math.PI * t), smooth(0, .70, elapsed)),
    size: mix(from.size, 173, smooth(.66, splashAt + waterDuration, elapsed)),
    effort: mix(from.effort, .38 + u * .16 + release * .16, smooth(0, .66, elapsed)),
  };
}

export function fishPose(
  time: number, progress: number, free: boolean, cursor: number, transition?: FishTransition,
): FishPose {
  const target = swim(time, progress, free, cursor);
  if (!transition) return target;
  const elapsed = time - transition.started;
  if (transition.kind === 'liberate') {
    const pose = escape(transition, elapsed);
    const join = smooth(splashAt + .61, liberationDuration, elapsed);
    return {
      ...glide(pose, target, join),
      yaw: turn(pose.yaw, target.yaw, join), pitch: mix(pose.pitch, target.pitch, join),
      roll: mix(pose.roll, target.roll, join), size: mix(pose.size, target.size, join),
      effort: mix(pose.effort, target.effort, join),
    };
  }
  const returning = transition.kind === 'return';
  const blend = smooth(0, returning ? returnDuration : reactionDuration, elapsed);
  const pulse = Math.sin(Math.PI * smooth(.08, returning ? 2.12 : 1.41, elapsed)) ** 2;
  const from = coast(transition.from, transition.velocity, .43 * (1 - Math.exp(-elapsed / .43)));
  const pose = glide(from, target, blend);
  return {
    x: pose.x - pulse * (returning ? 0 : 26), y: pose.y - pulse * (returning ? 48 : 9), z: pose.z + pulse * 13,
    yaw: turn(transition.from.yaw, target.yaw, blend), pitch: mix(transition.from.pitch, target.pitch, blend) + pulse * .08,
    roll: mix(transition.from.roll, target.roll, blend) + pulse * .095,
    size: mix(transition.from.size, target.size, blend),
    effort: mix(transition.from.effort, target.effort, blend) + pulse * .22,
  };
}

export function smoothFishHeading(previous: FishPose, next: FishPose, delta: number): FishPose {
  const easing = 1 - Math.exp(-delta * 4.8);
  return {
    ...next, yaw: turn(previous.yaw, next.yaw, easing),
    pitch: mix(previous.pitch, next.pitch, easing),
    roll: mix(previous.roll, next.roll, easing),
    effort: mix(previous.effort, next.effort, 1 - Math.exp(-delta * 3.3)),
  };
}
