import { createKoiMesh } from './reactor-koi-mesh';
import { createSoftwareKoi } from './reactor-software';
import { halo, smooth, wrap } from './reactor-environment';

import { cavernHeight, cavernOpening, cavernWidth, portalCrossedAt, surfaceVisibleAt, surfaceLandsAt } from './abyss-scene';
import { drawSurfaceRefraction } from './water-surface';
const TAU = Math.PI * 2;

const motes = Array.from({length: 62}, (_, index) => ({
  x: wrap(index * .6180339 + .51),
  y: wrap(index * .7548777 + .17),
  layer: wrap(index * .4142136 + .29),
}));
const jellies = [
  {x: 469, y: 292, size: 34, phase: .1, violet: false},
  {x: 723, y: 199, size: 25, phase: 2.6, violet: true},
  {x: 1041, y: 247, size: 45, phase: 4.1, violet: true},
  {x: 1214, y: 368, size: 30, phase: 5.5, violet: false},
  {x: 968, y: 402, size: 18, phase: 7.2, violet: false},
  {x: 1345, y: 188, size: 25, phase: 9.6, violet: true},
];
const reef = [
  [128, 544, 48, '85,255,226'], [172, 679, 62, '56,250,234'],
  [358, 638, 56, '255,148,166'], [529, 493, 44, '96,250,232'],
  [1290, 785, 44, '62,240,236'], [1490, 711, 61, '115,226,254'],
  [1400, 834, 53, '255,137,173'],
] as const;

function drawJelly(ctx: CanvasRenderingContext2D, jelly: typeof jellies[number], time: number) {
  const phase = jelly.phase + time * (.9 + jelly.phase * .029);
  const pulse = .5 + Math.sin(phase) * .5;
  const radius = jelly.size * (1 - pulse * .12);
  const height = jelly.size * (.49 + pulse * .15);
  const x = jelly.x + Math.sin(time * .31 + jelly.phase) * (14 + jelly.size * .17);
  const y = jelly.y + Math.cos(time * .26 + jelly.phase) * 19 + Math.sin(phase) * 6;
  const tint = jelly.violet ? '162,152,255' : '90,225,255';
  halo(ctx, x, y - 6, radius * 2.1, height * 3.6, tint, .18 + pulse * .07);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.sin(time * .4 + jelly.phase) * .15);
  ctx.lineCap = 'round';
  for (let strand = 0; strand < 7; strand++) {
    const along = (strand - 3) / 3;
    const start = along * radius * .81;
    const length = radius * (1.05 + (1 - Math.abs(along)) * .79 + strand % 2 * .27);
    ctx.beginPath();
    ctx.moveTo(start, 1);
    for (let node = 1; node <= 12; node++) {
      const u = node / 12;
      const dx = Math.sin(phase * .91 + strand * .63 - u * 4.5) * radius * u * (.22 + .15 * Math.abs(along));
      ctx.lineTo(start + dx + along * u * radius * .19, u * length);
    }
    ctx.lineWidth = strand % 3 === 0 ? 1.25 : .74;
    ctx.strokeStyle = `rgba(${tint}, ${.23 + pulse * .19})`;
    ctx.stroke();
  }

  const bell = ctx.createRadialGradient(-radius * .20, -height * .48, 1, 0, 0, radius);
  bell.addColorStop(0, jelly.violet ? '#e9d4ffbe' : '#d1fcffb3');
  bell.addColorStop(.42, `rgba(${tint},.48)`);
  bell.addColorStop(1, `rgba(${tint},.08)`);
  ctx.beginPath();
  ctx.moveTo(-radius, 0);
  ctx.bezierCurveTo(-radius * .86, -height * 1.29, radius * .86, -height * 1.29, radius, 0);
  ctx.bezierCurveTo(radius * .66, height * .34, -radius * .59, height * .37, -radius, 0);
  ctx.fillStyle = bell;
  ctx.fill();
  ctx.strokeStyle = `rgba(${tint}, .60)`;
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * .91, height * .18, 0, 0, TAU);
  ctx.lineWidth = .8;
  ctx.stroke();
  for (let rib = -2; rib <= 2; rib++) {
    const u = rib / 3;
    ctx.beginPath();
    ctx.moveTo(u * radius * .45, -height * .76);
    ctx.quadraticCurveTo(u * radius * 1.09, -height * .43, u * radius * .97, height * .07);
    ctx.strokeStyle = `rgba(${tint}, ${.13 + pulse * .16})`;
    ctx.stroke();
  }
  ctx.restore();
}

function drawCurrent(ctx: CanvasRenderingContext2D, time: number, distance: number, strength: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  // Soft beams drift through the water below the fixed opening.
  for (let beam = 0; beam < 5; beam++) {
    const sway = Math.sin(time * (.42 + beam * .061) + beam * 1.9);
    ctx.save();
    ctx.translate(cavernOpening.x + (beam - 2) * 21, cavernOpening.y + 3);
    ctx.rotate(.25 + (beam - 2) * .065 + sway * .085);
    halo(ctx, 0, 242 + beam * 13, 24 + beam * 6, 232 + beam * 12, '53,184,215', .12 + sway * .06);
    ctx.restore();
  }
  for (const [index, mote] of motes.entries()) {
    const y = wrap(mote.y + distance * (.62 + mote.layer * .8)) * 860 + 60;
    const drift = Math.sin(time * (.24 + mote.layer * .18) + mote.y * 13) * (16 + mote.layer * 33);
    const column = index % 2 === 0;
    const x = (column ? 961 + (mote.x - .5) * (170 + y * .29) : cavernWidth * (.19 + mote.x * .67))
      + drift - y * .094;
    const opacity = (.19 + mote.layer * (column ? .53 : .30)) * (.78 + Math.sin(time * 1.05 + mote.x * 21) * .22);
    const length = strength * (5 + mote.layer * 20) * (1 - Math.min(1, Math.abs(x - 900) / 660));
    if (length > 2) {
      ctx.strokeStyle = `rgba(110, 222, 245, ${opacity * .44})`;
      ctx.lineWidth = .6 + mote.layer * .76;
      ctx.beginPath();
      ctx.moveTo(x + length * .12, y - length);
      ctx.quadraticCurveTo(x + length * .025, y - length * .4, x, y);
      ctx.stroke();
    }
    ctx.fillStyle = `rgba(164, 238, 248, ${opacity})`;
    const grain = 1 + mote.layer * 1.4;
    ctx.fillRect(x, y, grain, grain);
  }
  ctx.restore();
}

function drawSeabedCaustics(ctx: CanvasRenderingContext2D, artwork: HTMLImageElement, time: number, distance: number) {
  ctx.save();
  // Follow the exposed sand so the caustics move across the bed while the reef stays fixed.
  ctx.beginPath();
  ctx.moveTo(845, 687);
  ctx.quadraticCurveTo(1015, 670, 1134, 690);
  ctx.quadraticCurveTo(1170, 723, 1125, 772);
  ctx.quadraticCurveTo(1072, 819, 1051, 874);
  ctx.quadraticCurveTo(1028, 914, 1020, cavernHeight);
  ctx.lineTo(746, cavernHeight);
  ctx.quadraticCurveTo(723, 893, 694, 852);
  ctx.quadraticCurveTo(646, 814, 693, 785);
  ctx.quadraticCurveTo(729, 736, 845, 687);
  ctx.clip();
  ctx.globalAlpha = .80;
  drawSurfaceRefraction(ctx, artwork, 630, 674, 1176, cavernHeight, time * .65 + distance * .8, 29);
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'screen';
  const shimmer = Math.sin(time * .76);
  halo(ctx, 876 + shimmer * 98, 815 + Math.sin(time * .51) * 46, 141, 32, '59,194,219', .14);
  halo(ctx, 959 - shimmer * 66, 761 + Math.cos(time * .42) * 35, 94, 24, '67,199,220', .08);
  ctx.restore();
}

export function createAbyssLife() {
  const koi = createKoiMesh('abyss');
  const raster = createSoftwareKoi(koi.root);
  let distance = 0;
  let pitch = .28;
  let yaw = 0;

  function drawFish(
    ctx: CanvasRenderingContext2D, time: number, delta: number,
    x: number, y: number, size: number, heading: number, effort: number, light: number,
  ) {
    const ease = delta > 0 ? 1 - Math.exp(-delta * 5) : 1;
    pitch += (heading - pitch) * ease;
    yaw += (Math.sin(time * .57 + .4) * .31 - yaw) * ease;
    koi.root.position.set(x, -y, 37 + Math.sin(time * .46) * 18);
    koi.root.rotation.set(Math.sin(time * .83) * .12, yaw, pitch, 'ZXY');
    koi.root.scale.setScalar(size / 3.45);
    koi.animate(time, effort, delta);
    raster.draw(ctx, x, y, .51, light);
  }

  function drawCavern(ctx: CanvasRenderingContext2D, time: number, delta: number, level: number, elapsed: number, reaction: number, artwork?: HTMLImageElement) {
    const ascent = smooth(0, portalCrossedAt, elapsed);
    const strength = (1 - level * .76) * (1 - ascent);
    distance += delta * (.018 + strength * .149);
    if (artwork) drawSeabedCaustics(ctx, artwork, time, distance);
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    halo(ctx, 932 + Math.sin(time * .19) * 26, 239, 267, 399, '62,204,226', .09 + level * .10);
    halo(ctx, cavernOpening.x, cavernOpening.y, 198, 182, '91,233,240', ascent * .28);
    for (const [index, [x, y, size, color]] of reef.entries()) {
      halo(ctx, x, y, size, size * .61, color, .06 + .09 * Math.sin(time * (.43 + index * .11) + index) ** 2);
    }
    ctx.restore();
    drawCurrent(ctx, time, distance, strength);
    for (const jelly of jellies) drawJelly(ctx, jelly, time);

    const push = Math.sin(time * 1.49 + Math.sin(time * .31) * .27);
    const height = smooth(0, 1, level);
    const idleX = 835 + height * 92 + Math.sin(time * .69) * (18 + level * 11) + reaction * 17;
    const idleY = 685 - height * 368 + push * (5 + strength * 13) - reaction * 15;
    const x = idleX + (cavernOpening.x - idleX) * ascent + Math.sin(ascent * Math.PI) * 28;
    const y = idleY + (cavernOpening.y - idleY) * ascent - 137 * smooth(portalCrossedAt - .12, surfaceVisibleAt, elapsed);
    const size = 185 - height * 19 - ascent * 52;
    const heading = .28 + strength * .12 - push * strength * .11 + reaction * .14 + ascent * 1.12;

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    halo(ctx, x, y, size * .67, size * .36, '88,198,255', .14 + level * .06);
    ctx.restore();
    drawFish(ctx, time, delta, x, y, size, heading, .24 + strength * .42 + reaction * .21, .45 + level * .25);
  }

  function drawSurface(ctx: CanvasRenderingContext2D, time: number, delta: number, elapsed: number) {
    const jump = Math.min(1, Math.max(0, (elapsed - surfaceVisibleAt) / (surfaceLandsAt - surfaceVisibleAt)));
    const swimming = smooth(surfaceLandsAt, surfaceLandsAt + .8, elapsed);
    const waterY = 671;
    const x = 823 + jump * 142 + swimming * (12 + Math.sin(time * .53) * 19);
    const y = waterY + 23 - 113 * Math.sin(Math.PI * jump) + swimming * (5 + 4 * Math.sin(time * 1.1));
    drawRipples(ctx, 823, waterY, elapsed - surfaceVisibleAt);
    drawRipples(ctx, 965, waterY, elapsed - surfaceLandsAt);
    if (jump === 1) drawWake(ctx, x, waterY + 5, time);
    ctx.save();
    ctx.globalAlpha *= 1 - smooth(waterY - 12, waterY + 24, y) * .52;
    const tilt = jump < 1 ? .81 - jump * 1.60 : -.08;
    drawFish(ctx, time, delta, x, y, 158 - swimming * 15, tilt, .41 - swimming * .15, .85);
    ctx.restore();
  }
  return {drawCavern, drawSurface, dispose: koi.dispose};
}

function drawRipples(ctx: CanvasRenderingContext2D, x: number, y: number, age: number) {
  if (age < 0 || age > 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let index = 0; index < 3; index++) {
    const wave = (age - index * .115) / 1.6;
    if (wave < 0 || wave >= 1) continue;
    const spread = 9 + 128 * smooth(0, 1, wave);
    ctx.beginPath();
    ctx.ellipse(x, y, spread, spread * .16, 0, 0, TAU);
    ctx.lineWidth = 1.5 * (1 - wave * .6);
    ctx.strokeStyle = `rgba(179,234,245,${(1 - wave) * .58})`;
    ctx.stroke();
  }
  ctx.restore();
}

function drawWake(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const spread = 38 + Math.sin(time * 1.2) * 8;
  ctx.save();
  ctx.strokeStyle = 'rgba(159,225,238,.35)';
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.moveTo(x + 10, y);
  ctx.quadraticCurveTo(x - 19, y + 3, x - spread, y + 10);
  ctx.moveTo(x + 10, y);
  ctx.quadraticCurveTo(x - 19, y - 4, x - spread, y - 7);
  ctx.stroke();
  ctx.restore();
}
