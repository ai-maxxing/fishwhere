import { halo, smooth, wrap } from './reactor-environment';
import type { ArchiveLayout } from './archive-layout';

const TAU = Math.PI * 2;

export function archiveFloorPath(layout: ArchiveLayout) {
  // Follow the fixed feet, alcove plinths, and corridor walls in artwork coordinates.
  const [start, ...edge] = layout.floorEdge;
  const floor = new Path2D();
  floor.moveTo(...start);
  for (const [x, y] of edge) floor.lineTo(x, y);
  floor.lineTo(layout.width, layout.height);
  floor.lineTo(0, layout.height);
  floor.closePath();
  return floor;
}

export function drawCorridorCurrent(ctx: CanvasRenderingContext2D, floor: HTMLCanvasElement,
  layout: ArchiveLayout, time: number,
) {
  const [farLeft, farRight, farY, nearLeft, nearRight, nearY] = layout.corridor;
  const span = nearY - farY;
  const farWidth = farRight - farLeft;
  const nearWidth = nearRight - nearLeft;
  const flow = time * 1.28;
  const strips = 32;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(farLeft, farY);
  ctx.lineTo(farRight, farY);
  ctx.lineTo(nearRight, nearY);
  ctx.lineTo(nearLeft, nearY);
  ctx.closePath();
  ctx.clip();

  // Warp the existing floor reflections. Keep the stone and wooden walls fixed.
  for (let i = 0; i < strips; i++) {
    const depth = (i + .5) / strips;
    const y = farY + i * span / strips;
    const height = span / strips;
    const left = farLeft + depth * (nearLeft - farLeft);
    const width = farWidth + depth * (nearWidth - farWidth);
    const edge = width * .095;
    const displacement = Math.sin(depth * 31 - flow * 3.15) + .51 * Math.sin(depth * 16 + flow * 1.4);
    const slip = displacement * (2 + depth * 8.2);
    const rise = Math.sin(depth * 24 - flow * 2.5) * (1 + depth * 2.3);
    ctx.globalAlpha = .72 * smooth(0, .18, depth) * (1 - smooth(.61, 1, depth));
    ctx.drawImage(floor, left + edge + slip, y + rise, width - edge * 2, height,
      left + edge, y, width - edge * 2, height + .28);
  }
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'screen';

  // The crests widen and accelerate as they travel out of the narrow passage.
  for (let i = 0; i < 11; i++) {
    const cycle = wrap(i * .618 + flow * (.17 + (i % 3) * .023));
    const depth = cycle ** 1.57;
    const glimmer = smooth(.025, .24, cycle) * (1 - smooth(.70, 1, cycle));
    const left = farLeft + depth * (nearLeft - farLeft);
    const width = farWidth + depth * (nearWidth - farWidth);
    const spread = width * (.13 + wrap(i * .452) * .24);
    const position = .27 + wrap(i * .352) * .46 + Math.sin(flow * .7 + i * 2) * .085;
    const x = left + width * position;
    const y = farY + span * depth;
    const bend = Math.sin(flow * 1.4 + i * 1.81);
    const copper = i % 3 === 1;
    halo(ctx, x, y, spread * 1.28, 2.5 + depth * 6, copper ? '192,152,91' : '82,161,175', .55 * glimmer);
    halo(ctx, x - spread * .16, y - .6, spread * .82, 1.25 + depth * 1.75,
      copper ? '229,181,117' : '130,198,197', .55 * glimmer);
    ctx.globalAlpha = glimmer * .31;
    ctx.strokeStyle = copper ? '#d4a975' : '#8ac8ce';
    ctx.lineWidth = .75 + depth * .68;
    ctx.beginPath();
    ctx.moveTo(x - spread, y + bend * 2);
    ctx.bezierCurveTo(x - spread * .56, y - 2, x + spread * .25, y + bend * 3, x + spread * .53, y - bend);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function drawWaterCurrents(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number) {
  const {width, waterline, waterBottom} = layout;
  const length = waterBottom - waterline;
  const drift = time * 1.18;
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, waterline, width, length);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';

  // Broken lantern and arch reflections gather into ridges and travel toward the foreground.
  for (let i = 0; i < 35; i++) {
    const roll = wrap(i * .618 + drift * (.074 + wrap(i * .179) * .081));
    const depth = roll ** 1.35;
    const spread = .41 + depth * .77;
    const x = width * wrap(i * .347 + drift * (.007 + i % 4 * .003));
    const y = waterline + depth * length + Math.sin(x / width * 8.2 + drift * .84 + i * 2) * (2 + depth * 9);
    const radius = width * (.016 + wrap(i * .413) * .036) * spread;
    const amplitude = 2.3 + depth * 5.7;
    const opacity = smooth(.035, .22, roll) * (1 - smooth(.76, 1, roll)) * (.58 + .42 * Math.sin(drift * .9 + i) ** 2);
    const copper = x < width * .44;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.09 + Math.sin(i * 2.83 + drift * .8) * .13);
    halo(ctx, 0, 0, radius * 1.34, amplitude * 1.62, copper ? '219,150,77' : '99,172,175', .31 * opacity);
    halo(ctx, radius * .19, -amplitude * .20, radius * .77, amplitude * .56,
      copper ? '240,174,98' : '133,200,190', .26 * opacity);
    ctx.restore();
  }

  // Wider banks of reflected color move more slowly than the small surface ripples.
  for (const [x, y, spread, color, phase] of [
    [.34, .47, .16, '232,134,51', .1],
    [.69, .67, .23, '60,144,166', 2.7],
    [.77, .28, .14, '93,146,165', 4.2],
  ] as const) {
    const shift = Math.sin(drift * .82 + phase);
    halo(ctx, width * (x + shift * .033), waterline + length * (y + shift * .085),
      width * spread, 15 + length * .06, color, .09 + (shift + 1) * .047);
  }
  ctx.restore();
}

function bookShape(ctx: CanvasRenderingContext2D, size: number) {
  const half = size * .52;
  const depth = size * .20;
  const thickness = size * .13;
  // The page block sits across the waterline. Show the cover in perspective and a wet edge below it.
  ctx.fillStyle = '#20191a';
  ctx.beginPath();
  ctx.moveTo(-half, -depth);
  ctx.lineTo(half * .73, -depth - 2);
  ctx.lineTo(half + 1, depth * .79);
  ctx.lineTo(half + 1, depth + thickness);
  ctx.lineTo(-half * .73, depth + thickness);
  ctx.closePath();
  ctx.fill();
  const pages = ctx.createLinearGradient(0, depth * .6, 0, depth + thickness);
  pages.addColorStop(0, '#ad9270');
  pages.addColorStop(.46, '#968265');
  pages.addColorStop(1, '#4b615d');
  ctx.fillStyle = pages;
  ctx.beginPath();
  ctx.moveTo(-half * .75, depth * .63);
  ctx.lineTo(half - 1, depth * .68);
  ctx.lineTo(half, depth + thickness * .64);
  ctx.lineTo(-half * .72, depth + thickness * .81);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3327209e';
  ctx.lineWidth = .65;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-half * .72, depth + i * 1.1);
    ctx.lineTo(half - 2, depth - .7 + i * 1.1);
    ctx.stroke();
  }

  const leather = ctx.createLinearGradient(-half, -depth, half, depth);
  leather.addColorStop(0, '#3b241e');
  leather.addColorStop(.38, '#644333');
  leather.addColorStop(.76, '#503027');
  leather.addColorStop(1, '#352323');
  ctx.fillStyle = leather;
  ctx.strokeStyle = '#be956e95';
  ctx.lineWidth = .8;
  ctx.beginPath();
  ctx.moveTo(-half, -depth);
  ctx.lineTo(half * .72, -depth - 2);
  ctx.lineTo(half + .4, depth * .70);
  ctx.lineTo(-half * .74, depth * .75);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#bf9b6976';
  ctx.beginPath();
  ctx.moveTo(-half * .72, -depth * .75);
  ctx.lineTo(half * .61, -depth * .83);
  ctx.lineTo(half * .76, depth * .42);
  ctx.lineTo(-half * .58, depth * .46);
  ctx.closePath();
  ctx.stroke();
}

export function drawFloatingBooks(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number) {
  for (const [index, [baseX, baseY, size]] of layout.floatingBooks.entries()) {
    const phase = index * 2.63;
    const x = baseX + Math.sin(time * .48 + phase) * size * .47;
    const y = baseY + Math.cos(time * .63 + phase) * 4.5;
    const pitch = -.19 + Math.sin(time * 1.36 + phase) * .091;
    const bob = Math.sin(time * 1.73 + phase) * 2.4;
    const width = size * (1 + Math.sin(time * .63 + phase) * .062);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pitch * .55);

    ctx.globalCompositeOperation = 'multiply';
    halo(ctx, 0, size * .16, size * .69, size * .27, '29,37,34', .72);
    ctx.globalCompositeOperation = 'source-over';

    // Soft, broken ripples lead and trail the moving book in the same surface plane.
    for (let ring = 0; ring < 3; ring++) {
      const progress = wrap(time * .55 + ring / 3 + phase);
      const radius = size * (.43 + progress * .95);
      const fade = smooth(0, .18, progress) * (1 - smooth(.38, 1, progress));
      const center = -progress * 8 * Math.cos(time * .48 + phase);
      ctx.globalAlpha = fade;
      ctx.strokeStyle = '#253b3b9e';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(center, 2.2, radius, radius * .30, 0, -.22, 2.76);
      ctx.stroke();
      ctx.strokeStyle = '#89aaa886';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(center, .7, radius, radius * .30, 0, .09, 1.31);
      ctx.moveTo(center + radius * Math.cos(2.16), .7 + radius * .30 * Math.sin(2.16));
      ctx.ellipse(center, .7, radius, radius * .30, 0, 2.16, 3.47);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // A dark, broken reflection remains attached to the floating object through every bob.
    ctx.save();
    ctx.translate(1.3, size * .24);
    ctx.scale(1, -.62);
    ctx.globalAlpha = .24;
    ctx.filter = 'blur(1px)';
    bookShape(ctx, width * .93);
    ctx.restore();

    ctx.translate(0, bob * .64);
    ctx.rotate(pitch * .45);
    ctx.scale(1, 1 + Math.sin(time * 1.73 + phase) * .13);
    bookShape(ctx, width);
    ctx.strokeStyle = '#7baba878';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, size * .20, size * .57, size * .085, 0, .09, Math.PI - .13);
    ctx.stroke();
    ctx.restore();
  }
}
