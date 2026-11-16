import { wrap } from './reactor-environment';

const releasePoints = [
  { wide: [.65, .23], tall: [.50, .24], period: 17, phase: 3.0 },
  { wide: [.79, .26], tall: [.69, .27], period: 21, phase: 7.4 },
  { wide: [.70, .19], tall: [.56, .20], period: 19, phase: 11.7 },
  { wide: [.89, .18], tall: [.82, .21], period: 24, phase: 18.2 },
] as const;

export function drawPetals(ctx: CanvasRenderingContext2D, width: number, height: number, time: number) {
  for (const [index, {wide, tall, period, phase}] of releasePoints.entries()) {
    const age = wrap((time + phase) / period) * period;
    const duration = 8.5 + index * .45;
    if (age >= duration) continue;
    const [branchX, branchY] = height > width ? tall : wide;
    const flutter = age * (1.25 + index * .12) + index * .8;
    const drift = Math.sin(flutter) - Math.sin(index * .8);
    const x = branchX * width - age * (9 + index * 1.1) + drift * (4 + index);
    const y = branchY * height + age * (19 + index * 1.5) + 2.2 * (1 - Math.cos(age * 1.8));
    const size = 3.2 + index * .43;

    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-.32 + Math.sin(flutter * .56) * .62);
    ctx.scale(1, .52 + .48 * Math.abs(Math.cos(flutter)));
    ctx.globalAlpha = .86 * Math.min(1, (duration - age) / 1.25);
    ctx.beginPath();
    ctx.moveTo(-size, .3);
    ctx.bezierCurveTo(-size * .42, -size * .8, size * .55, -size * .91, size * .85, -size * .35);
    ctx.quadraticCurveTo(size * .94, -size * .15, size * .72, 0);
    ctx.quadraticCurveTo(size * 1.06, size * .21, size * .79, size * .41);
    ctx.bezierCurveTo(size * .46, size * .69, -size * .35, size * .52, -size, .3);
    ctx.fillStyle = index % 2 ? '#efb8bd' : '#f6d0cf';
    ctx.fill();
    ctx.restore();
  }
}
