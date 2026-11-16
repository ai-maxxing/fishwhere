import { halo, reactor } from './reactor-environment';

export function drawReleasePulse(ctx: CanvasRenderingContext2D, discharge: number) {
  if (discharge <= 0) return;
  const {x, y} = reactor;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  halo(ctx, x, y, 205, 185, '119,111,255', discharge * .33);
  halo(ctx, x, y, 86, 94, '191,144,252', discharge * .56);
  halo(ctx, x, y, 26, 28, '218,215,255', discharge * .52);
  ctx.restore();
}
