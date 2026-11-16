import { electricArc } from './reactor-electricity';
import { drawSurfaceRefraction } from './water-surface';

export const alleyWidth = 1672;
export const alleyHeight = 941;
export const reactor = { x: 1236, y: 374, rx: 251, ry: 244 };
export const field = { x: 851, y: 539, rx: 217, ry: 139 };
export const releaseWater = { x: 1010, y: 798 };
const spillway = { lipY: 671, baseY: 765, left: 1288, right: 1396 };

const TAU = Math.PI * 2;

export function wrap(value: number) {
  return value - Math.floor(value);
}

export function smooth(start: number, end: number, value: number) {
  const fraction = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return fraction * fraction * (3 - 2 * fraction);
}

const glowTextures = new Map<string, HTMLCanvasElement>();

function glowTexture(color: string) {
  const cached = glowTextures.get(color);
  if (cached) return cached;
  const texture = document.createElement('canvas');
  texture.width = texture.height = 96;
  const context = texture.getContext('2d')!;
  const gradient = context.createRadialGradient(48, 48, 0, 48, 48, 48);
  gradient.addColorStop(0, `rgb(${color})`);
  gradient.addColorStop(.46, `rgba(${color}, .39)`);
  gradient.addColorStop(1, `rgba(${color}, 0)`);
  context.fillStyle = gradient;
  context.fillRect(0, 0, 96, 96);
  glowTextures.set(color, texture);
  return texture;
}

export function halo(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string, opacity: number) {
  if (opacity <= 0) return;
  const alpha = ctx.globalAlpha;
  ctx.globalAlpha = alpha * Math.min(1, opacity);
  ctx.drawImage(glowTexture(color), x - rx, y - ry, rx * 2, ry * 2);
  ctx.globalAlpha = alpha;
}

const rain = Array.from({ length: 68 }, (_, index) => ({
  x: wrap(index * .618 + .32), y: wrap(index * .413 + .21), speed: .55 + wrap(index * .273) * 1.12,
}));
const conduits = [
  [[578, 500], [697, 488], [805, 461], [931, 449]],
  [[1601, 516], [1499, 503], [1438, 476], [1389, 438]],
  [[1030, 621], [1142, 631], [1252, 639], [1350, 645]],
] as const;
const windows = [[147, 171], [191, 535], [390, 526], [627, 369], [951, 604], [1604, 348]] as const;

function glowConduits(ctx: CanvasRenderingContext2D, time: number, power: number, pulse: number) {
  for (const [index, path] of conduits.entries()) {
    const active = smooth(index * .21, .4 + index * .21, power);
    if (active === 0) continue;
    const phase = wrap(time * (.39 + index * .07) + index * .32);
    const travel = phase * (path.length - 1);
    const segment = Math.floor(travel);
    const mix = travel - segment;
    const [x, y] = path[segment];
    const [nextX, nextY] = path[segment + 1];
    const tip = {x: x + (nextX - x) * mix, y: y + (nextY - y) * mix};
    const tint = index === 2 ? '168,97,255' : '67,174,255';
    halo(ctx, tip.x, tip.y, 53, 32, tint, active * (.22 + pulse * .18));
    electricArc(ctx, {x: tip.x - (nextX - x) * .24, y: tip.y - (nextY - y) * .24}, tip,
      Math.floor(time * 9) + index * 227 + 501, active * (.54 + pulse * .31), index === 2 ? 'violet' : 'cyan', 1);
  }
}

function drawHologram(ctx: CanvasRenderingContext2D, time: number, strength: number, surge: number) {
  if (strength <= 0) return;
  ctx.save();
  ctx.translate(597, 262 + Math.sin(time * .8) * 4);
  ctx.transform(1, .23, -.08, 1, 0, 0);
  ctx.globalAlpha = strength * .38;
  ctx.strokeStyle = '#81dfff';
  ctx.lineWidth = 1.7;
  ctx.strokeRect(-41, -69, 82, 138);
  ctx.fillStyle = '#30b2ff2c';
  ctx.fillRect(-41, -69, 82, 138);
  ctx.fillStyle = '#82e9ff';
  ctx.font = '9px monospace';
  if (surge > .02) {
    ctx.save();
    ctx.translate(Math.sin(time * 43) * 4 * surge, 0);
    ctx.globalAlpha = surge * .47;
    ctx.fillStyle = '#ff77e7';
    ctx.fillText('NIGHT TRANSIT', -34, -49);
    ctx.fillRect(-41, -14, 82, 3);
    ctx.restore();
  }
  ctx.fillText('NIGHT TRANSIT', -34, -49);
  ctx.fillText('REACTOR LINE', -34, 55);
  ctx.beginPath();
  for (let index = 0; index < 3; index++) {
    const x = -19 + index * 19;
    const y = Math.sin(time * 2 + index) * 7;
    ctx.moveTo(x - 7, y + 6);
    ctx.lineTo(x, y - 8);
    ctx.lineTo(x + 7, y + 6);
  }
  ctx.stroke();
  ctx.fillRect(-38, -66 + wrap(time * .44) * 132, 76, 2);
  ctx.restore();
}

const maintenanceLamps = [
  {x: 571, y: 549, size: 1, brightness: 1},
  {x: 918, y: 577, size: .82, brightness: .62},
] as const;

function drawMaintenanceLamps(ctx: CanvasRenderingContext2D, time: number) {
  for (const {x, y, size, brightness} of maintenanceLamps) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    halo(ctx, x, y + 26 * size, 58 * size, 68 * size, '255,147,61', .20 * brightness);
    halo(ctx, x, y + 4, 33 * size, 29 * size, '255,176,89', .36 * brightness);
    halo(ctx, x, 804, 37 * size, 59 * size, '219,124,58', .18 * brightness);

    // Short, uneven glints follow the surface ripples beneath each fixture.
    for (let row = 0; row < 13; row++) {
      const depth = row / 13;
      const ripple = Math.sin(time * (1.55 + depth * .7) + row * 2.37 + x);
      const center = x + ripple * (5 + depth * 11);
      const waterY = 757 + row * 8.5 + Math.sin(time * 1.45 + row) * 1.8;
      const width = (9 + depth * 27) * (.66 + .34 * ripple) * size;
      const opacity = (.62 - depth * .47) * (.69 + .31 * ripple) * brightness;
      halo(ctx, center, waterY, width, 1.1 + depth * 1.2, '255,163,78', opacity);
    }

    ctx.globalCompositeOperation = 'source-over';
    ctx.translate(x, y);
    ctx.scale(size, size);
    ctx.fillStyle = '#10131c';
    ctx.fillRect(-14, -16, 28, 5);
    ctx.fillRect(-4, -16, 8, 8);
    ctx.fillStyle = '#4a3530';
    ctx.fillRect(-13, -14, 26, 1.5);
    ctx.fillStyle = '#151722';
    ctx.beginPath();
    ctx.roundRect(-12, -10, 24, 20, 5);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-9.7, -7.5, 19.4, 14.5, 4.5);
    ctx.fillStyle = brightness > .8 ? '#ffd09a' : '#dc955e';
    ctx.fill();
    ctx.fillStyle = '#fff0ba';
    ctx.globalAlpha = brightness * .78;
    ctx.fillRect(-7, -4.5, 14, 4);
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.45;
    ctx.strokeStyle = '#523126';
    ctx.beginPath();
    ctx.moveTo(-8.5, .5);
    ctx.lineTo(8.5, .5);
    for (const bar of [-5, 0, 5]) {
      ctx.moveTo(bar, -7);
      ctx.lineTo(bar, 7);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export function drawAlleyDepth(ctx: CanvasRenderingContext2D, time: number, power: number, pulse: number, surge: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  for (let layer = 0; layer < 4; layer++) {
    const drift = Math.sin(time * (.15 + layer * .045) + layer * 2);
    halo(ctx, 906 + layer * 130 + drift * 95, 670 + layer * 48, 250 - layer * 12, 42 + layer * 7, '79,139,187', .16 + power * .12);
  }
  for (const [index, x] of [972, 1438].entries()) {
    for (let puff = 0; puff < 3; puff++) {
      const phase = wrap(time / (index ? 12.3 : 8.6) + index * .43 - puff * .067);
      const rise = smooth(0, .57, phase);
      const pressure = smooth(0, .11, phase) * (1 - smooth(.24, .57, phase));
      halo(ctx, x - rise * 57 + 11 * Math.sin(rise * 5 + puff), 662 - rise * 151, 20 + rise * 56, 13 + rise * 31,
        '124,176,202', pressure * (.15 + pulse * .08));
    }
  }
  halo(ctx, reactor.x - 10, 842, 305, 93, '35,151,253', .17 + power * .25 + pulse * .14 + Math.sin(time * 2) * .055);
  halo(ctx, 449, 867, 253, 81, '182,45,202', .17 + .065 * Math.sin(time * 1.8) + power * .12);

  for (const [index, x] of [175, 1631].entries()) {
    const y = index ? 421 : 326;
    const cycle = wrap(time / (index ? 11.3 : 7.1) + index * .31);
    const dip = smooth(.40, .42, cycle) * (1 - smooth(.44, .49, cycle));
    const flicker = dip * (.38 + .18 * Math.sin(time * 37)) + surge * (.23 + .12 * Math.sin(time * 32 + index));
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    halo(ctx, x, y, 114, 131, '6,9,22', Math.min(.78, flicker));
    ctx.restore();
    halo(ctx, x, y, 99, 128, index ? '208,62,246' : '219,62,157', (1 - flicker) * (.24 + power * .17));
  }
  halo(ctx, 1010 + Math.sin(time * .51) * 166, 413, 205, 93, '60,127,229', power * .19);
  for (const [index, [x, y]] of windows.entries()) {
    const active = smooth(.18 + index * .08, .38 + index * .08, power);
    const light = (.3 + active * .7) * (.26 + .14 * Math.sin(time * (1.2 + index * .17) + index)) * (1 - surge * (.31 + index % 3 * .13));
    halo(ctx, x, y, 19, 32, index % 2 ? '232,158,255' : '95,205,255', light);
  }
  glowConduits(ctx, time, power, pulse);
  drawHologram(ctx, time, .6 + smooth(.26, .51, power) * .38, surge);

  const drone = wrap(time / 23 + .37);
  const droneAlpha = smooth(.04, .2, drone) * (1 - smooth(.59, .76, drone));
  ctx.globalAlpha = droneAlpha * (.38 + power * .57);
  for (let index = 0; index < 2; index++) {
    const x = 467 + drone * 479 + index * 15;
    const y = 280 - drone * 53 + Math.sin(time * 2) * 5;
    halo(ctx, x, y, 22, 8, '109,205,255', .65);
    ctx.fillStyle = index === 0 ? '#b2f1ff' : '#ff9889';
    ctx.fillRect(x - 2, y, 4, 2);
  }
  ctx.globalAlpha = 1;

  const phase = wrap(time / 4.7);
  const sparks = (1 - smooth(.02, .25, phase)) * (.21 + smooth(.48, .8, power) * .33) + surge * .24;
  ctx.fillStyle = '#edb5ff';
  for (let index = 0; index < 6; index++) {
    ctx.globalAlpha = sparks * (1 - index * .055);
    ctx.fillRect(reactor.x - 159 + phase * (95 - index * 19), reactor.y - 142 + phase * (35 + index * 63) + index * 4, 2, 2);
  }
  ctx.globalAlpha = 1;

  drawMaintenanceLamps(ctx, time);
  ctx.restore();
}

function spillwayX(across: number, drop: number) {
  const {left, right} = spillway;
  // The flow bends over the lip, then fans out toward the pool.
  return left + (right - left) * across - (31 - across * 35) * drop - 10 * drop * (1 - drop);
}

export function drawSpillway(ctx: CanvasRenderingContext2D, image: HTMLImageElement, time: number, power: number) {
  const {lipY, baseY} = spillway;
  const height = baseY - lipY;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(1288, lipY);
  ctx.lineTo(1395, lipY);
  ctx.bezierCurveTo(1393, 697, 1398, 736, 1400, baseY);
  ctx.lineTo(1256, baseY);
  ctx.bezierCurveTo(1265, 735, 1269, 700, 1288, lipY);
  ctx.clip();

  // Distort the original curtain in place, leaving the metal lip and wall fixed.
  ctx.globalAlpha = .80;
  drawSurfaceRefraction(ctx, image, 1240, lipY, 1412, baseY, time * 1.7, 8);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let index = 0; index < 34; index++) {
    const across = .03 + wrap(index * .618) * .94;
    const age = wrap(index * .379 + time * (1.05 + wrap(index * .29) * .73));
    const tail = Math.max(0, age - .13 - wrap(index * .71) * .20);
    const head = age * (.70 + age * .30);
    const end = tail * (.70 + tail * .30);
    const glow = smooth(0, .12, age) * (1 - smooth(.88, 1, age)) * (.30 + wrap(index * .43) * .37);
    const wiggle = Math.sin(index * 2.3 + age * 5) * 4;
    ctx.beginPath();
    ctx.moveTo(spillwayX(across, end), lipY + end * height);
    ctx.quadraticCurveTo(spillwayX(across, (head + end) / 2) + wiggle,
      lipY + (head + end) * height / 2, spillwayX(across, head) + wiggle, lipY + head * height);
    ctx.lineWidth = 2.6 + wrap(index * .48) * 3.4;
    ctx.strokeStyle = `rgba(34,151,250,${glow * .45})`;
    ctx.stroke();
    ctx.lineWidth = .65 + wrap(index * .52) * 1.7;
    ctx.strokeStyle = `rgba(123,217,255,${glow})`;
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  halo(ctx, 1326, baseY + 2, 100, 23, '67,173,255', .36 + power * .17 + Math.sin(time * 5.6) * .08);
  for (let index = 0; index < 22; index++) {
    const phase = wrap(time * (1.6 + wrap(index * .43) * 1.3) + index * .37);
    const start = 1250 + wrap(index * .62) * 151;
    const spread = (wrap(index * .77) - .5) * 67;
    const rise = 7 + wrap(index * .48) * 26;
    const x = start + spread * phase;
    const y = baseY - 4 * rise * phase * (1 - phase) + phase * 5;
    ctx.fillStyle = `rgba(117,213,255,${Math.sin(phase * Math.PI) * .63})`;
    ctx.beginPath();
    ctx.ellipse(x, y, .65 + wrap(index * .56) * 1.5, 1.2 + (1 - phase) * 1.4, spread * .018, 0, TAU);
    ctx.fill();
  }
  for (let index = 0; index < 6; index++) {
    const phase = wrap(time / 1.54 + index / 6);
    const glow = Math.sin(phase * Math.PI) * .55;
    ctx.beginPath();
    ctx.ellipse(1327 + Math.sin(index * 5) * 32, baseY + 2 + phase * 23,
      24 + phase * 89, 2.5 + phase * 13, 0, .20 + index % 3 * .22, Math.PI * .88);
    ctx.strokeStyle = `rgba(75,191,255,${glow})`;
    ctx.lineWidth = 1 + (1 - phase) * 1.7;
    ctx.stroke();
  }
  ctx.restore();
}

const crystalSides = [0, 1, 2, 3, 4, 5].map(index => index * TAU / 6);

export function drawReactorCore(ctx: CanvasRenderingContext2D, time: number, power: number, pulse: number, hover: number, release: number, surge: number) {
  const { x, y, rx, ry } = reactor;
  const breath = .92 + .08 * Math.sin(time * 1.49);
  const activation = (.36 + power * .33 + pulse * .19 + hover * .14) * breath *
    (1 - surge * (.36 + .10 * Math.sin(time * 20)));
  const violet = .48 + smooth(.34, .82, power) * .35;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  halo(ctx, x, y, rx * 1.42, ry * 1.23, '40,131,244', activation * .27);
  halo(ctx, x + 12, y + 15, rx * 1.20, ry * 1.04, '175,56,232', violet * .48);
  for (let index = 0; index < 10; index++) {
    const angle = index * TAU / 10 - .11;
    const glow = activation * (.48 + .52 * Math.sin(time * (1.45 + power) - index * .65) ** 2);
    const centerX = x + rx * Math.cos(angle);
    const centerY = y + ry * Math.sin(angle);
    ctx.save();
    ctx.translate(centerX, centerY);
    ctx.rotate(Math.atan2(ry * Math.cos(angle), -rx * Math.sin(angle)));
    halo(ctx, 0, 0, 63, 38, index % 2 && power > .45 ? '189,65,241' : '72,166,255', glow * .75);
    ctx.restore();
  }

  drawRotor(ctx, time, surge, release);

  const crystal = .21 + .79 * (1 - smooth(.06, .92, release));
  if (crystal > 0) {
    const center = y;
    const size = .76 + .06 * breath + .09 * power + pulse * .1 - .09 * surge;
    const top = {x, y: center - 76 * size};
    const bottom = {x, y: center + 69 * size};
    const points = crystalSides.map(angle => ({
      x: x + Math.cos(angle + time * .73) * 43 * size,
      y: center + Math.sin(angle + time * .73) * 10 * size,
      z: Math.sin(angle + time * .73),
    }));
    halo(ctx, x, center, 118, 128, power < .5 ? '129,112,255' : '181,80,250', crystal * activation * 1.09);
    const faces = points.map((left, index) => ({left, right: points[(index + 1) % points.length]}))
      .sort((a, b) => (a.left.z + a.right.z) - (b.left.z + b.right.z));
    for (const {left, right} of faces) {
      const light = .6 + (left.z + right.z) * .21;
      const facets = [
        { point: top, light: power < .5 ? '70,188,255' : '193,120,255' },
        { point: bottom, light: power < .5 ? '44,129,249' : '150,60,255' },
      ];
      for (const facet of facets) {
        const gradient = ctx.createLinearGradient(facet.point.x, facet.point.y, x, center);
        gradient.addColorStop(0, `rgba(${facet.light},${light * crystal * activation * .43})`);
        gradient.addColorStop(.78, `rgba(${facet.light},${light * crystal * activation * .74})`);
        gradient.addColorStop(1, `rgba(207,230,255,${light * crystal * activation * .51})`);
        ctx.beginPath();
        ctx.moveTo(facet.point.x, facet.point.y);
        ctx.lineTo(left.x, left.y);
        ctx.lineTo(right.x, right.y);
        ctx.closePath();
        ctx.fillStyle = gradient;
        ctx.fill();
      }
    }
    halo(ctx, x, center, 122, 113, '220,104,255', activation * crystal * 1.38);
    halo(ctx, x, center, 49, 64, '245,167,255', activation * crystal * 1.53);
    halo(ctx, x, center, 20, 24, '248,225,255', activation * crystal * 1.84);
  }
  ctx.restore();
}

function drawRotor(ctx: CanvasRenderingContext2D, time: number, surge: number, release: number) {
  const speed = time * .106;
  const wobble = surge * Math.sin(time * 43);
  ctx.save();
  ctx.translate(reactor.x + wobble * 2.5, reactor.y + wobble * 1.5);
  ctx.scale(1, .96);
  ctx.beginPath();
  ctx.arc(0, 0, 192, 0, TAU);
  ctx.clip();
  ctx.globalAlpha = (.55 - release * .19) * (1 - surge * .24);
  ctx.globalCompositeOperation = 'source-over';
  const ring = ctx.createLinearGradient(-180, -180, 180, 180);
  ring.addColorStop(0, '#6a7898');
  ring.addColorStop(.26, '#232d4e');
  ring.addColorStop(.57, '#181f37');
  ring.addColorStop(.83, '#3a395e');
  ring.addColorStop(1, '#1a243d');
  ctx.lineWidth = 11;
  ctx.strokeStyle = ring;
  ctx.beginPath();
  ctx.arc(0, 0, 180, 0, TAU);
  ctx.stroke();
  for (let index = 0; index < 10; index++) {
    const angle = index * TAU / 10 + speed + wobble * .012;
    ctx.rotate(angle);
    const metal = ctx.createLinearGradient(114, -36, 181, 23);
    metal.addColorStop(0, '#101a35');
    metal.addColorStop(.56, '#262b46');
    metal.addColorStop(.78, '#414f70');
    metal.addColorStop(1, '#151e3a');
    ctx.globalCompositeOperation = 'source-over';
    ctx.beginPath();
    ctx.moveTo(179, -37);
    ctx.bezierCurveTo(153, -30, 143, -16, 130, 2);
    ctx.lineTo(144, 15);
    ctx.bezierCurveTo(153, 6, 165, -3, 184, -8);
    ctx.closePath();
    ctx.fillStyle = metal;
    ctx.fill();
    ctx.strokeStyle = '#758cbd44';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    if (index % 3 === 0) {
      ctx.globalCompositeOperation = 'screen';
      halo(ctx, 176, -12, 16, 11, index % 2 ? '173,102,255' : '61,168,255', .47);
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = '#8295bc70';
    ctx.fillRect(178, -29, 2, 6);
    ctx.rotate(-angle);
  }
  ctx.restore();
}

export function drawAlleyWeather(
  ctx: CanvasRenderingContext2D, time: number, power: number, offsetX: number, offsetY: number, clearing: number,
) {
  ctx.save();
  for (const [layer, alpha] of [.09, .175].entries()) {
    ctx.lineWidth = layer ? .9 : .44;
    ctx.strokeStyle = `rgba(157,208,245,${alpha * (1 - clearing * .48)})`;
    ctx.beginPath();
    for (let index = layer; index < rain.length; index += 2) {
      const drop = rain[index];
      const depth = layer ? 1.17 : .62;
      const x = wrap(drop.x - time * .059 * drop.speed * depth) * alleyWidth + offsetX * depth;
      const y = wrap(drop.y + time * .64 * drop.speed * depth) * alleyHeight + offsetY * depth;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 6 * drop.speed * depth, y + 21 * drop.speed * depth);
    }
    ctx.stroke();
  }
  for (let index = 0; index < 10; index++) {
    const x = 70 + wrap(index * .618 + .45) * 1570;
    const y = 766 + wrap(index * .392 + .52) * 173;
    const phase = wrap(time / (3.17 + index * .19) + index * .37);
    if (phase > .52) continue;
    const ripple = smooth(0, .52, phase);
    const depth = .52 + (y - 766) / 204;
    const opacity = Math.sin(Math.PI * ripple) * (.17 + power * .06) * (1 - clearing * .53);
    ctx.lineWidth = .8 * depth;
    ctx.beginPath();
    ctx.ellipse(x, y, (3 + ripple * 27) * depth, (1 + ripple * 5.5) * depth, 0, .13, Math.PI * .88);
    ctx.strokeStyle = `rgba(153,203,255,${opacity})`;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(x, y, (3 + ripple * 27) * depth, (1 + ripple * 5.5) * depth, 0, Math.PI * 1.13, Math.PI * 1.88);
    ctx.strokeStyle = `rgba(63,96,160,${opacity * .57})`;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawWaterReflections(ctx: CanvasRenderingContext2D, image: HTMLImageElement, time: number, surge: number) {
  ctx.save();
  // Follow the waterline and leave the foreground pipes outside the refraction.
  ctx.beginPath();
  ctx.moveTo(85, 757);
  ctx.bezierCurveTo(571, 739, 1040, 743, 1460, 759);
  ctx.quadraticCurveTo(1447, 780, 1533, 801);
  ctx.quadraticCurveTo(1483, 843, 1478, alleyHeight);
  ctx.lineTo(204, alleyHeight);
  ctx.quadraticCurveTo(174, 892, 77, 867);
  ctx.closePath();
  ctx.clip();
  ctx.globalAlpha = .88;
  drawSurfaceRefraction(ctx, image, 0, 742, alleyWidth, alleyHeight, time, 19 + surge * 4);
  ctx.restore();
}

export function drawPoolSurface(ctx: CanvasRenderingContext2D, backdrop: HTMLImageElement, x: number, y: number, size: number, time: number) {
  const submerged = smooth(releaseWater.y - 12, releaseWater.y + 48, y);
  if (submerged === 0) return;
  const left = Math.max(0, x - size * .79);
  const right = Math.min(alleyWidth, x + size * .79);
  const top = Math.max(releaseWater.y - 21, y - size * .36);
  const bottom = Math.min(alleyHeight, y + size * .36);
  ctx.save();
  const fade = ctx.createLinearGradient(0, top, 0, bottom);
  fade.addColorStop(0, 'rgba(19,44,75,0)');
  fade.addColorStop(.65, `rgba(16,37,71,${submerged * .26})`);
  fade.addColorStop(1, 'rgba(19,44,75,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(left, top, right - left, bottom - top);
  for (let index = 0; index < 10; index++) {
    const band = top + (bottom - top) * index / 10;
    const wave = Math.sin(time * 2.3 + band * .24);
    ctx.globalAlpha = Math.sin(index * Math.PI / 10) * submerged * (.21 + .11 * wave);
    ctx.drawImage(backdrop, left, band, right - left, 2.3, left, band, right - left, 2.3);
  }
  ctx.restore();
}

export function drawReleaseSplash(ctx: CanvasRenderingContext2D, elapsed: number) {
  if (elapsed < 0 || elapsed > 1.65) return;
  const { x, y } = releaseWater;
  const lift = Math.min(1, elapsed * 3);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  halo(ctx, x, y + 4, 164, 47, '92,199,255', (1 - smooth(.13, .68, elapsed)) * .46);
  for (let index = 0; index < 3; index++) {
    const age = elapsed - index * .14;
    if (age < 0 || age >= 1.35) continue;
    const reach = 1 - (1 - age / 1.35) ** 2;
    ctx.lineWidth = 2.3 - reach * 1.65;
    ctx.strokeStyle = `rgba(${index === 1 ? '208,154,255' : '151,224,255'},${(1 - reach) * .74})`;
    ctx.beginPath();
    ctx.ellipse(x, y + index * 3, 9 + reach * 158, 3 + reach * 28, 0, 0, TAU);
    ctx.stroke();
  }
  for (let index = 0; index < 19; index++) {
    const flight = elapsed / (.35 + wrap(index * .618) * .43);
    if (flight >= 1) continue;
    const reach = (19 + wrap(index * .432) * 116) * (index % 2 ? 1 : -1);
    const height = 16 + wrap(index * .784) * 77;
    const dx = reach * flight;
    const dy = -4 * flight * (1 - flight) * height;
    ctx.fillStyle = `rgba(171,230,255,${(1 - flight) * lift * .85})`;
    ctx.beginPath();
    ctx.ellipse(x + dx, y + dy, 1 + (1 - flight) * 1.9, 2 + (1 - flight) * 3.8, reach * .004, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}
