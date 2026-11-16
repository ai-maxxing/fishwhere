import { smooth, wrap } from './reactor-environment';
import { drawSurfaceRefraction } from './water-surface';
import type { Point, Waterfall } from './zen-layout';

const TAU = Math.PI * 2;

export function outline(points: readonly Point[]) {
  const path = new Path2D();
  path.moveTo(...points[0]);
  for (const point of points.slice(1)) path.lineTo(...point);
  path.closePath();
  return path;
}

export function refractPool(ctx: CanvasRenderingContext2D, image: HTMLImageElement, path: Path2D,
  top: number, bottom: number, time: number, amplitude: number,
) {
  ctx.save();
  ctx.clip(path);
  ctx.globalAlpha = .75;
  drawSurfaceRefraction(ctx, image, 0, top, image.naturalWidth, bottom, time, amplitude);
  ctx.restore();
}

export function drawCascade(
  ctx: CanvasRenderingContext2D, [left, top, right, bottom]: Waterfall, time: number, flow: number,
) {
  const height = bottom - top;
  const width = right - left;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = 0; i < 24; i++) {
    const spread = wrap(i * .618);
    const age = wrap(i * .382 + time * (.49 + wrap(i * .183) * .61) * (.53 + flow * .88));
    const depth = age ** 1.46;
    const previous = Math.max(0, depth - (.08 + wrap(i * .238) * .22));
    const start = left + spread * width * .84;
    const bend = (right > 500 ? -1 : 1) * (4 + spread * width * .13);
    const lip = top + spread * height * .16;
    const fall = height - (lip - top);
    const glint = Math.sin(age * Math.PI) * (.12 + flow * .38) * (.45 + wrap(i * .531) * .55);
    ctx.beginPath();
    ctx.moveTo(start + previous * bend, lip + previous * fall);
    ctx.quadraticCurveTo(start + depth * bend * .36, lip + (previous + depth) * fall / 2,
      start + depth * bend, lip + depth * fall);
    ctx.lineWidth = .7 + wrap(i * .29) * 2;
    ctx.strokeStyle = `rgba(225,240,220,${glint})`;
    ctx.stroke();
  }
  ctx.restore();
  ripples(ctx, left + width * .48, bottom - 1, time, width * .63, .14 + flow * .21);
}

export function ripples(ctx: CanvasRenderingContext2D, x: number, y: number, time: number, radius: number, opacity: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 4; i++) {
    const age = wrap(time * .49 + i / 4);
    const size = 5 + age * radius;
    ctx.beginPath();
    ctx.ellipse(x, y + age * 3.6, size, size * .23, -.04, .10 + i % 2 * .30, TAU - .33);
    ctx.lineWidth = .66 + (1 - age) * .78;
    ctx.strokeStyle = `rgba(211,234,213,${Math.sin(age * Math.PI) * opacity})`;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawSluice(
  ctx: CanvasRenderingContext2D, [left, right, height]: readonly [Point, Point, number], opening: number,
) {
  const [x, y] = left;
  const width = right[0] - x;
  const slope = (right[1] - y) / width;
  const drawBamboo = (x: number, y: number, w: number, h: number) => {
    const bamboo = ctx.createLinearGradient(x, 0, x + w, 0);
    bamboo.addColorStop(0, '#4a3a20');
    bamboo.addColorStop(.28, '#a28a4d');
    bamboo.addColorStop(.53, '#c5ab6b');
    bamboo.addColorStop(.76, '#8b7942');
    bamboo.addColorStop(1, '#594626');
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(w, h) * .29);
    ctx.fillStyle = bamboo;
    ctx.fill();
    ctx.fillStyle = '#5b4825be';
    ctx.fillRect(x + 1, y + h * .42, w - 2, 1.8);
  };

  ctx.save();
  ctx.fillStyle = '#14231940';
  ctx.beginPath();
  ctx.ellipse(x + width * .45, y + slope * width * .45 + 4, width * .56, 7, Math.atan(slope), 0, TAU);
  ctx.fill();
  const raised = opening * (height - 7);
  for (let i = 0; i < 10; i++) {
    const offset = 5 + (width - 10) * i / 10;
    const bottom = y + slope * offset - raised;
    drawBamboo(x + offset, bottom - height * .75, (width - 9) / 10, height * .75);
  }
  ctx.save();
  ctx.transform(1, slope, 0, 1, x, y);
  for (const offset of [-height * .63, -height * .12]) {
    const gradient = ctx.createLinearGradient(0, offset - raised, 0, offset - raised + 6);
    gradient.addColorStop(0, '#d3ba78');
    gradient.addColorStop(.48, '#9d8144');
    gradient.addColorStop(1, '#5b4424');
    ctx.fillStyle = gradient;
    ctx.fillRect(3, offset - raised, width - 7, 5);
  }
  ctx.restore();
  for (const [postX, postY] of [left, right]) {
    drawBamboo(postX - 4.5, postY - height * 1.50, 9, height * 1.58);
    for (let cord = 0; cord < 3; cord++) {
      ctx.fillStyle = cord % 2 ? '#bba57b' : '#5c472a';
      ctx.fillRect(postX - 5, postY - height * 1.37 + cord * 2, 10, 1.45);
    }
  }
  ctx.restore();
}

export function drawChannelFlow(
  ctx: CanvasRenderingContext2D, path: Path2D, point: (t: number) => Point, time: number, strength: number,
) {
  ctx.save();
  ctx.clip(path);
  ctx.globalCompositeOperation = 'screen';
  ctx.lineCap = 'round';
  for (let i = 0; i < 32; i++) {
    const phase = wrap(i * .618 + time * (.28 + strength * .45) * (.73 + wrap(i * .285) * .64));
    const t = .16 + phase * .30;
    const [x, y] = point(t);
    const [px, py] = point(Math.max(.14, t - .014 - wrap(i * .72) * .021));
    const side = (wrap(i * .43) * 2 - 1) * (16 + strength * 11);
    const opacity = Math.sin(phase * Math.PI) * (.10 + strength * .33) * (.41 + wrap(i * .51) * .59);
    ctx.beginPath();
    ctx.moveTo(px + side, py - side * .59);
    ctx.quadraticCurveTo((px + x) * .5 + side - 1.5, (py + y) * .5 - side * .59 - 1.2, x + side, y - side * .59);
    ctx.strokeStyle = `rgba(224,237,213,${opacity})`;
    ctx.lineWidth = .55 + wrap(i * .732) * 2.2;
    ctx.stroke();
  }
  ctx.restore();
}
