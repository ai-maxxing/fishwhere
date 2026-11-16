import {
  AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide,
  DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, Vector3,
} from 'three';
import { halo, reactor, smooth, wrap } from './reactor-environment';

export const reactorCore = new Vector3(reactor.x, -reactor.y, 58);
const steps = 64;
const sides = 6;
const core = reactorCore;
const up = new Vector3(0, 0, 1);

type Tint = 'blue' | 'violet';
type Bolt = ReturnType<typeof makeBolt>;

function random(seed: number) {
  let n = Math.imul(seed ^ 0x256983, 0x5bd1e995);
  n = Math.imul(n ^ (n >>> 14), 0x27d4eb2d);
  return ((n ^ (n >>> 15)) >>> 0) / 2147483648 - 1;
}

function noise(t: number, seed: number) {
  const cell = Math.floor(t);
  return random(seed + cell) + (random(seed + cell + 1) - random(seed + cell)) * smooth(0, 1, t - cell);
}

function makeTube(tint: Tint, glow: boolean) {
  const indices = [];
  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * sides + j, b = i * sides + (j + 1) % sides;
      indices.push(a, b, a + sides, b, b + sides, a + sides);
    }
  }
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array((steps + 1) * sides * 3), 3);
  position.setUsage(DynamicDrawUsage);
  geometry.setAttribute('position', position);
  geometry.setIndex(indices);
  const color = glow ? (tint === 'blue' ? 0x528aff : 0x9860ff) : (tint === 'blue' ? 0xd3edff : 0xead1ff);
  const material = new MeshBasicMaterial({
    color: new Color(color), blending: AdditiveBlending, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = glow ? 1 : 2;
  return {mesh, position};
}

function makeBolt(tint: Tint, gpu: boolean) {
  return {
    tint, points: Array.from({length: steps + 1}, () => new Vector3()), widths: new Float32Array(steps + 1),
    tubes: gpu ? [makeTube(tint, true), makeTube(tint, false)] : [],
    intensity: 0,
  };
}

export function createPlasma(group: Group, gpu: boolean) {
  const tethers = Array.from({length: 6}, (_, index) => makeBolt(index % 3 ? 'violet' : 'blue', gpu));
  const ring = Array.from({length: 8}, (_, index) => makeBolt(index % 4 ? 'violet' : 'blue', gpu));
  const bolts = [...tethers, ...ring];
  for (const bolt of bolts) for (const tube of bolt.tubes) group.add(tube.mesh);

  const direction = new Vector3();
  const cross = new Vector3();
  const depth = new Vector3();
  const end = new Vector3();
  const start = new Vector3();
  const tip = new Vector3();
  let brightness = 0;
  let contact = 0;

  function form(bolt: Bolt, from: Vector3, to: Vector3, seed: number, time: number, width: number, power: number) {
    if (power < .015) return;
    bolt.intensity = power;
    direction.subVectors(to, from).normalize();
    cross.crossVectors(direction, up).normalize();
    depth.crossVectors(direction, cross).normalize();
    const span = from.distanceTo(to);
    const flicker = time * (3.1 + (seed % 9) * .28);
    bolt.points[0].copy(from);
    bolt.points[steps].copy(to);
    // Midpoint displacement gives each bolt several scales of motion. The
    // deepest splits add tiny kinks without imposing a regular zigzag.
    for (let step = steps; step > 1; step /= 2) {
      const jitter = Math.min(83, span * .32) * (step / steps) ** .87;
      for (let left = 0; left < steps; left += step) {
        const mid = left + step / 2;
        const salt = seed * 9109 + mid * 127;
        bolt.points[mid].lerpVectors(bolt.points[left], bolt.points[left + step], .5)
          .addScaledVector(cross, jitter * (.67 * random(salt) + .48 * noise(flicker, salt + 311)))
          .addScaledVector(depth, jitter * (.46 * random(salt + 521) + .41 * noise(flicker * .76, salt + 419)));
      }
    }
    const packet = wrap(time * 2.15 + seed * .13);
    for (let index = 0; index <= steps; index++) {
      const u = index / steps;
      const charge = 1 + .49 * Math.exp(-((u - packet) ** 2) * 96);
      bolt.widths[index] = width * charge * (.19 + .81 * (1 - u ** 1.36)) *
        (.82 + .19 * noise(flicker * .74 + u * 17, seed * 57));
    }
  }

  function updateTube(bolt: Bolt, drawMesh: boolean) {
    for (const [layer, tube] of bolt.tubes.entries()) {
      const {mesh, position} = tube;
      mesh.visible = bolt.intensity > 0;
      if (!mesh.visible || !drawMesh) continue;
      mesh.material.opacity = Math.min(1, bolt.intensity * (layer === 0 ? .14 : .88));
      for (let index = 0; index <= steps; index++) {
        const point = bolt.points[index];
        direction.subVectors(bolt.points[Math.min(index + 1, steps)], bolt.points[Math.max(0, index - 1)]).normalize();
        cross.crossVectors(direction, up).normalize();
        depth.crossVectors(direction, cross).normalize();
        const radius = bolt.widths[index] * (layer === 0 ? 3.8 : .57);
        for (let j = 0; j < sides; j++) {
          const a = j * Math.PI * 2 / sides;
          const c = Math.cos(a) * radius, s = Math.sin(a) * radius;
          position.setXYZ(index * sides + j, point.x + cross.x * c + depth.x * s,
            point.y + cross.y * c + depth.y * s, point.z + cross.z * c + depth.z * s);
        }
      }
      position.needsUpdate = true;
    }
  }

  function update(time: number, fish: Vector3, progress: number, age: number, releaseAge: number, drawMesh: boolean) {
    for (const bolt of bolts) bolt.intensity = 0;
    brightness = 0;
    contact = 0;
    const charge = .81 + .12 * Math.sin(time * 5.1) ** 2 + .05 * Math.sin(time * 8.4 + 2);
    const cycle = Math.floor(time / 2.8);
    const interval = wrap(time / 2.8);
    const releasing = releaseAge >= 0;
    const lingering = releasing ? 1 - smooth(.44, 1.20, releaseAge) : 0;
    const energized = releasing ? lingering : Number(progress < 1);

    if (energized > 0) {
      const dropout = smooth(.34, .48, interval) * (1 - smooth(.53, .66, interval));
      const tries = smooth(.10, .19, interval) * (1 - smooth(.42, .54, interval));
      const late = smooth(.43, .77, progress);
      const failed = random(cycle * 79 + 38) > .08 ? .48 : 1;
      const loosen = Math.sin(Math.PI * smooth(.10, .99, age)) ** 2;
      const severed = releasing ? smooth(.24, .98, releaseAge) : 0;
      const loss = Math.max(loosen * .72, severed, dropout * smooth(.13, .45, progress) * .68);
      contact = (1 - loss) * (1 - late * (1 - tries * failed));
      const reach = .29 + contact * .71;
      brightness = charge * energized * (.45 + contact * .55) * (1 - progress * .29);

      tip.lerpVectors(core, fish, reach);
      tip.y += (1 - reach) * (21 + 15 * Math.sin(time * 3.1));
      form(tethers[0], core, tip, 8, time, 3.6 - progress * 1.3, brightness);
      const thresholds = [.22, .48, .68, .92];
      for (const [index, threshold] of thresholds.entries()) {
        const remaining = 1 - smooth(threshold - .12, threshold, progress);
        const stable = (1 - loss * .83) * (.40 + contact * .60);
        const energy = brightness * remaining * stable * (.65 + .35 * Math.sin(time * (1.52 + index * .42) + index) ** 2);
        if (energy < .03 || tethers[0].intensity === 0) continue;
        start.copy(tethers[0].points[11 + index * 10]);
        const angle = index * 2.15 + time * .35;
        end.lerpVectors(start, tip, .36 + index * .09);
        const length = (37 + 15 * index) * remaining * (.54 + .46 * contact);
        end.x += Math.cos(angle) * length;
        end.y += Math.sin(angle) * length;
        end.z += Math.sin(angle + 1) * length;
        form(tethers[index + 1], start, end, 21 + index * 7, time, 1.75 - index * .16, energy);
      }
      const side = (1 - smooth(.1, .36, progress)) * (1 - loss);
      if (side * brightness > .08 && !releasing) {
        start.copy(tethers[0].points[6]);
        end.lerpVectors(start, tip, .86);
        end.y += 24 + 13 * Math.sin(time * 1.4);
        end.z -= 24;
        form(tethers[5], start, end, 36, time, 1.74, side * brightness * .69);
      }
    }
    drawRingDischarges(time, progress, energized);
    for (const bolt of bolts) updateTube(bolt, drawMesh);
    return brightness;
  }

  function ringPoint(point: Vector3, angle: number, radius: number, z: number) {
    return point.set(core.x + Math.cos(angle) * reactor.rx * radius,
      core.y + Math.sin(angle) * reactor.ry * radius, z);
  }

  function drawRingDischarges(time: number, progress: number, energized: number) {
    const live = energized * (1 - progress * .49);
    if (live <= .015) return;
    for (let index = 0; index < 4; index++) {
      const clock = time * (.57 + index * .14) + index * .279;
      const cycle = Math.floor(clock);
      const phase = wrap(clock);
      const onset = smooth(.01, .095, phase);
      const fade = 1 - smooth(.14, .50, phase);
      const charge = onset * fade * live * (.75 + .25 * Math.sin(phase * 34 + index) ** 2);
      if (charge <= .015) continue;
      const seed = 4109 + index * 89 + cycle * 31;
      const angle = index * Math.PI * 2 / 4 + random(seed) * .42;
      const inside = index % 3 === 0;
      if (inside) start.copy(core);
      else ringPoint(start, angle - .20 - random(seed + 11) * .13, .68 + .16 * phase, 22);
      ringPoint(end, angle + .14 + random(seed + 13) * .24, 1.04 + .19 * random(seed + 17), 39);
      const strike = ring[index];
      form(strike, start, end, seed, time, inside ? 2.25 : 2.9, charge);
      start.copy(strike.points[28 + index * 4]);
      ringPoint(end, angle - .28 + random(seed + 71) * .21, .93, 35);
      form(ring[index + 4], start, end, seed + 69, time, 1.48, charge * .64);
    }
  }

  function drawSpill(ctx: CanvasRenderingContext2D, fish: Vector3) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    halo(ctx, core.x, -core.y, 114, 106, '166,92,255', brightness * .47);
    halo(ctx, core.x, -core.y, 28, 29, '236,200,255', brightness * .72);
    halo(ctx, fish.x, -fish.y, 103, 77, '102,118,255', contact * brightness * .34);
    for (const bolt of ring) {
      if (bolt.intensity < .07) continue;
      const point = bolt.points[55];
      halo(ctx, point.x, -point.y, 51, 44, bolt.tint === 'blue' ? '115,180,255' : '220,111,255', bolt.intensity * .62);
      halo(ctx, point.x, -point.y, 17, 17, '243,205,255', bolt.intensity * .39);
    }
    ctx.restore();
  }

  function drawSoftware(ctx: CanvasRenderingContext2D, fish: Vector3, front: boolean) {
    // The software renderer projects the same tapered spatial paths and uses
    // their depth to split the passes around the rasterized koi.
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    for (const bolt of bolts) {
      if (bolt.intensity <= 0) continue;
      const blue = bolt.tint === 'blue';
      const layers = blue
        ? [[5.6, .065, '73,108,255'], [2.7, .13, '98,151,255'], [1.44, .43, '133,198,255'], [.52, .94, '225,247,255']] as const
        : [[5.6, .065, '151,65,255'], [2.7, .13, '177,93,255'], [1.44, .43, '211,135,255'], [.52, .94, '253,226,255']] as const;
      const threshold = fish.z;
      for (let begin = 0; begin < steps;) {
        const a = bolt.points[begin];
        const next = bolt.points[begin + 1];
        const isFront = (a.z + next.z) / 2 >= threshold;
        let end = begin + 1;
        while (end < steps && ((bolt.points[end].z + bolt.points[end + 1].z) / 2 >= threshold) === isFront) end++;
        if (isFront === front) {
          for (const [scale, alpha, tint] of layers) {
            ctx.beginPath();
            for (const side of [1, -1]) {
              for (let step = begin; step <= end; step++) {
                const i = side === 1 ? step : end + begin - step;
                const point = bolt.points[i];
                const before = bolt.points[Math.max(0, i - 1)];
                const after = bolt.points[Math.min(steps, i + 1)];
                const dx = after.x - before.x, dy = after.y - before.y;
                const radius = bolt.widths[i] * scale * side * .5 / (Math.hypot(dx, dy) || 1);
                ctx.lineTo(point.x + dy * radius, -point.y + dx * radius);
              }
            }
            ctx.closePath();
            ctx.fillStyle = `rgba(${tint},${alpha * bolt.intensity})`;
            ctx.fill();
          }
        }
        begin = end;
      }
    }
    ctx.restore();
  }

  return {update, drawSpill, drawSoftware, dispose() {
    for (const bolt of bolts) for (const {mesh} of bolt.tubes) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }};
}
