import type { DreamcoreLayout, Point } from './dreamcore-layout';
import { halo, smooth, wrap } from './reactor-environment';


function cubic(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const s = 1 - t;
  const weights = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
  return [
    a[0] * weights[0] + b[0] * weights[1] + c[0] * weights[2] + d[0] * weights[3],
    a[1] * weights[0] + b[1] * weights[1] + c[1] * weights[2] + d[1] * weights[3],
  ];
}

export function inletPoint(layout: DreamcoreLayout, t: number): Point {
  const [x, y] = layout.orb;
  const [gx, gy] = layout.gate;
  const span = gx - x;
  return cubic([x + 25, y + 4], [x + span * .36, y + 102], [gx - span * .31, gy - 15], layout.gate, t);
}

export function outletPoint(layout: DreamcoreLayout, t: number): Point {
  const [gx, gy] = layout.gate;
  const [ex, ey] = layout.outlet;
  return cubic(layout.gate, [gx + 74, gy - 8], [ex - 1, ey - 71], layout.outlet, t);
}

export function drawGateStream(
  ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, time: number,
  inletReach: number, tail: number, outletReach: number, opacity: number, falling: number,
) {
  const start = layout.width > 1000 ? .117 : .185;
  const end = 1 + outletReach;
  const from = Math.max(start, tail);
  const to = inletReach < 1 ? inletReach : end;
  if (to - from < .012 || opacity < .01) return;

  function edge(t: number, side: number): Point {
    const [x, y] = t <= 1 ? inletPoint(layout, t) : outletPoint(layout, t - 1);
    const next = Math.min(2, t + .006);
    const prev = Math.max(0, t - .006);
    const [ax, ay] = prev <= 1 ? inletPoint(layout, prev) : outletPoint(layout, prev - 1);
    const [bx, by] = next <= 1 ? inletPoint(layout, next) : outletPoint(layout, next - 1);
    const length = Math.hypot(bx - ax, by - ay) || 1;
    const tip = 1 - smooth(to - .12, to, t) * (outletReach === 1 ? .12 : .85);
    const taper = tail > start ? smooth(from, from + .12, t) : 1;
    const merge = 1 - falling * smooth(1.78, 2, t) * .36;
    const width = (14 + 2 * Math.sin(t * 23 - time * 3.5 + side * 1.4)) * tip * taper * merge * side;
    return [x - (by - ay) / length * width, y + (bx - ax) / length * width];
  }

  const steps = Math.max(8, Math.ceil((to - from) * 42));
  const path = new Path2D();
  path.moveTo(...edge(from, -1));
  for (let i = 1; i <= steps; i++) path.lineTo(...edge(from + (to - from) * i / steps, -1));
  for (let i = steps; i >= 0; i--) path.lineTo(...edge(from + (to - from) * i / steps, 1));
  path.closePath();

  ctx.save();
  ctx.clip(path);
  const [x, y] = layout.orb;
  const [gx, gy] = layout.outlet;
  const wash = ctx.createLinearGradient(x, y, gx, gy);
  wash.addColorStop(0, '#bddfff96');
  wash.addColorStop(.40, '#9fdcf0c1');
  wash.addColorStop(.74, '#b9edffb7');
  wash.addColorStop(.91, '#d4f1ffcc');
  wash.addColorStop(1, falling > 0 ? '#d4f1ff87' : '#d4f1ffe3');
  ctx.globalAlpha = opacity * .85;
  ctx.fillStyle = wash;
  ctx.fill(path);
  ctx.lineCap = 'round';
  for (let i = 0; i < 43; i++) {
    const phase = wrap(i * .618 + time * (.27 + wrap(i * .41) * .19)) * end;
    const length = .04 + wrap(i * .38) * .125;
    const tip = Math.min(to, phase);
    const base = Math.max(from, phase - length);
    if (tip <= base) continue;
    const lane = wrap(i * .79) * 1.8 - .9;
    const center = (base + tip) / 2;
    ctx.beginPath();
    ctx.moveTo(...edge(base, lane));
    ctx.quadraticCurveTo(...edge(center, lane + .19 * Math.sin(phase * 19 + i)), ...edge(tip, lane - .09));
    ctx.strokeStyle = i % 4 ? '#edfaff9e' : '#527ac893';
    ctx.lineWidth = 1 + wrap(i * .43) * 2.4;
    ctx.stroke();
  }
  ctx.restore();

  if (outletReach >= .89) {
    const [exitX, exitY] = layout.outlet;
    halo(ctx, exitX, exitY, 25, 29, '189,234,252', opacity * smooth(.89, 1, outletReach) * (.32 + falling * .16));
  }
}

export function drawGateForeground(ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, sky: HTMLImageElement) {
  const [first, ...outline] = layout.foreground;
  const path = new Path2D();
  path.moveTo(...first);
  for (const point of outline) path.lineTo(...point);
  path.closePath();
  ctx.save();
  ctx.clip(path);
  ctx.drawImage(sky, 0, 0, layout.width, layout.height);
  ctx.restore();
}
