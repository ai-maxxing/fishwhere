import { halo, smooth, wrap } from './reactor-environment';
import type { DreamcoreLayout, Point } from './dreamcore-layout';

const TAU = Math.PI * 2;
let waterTexture: ImageData | undefined;
let waterSheet: {canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; pixels: ImageData} | undefined;

function flowingTexture() {
  if (waterTexture) return waterTexture;
  const canvas = document.createElement('canvas');
  const width = 80, height = 256;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const pixels = ctx.createImageData(width, height);
  for (let y = 0; y < height; y++) {
    const turn = y / height * TAU;
    for (let x = 0; x < width; x++) {
      const u = x / width;
      const skew = u + .041 * Math.sin(turn * 3 + u * 15) + .022 * Math.cos(turn * 7 - u * 22);
      const cloud = .52 + .19 * Math.sin(skew * 40 + Math.sin(turn * 2))
        + .13 * Math.sin(skew * 83 - turn * 3) + .11 * Math.cos(skew * 169 + turn * 7);
      const foam = Math.max(0, Math.sin(skew * 89 + turn * 11) * Math.sin(skew * 145 - turn * 8));
      const shape = smooth(.01, .25, u) * (1 - smooth(.69, .99, u));
      const index = (y * width + x) * 4;
      pixels.data[index] = 118 + 132 * cloud + 36 * foam;
      pixels.data[index + 1] = 172 + 86 * cloud + 27 * foam;
      pixels.data[index + 2] = 219 + 36 * cloud;
      pixels.data[index + 3] = shape * (26 + 151 * cloud + 69 * foam);
    }
  }
  waterTexture = pixels;
  return pixels;
}

export function waterfallPoint(layout: DreamcoreLayout, depth: number): Point {
  const [gx, gy] = layout.outlet;
  const [lx, ly] = layout.landing;
  return [gx + (lx - gx) * depth + Math.sin(depth * TAU) * 7, gy + (ly - gy) * depth];
}

export function drawWaterfall(
  ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, time: number, tail: number, reach: number, strength: number,
) {
  if (reach <= tail || strength <= 0) return;
  const [gx, gy] = layout.outlet;
  const [lx, ly] = layout.landing;
  const span = ly - gy;
  const xAt = (depth: number, lane: number) => {
    const [x] = waterfallPoint(layout, depth);
    const neck = .71 + .29 * smooth(0, .20, depth);
    const spread = (layout.gateWidth * .36 + depth * 19) * (.56 + strength * .44) * neck;
    return x + lane * spread * (1 + Math.sin(depth * 23 - time * 2.4 + lane * 4) * .13);
  };
  const segments = 28;
  const curtain = new Path2D();
  const length = reach - tail;
  curtain.moveTo(xAt(tail, -1), gy + tail * span);
  for (let i = 1; i <= segments; i++) {
    const d = tail + length * i / segments;
    curtain.lineTo(xAt(d, -1), gy + d * span);
  }
  for (let i = segments; i >= 0; i--) {
    const d = tail + length * i / segments;
    curtain.lineTo(xAt(d, 1), gy + d * span);
  }
  curtain.closePath();

  ctx.save();
  ctx.clip(curtain);
  const texture = flowingTexture();
  if (!waterSheet) {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 320;
    const sheetContext = canvas.getContext('2d')!;
    waterSheet = {canvas, ctx: sheetContext, pixels: sheetContext.createImageData(canvas.width, canvas.height)};
  }
  const {canvas: sheet, ctx: sheetContext, pixels} = waterSheet;
  const left = Math.min(gx, lx) - 66;
  const width = Math.abs(lx - gx) + 132;
  const texel = texture.data;
  const band = texture.width * 4;
  const rgba = pixels.data;
  rgba.fill(0);
  // Warp a small repeating flow texture into the curtain, then composite it once.
  for (let row = 0; row < pixels.height; row++) {
    const depth = tail + (row + .5) / pixels.height * length;
    const x1 = xAt(depth, -1), x2 = xAt(depth, 1);
    const begin = Math.max(0, Math.floor((x1 - left) / width * pixels.width));
    const end = Math.min(pixels.width, Math.ceil((x2 - left) / width * pixels.width));
    const travel = Math.sqrt(depth + .075);
    const a = Math.floor(wrap(travel * 2.2 - time * .78) * texture.height) * band;
    const b = Math.floor(wrap(travel * 3.14 - time * 1.17) * texture.height) * band;
    const opacity = smooth(tail, tail + Math.min(.065, length * .23), depth) *
      (1 - smooth(reach * (reach > .97 ? .955 : .70), reach, depth));
    for (let col = begin; col < end; col++) {
      const u = ((col + .5) / pixels.width * width + left - x1) / (x2 - x1);
      const first = a + Math.min(texture.width - 1, Math.max(0, Math.floor(u * texture.width))) * 4;
      const second = b + Math.min(texture.width - 1, Math.max(0, Math.floor((1 - u) * texture.width))) * 4;
      const index = (row * pixels.width + col) * 4;
      rgba[index] = texel[first] * .62 + texel[second] * .38;
      rgba[index + 1] = texel[first + 1] * .62 + texel[second + 1] * .38;
      rgba[index + 2] = texel[first + 2] * .62 + texel[second + 2] * .38;
      rgba[index + 3] = (texel[first + 3] * .95 + texel[second + 3] * .48) * opacity;
    }
  }
  sheetContext.putImageData(pixels, 0, 0);
  ctx.globalAlpha = strength;
  ctx.drawImage(sheet, left, gy + tail * span, width, span * length);

  ctx.globalAlpha = .84 * strength;
  ctx.lineCap = 'round';
  // Advect highlights down an irregular, widening sheet. Their speed increases as they fall.
  for (let index = 0; index < 74; index++) {
    const age = wrap(index * .618 + time * (.30 + wrap(index * .29) * .34));
    const depth = age * (.42 + age * .58);
    if (depth <= tail || depth >= reach) continue;
    const streakStart = Math.max(tail, depth - (.024 + age * .086) * (.48 + wrap(index * .39)));
    const lane = (wrap(index * .71) * 2 - 1) * .97;
    const swing = Math.sin(time * 2.5 + depth * 17 + index) * (1.4 + depth * 4);
    const opacity = smooth(0, .13, age) * (1 - smooth(reach * .86, reach, depth));
    ctx.beginPath();
    ctx.moveTo(xAt(streakStart, lane) - swing, gy + streakStart * span);
    const middle = (depth + streakStart) / 2;
    ctx.quadraticCurveTo(xAt(middle, lane) + swing, gy + middle * span, xAt(depth, lane) + swing * .5, gy + depth * span);
    ctx.strokeStyle = `rgba(${index % 5 ? '219,247,255' : '87,137,196'},${opacity * (.10 + wrap(index * .44) * .32)})`;
    ctx.lineWidth = .60 + wrap(index * .23) ** 2 * 3.4;
    ctx.stroke();
  }
  ctx.restore();

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  if (tail < .06) halo(ctx, gx, gy + 17, 32, 38, '187,243,255', strength * .44 * (1 - tail / .06));
  for (let index = 0; index < 24; index++) {
    const phase = wrap(time * (.49 + index % 5 * .11) + index * .382);
    const start = wrap(index * .282) * .79;
    const depth = start + phase ** 2 * .28;
    if (depth < tail || depth > reach) continue;
    const side = index % 2 ? 1 : -1;
    const [center] = waterfallPoint(layout, depth);
    const x = center + side * (15 + phase ** 1.4 * (20 + wrap(index * .82) * 26));
    const y = gy + depth * span;
    ctx.beginPath();
    ctx.ellipse(x, y, 1 + (index % 4) * .39, 2 + phase * 3.8, side * -.08, 0, TAU);
    ctx.fillStyle = `rgba(208,243,255,${Math.sin(phase * Math.PI) * strength * .46})`;
    ctx.fill();
  }
  if (reach > .985) drawImpact(ctx, lx, ly, time, strength);
  ctx.restore();
}

function drawImpact(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, strength: number) {
  halo(ctx, x, y + 2, 98, 19, '187,239,255', (.54 + Math.sin(time * 4) * .11) * strength);
  for (let puff = 0; puff < 6; puff++) {
    const age = wrap(time * .84 + puff / 6);
    const side = puff % 2 ? 1 : -1;
    halo(ctx, x + side * age * 50, y - 8 - age * 27, 21 + age * 28, 9 + age * 13,
      '208,241,255', Math.sin(age * Math.PI) * .32 * strength);
  }
  for (let index = 0; index < 7; index++) {
    const age = wrap(time / 2.7 + index / 7);
    const radius = 14 + age * 111;
    ctx.beginPath();
    ctx.ellipse(x + Math.sin(index * 3) * 9, y + age * 12, radius, radius * .165, 0, .16 + index % 3 * .29, TAU - .38);
    ctx.strokeStyle = `rgba(193,232,251,${Math.sin(age * Math.PI) * strength * .43})`;
    ctx.lineWidth = 1 + (1 - age) * 1.6;
    ctx.stroke();
  }
  for (let index = 0; index < 24; index++) {
    const age = wrap(time * (.83 + index % 5 * .16) + index * .64);
    const spread = (wrap(index * .433) * 2 - 1) * (23 + age * 58);
    const rise = 15 + wrap(index * .792) * 38;
    const py = y - 4 * age * (1 - age) * rise;
    ctx.beginPath();
    ctx.ellipse(x + spread, py, 1 + (index % 4) * .5, 1 + (1 - age) * 2.2, spread * .02, 0, TAU);
    ctx.fillStyle = `rgba(211,244,255,${Math.sin(age * Math.PI) * strength * .72})`;
    ctx.fill();
  }
}

export function drawFishSplash(ctx: CanvasRenderingContext2D, landing: Point, age: number) {
  if (age < 0 || age >= 1.8) return;
  const [x, y] = landing;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const falloff = 1 - smooth(.15, 1.8, age);
  halo(ctx, x, y, 52 + age * 35, 18, '229,246,255', falloff * .60);
  for (let index = 0; index < 4; index++) {
    const arc = (age - index * .09) / 1.55;
    if (arc <= 0 || arc >= 1) continue;
    const radius = 8 + smooth(0, 1, arc) * 145;
    ctx.beginPath();
    ctx.ellipse(x, y + index * 3, radius, radius * .22, 0, 0, TAU);
    ctx.lineWidth = 1.8 - arc;
    ctx.strokeStyle = `rgba(215,240,255,${(1 - arc) * .66})`;
    ctx.stroke();
  }
  for (let index = 0; index < 16; index++) {
    const arc = age / (.48 + wrap(index * .47) * .49);
    if (arc >= 1) continue;
    const shift = (wrap(index * .391) * 2 - 1) * 91;
    const rise = 20 + wrap(index * .65) * 47;
    ctx.beginPath();
    ctx.ellipse(x + shift * arc, y - 4 * arc * (1 - arc) * rise, 1.4, 2.2, shift * .011, 0, TAU);
    ctx.fillStyle = `rgba(222,244,255,${Math.sin(arc * Math.PI) * .8})`;
    ctx.fill();
  }
  ctx.restore();
}
