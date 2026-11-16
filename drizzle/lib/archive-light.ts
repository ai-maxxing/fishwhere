import { halo, smooth, wrap } from './reactor-environment';
import type { ArchiveLayout } from './archive-layout';

const TAU = Math.PI * 2;
const covers = ['#48362e', '#493b30', '#552e30', '#293c36'];

export function drawWaterMotes(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number) {
  const {width, height, lamps} = layout;
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 58; i++) {
    const phase = wrap(i * .618 + time * (.007 + wrap(i * .387) * .013));
    const x = width * wrap(i * .719 + time * .003) + 9 * Math.sin(time * .32 + i * 2);
    const y = height * (1 - phase);
    const size = .38 + wrap(i * .43) * 1.33;
    const opacity = Math.sin(phase * Math.PI) * (.13 + wrap(i * .37) * .34);
    ctx.fillStyle = `rgba(150,178,188,${opacity})`;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, TAU);
    ctx.fill();
  }
  for (const [index, [x, y]] of lamps.entries()) {
    for (let i = 0; i < 7; i++) {
      const seed = index * 4 + i;
      const drift = wrap(i * .381 + index * .18 + time * (.018 + i * .001));
      const falloff = Math.sin(drift * Math.PI);
      ctx.fillStyle = `rgba(236,176,111,${falloff * (.14 + i * .032)})`;
      ctx.beginPath();
      ctx.arc(x + Math.sin(seed * 2.39 + time * .34) * (9 + i * 4),
        y + 49 - drift * 101, .62 + i % 3 * .29, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function turnPages(ctx: CanvasRenderingContext2D, width: number, height: number, time: number) {
  const open = Math.sin(time * Math.PI);
  const middle = width * .10, edge = width * (.44 + .28 * open);
  ctx.fillStyle = '#372820';
  ctx.beginPath();
  ctx.ellipse(0, 2, width * .62, height * .47, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#af966f';
  ctx.beginPath();
  ctx.moveTo(0, -height * .44);
  ctx.quadraticCurveTo(-middle, -height * .56, -edge, -height * .41);
  ctx.lineTo(-edge, height * .36);
  ctx.quadraticCurveTo(-middle, height * .23, 0, height * .40);
  ctx.quadraticCurveTo(middle, height * .23, edge, height * .36);
  ctx.lineTo(edge, -height * .41);
  ctx.quadraticCurveTo(middle, -height * .56, 0, -height * .44);
  ctx.fill();

  const leaf = width * Math.cos(time * Math.PI) * .64;
  ctx.fillStyle = '#d5bb90';
  ctx.beginPath();
  ctx.moveTo(0, -height * .44);
  ctx.quadraticCurveTo(leaf * .47, -height * (.45 + open * .35), leaf, -height * .39);
  ctx.lineTo(leaf, height * (.36 - open * .25));
  ctx.quadraticCurveTo(leaf * .48, height * (.28 - open * .43), 0, height * .40);
  ctx.fill();
  ctx.strokeStyle = '#5e4935ad';
  ctx.lineWidth = .65;
  for (let line = 0; line < 4; line++) {
    const y = height * (-.27 + line * .15);
    ctx.beginPath();
    ctx.moveTo(-edge * .80, y);
    ctx.quadraticCurveTo(-middle, y - height * .08, -width * .08, y + height * .008);
    ctx.stroke();
  }
}

export function drawBooks(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number, progress: number) {
  for (const [index, [x, y, size]] of layout.books.entries()) {
    const phase = time * (.19 + index * .043) + index * 2.1;
    const turn = Math.sin(phase * .66) * .30 + index * .83;
    const perspective = .62 + .35 * Math.abs(Math.cos(phase + index));
    const width = size * perspective;
    const height = size * .73;
    const pageCycle = wrap(time / (14 + index * 2.17) + index * .327);
    ctx.save();
    ctx.translate(x + Math.sin(phase) * (11 + progress * 9), y + Math.cos(phase * .78) * 11);
    ctx.rotate(turn);
    ctx.globalAlpha = .74;
    if (pageCycle > .70 && pageCycle < .92 && index < 4) {
      turnPages(ctx, width, height, smooth(.70, .92, pageCycle));
    } else {
      ctx.fillStyle = '#251e1c';
      ctx.fillRect(-width / 2, -height / 2 + 3.2, width, height);
      ctx.fillStyle = '#a8916c';
      ctx.fillRect(-width / 2 + 3, -height / 2 + 2, width - 5, height);
      ctx.fillStyle = covers[index % covers.length];
      ctx.beginPath();
      ctx.roundRect(-width / 2, -height / 2, width, height, 1.5);
      ctx.fill();
      ctx.strokeStyle = '#b3976e75';
      ctx.lineWidth = .8;
      ctx.strokeRect(-width / 2 + 4, -height / 2 + 3, Math.max(1, width - 8), height - 6);
      ctx.beginPath();
      ctx.moveTo(-width / 2 + 3, -height / 2 + 1);
      ctx.lineTo(-width / 2 + 3, height / 2 - 1);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function drawArchiveLights(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number, progress: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  layout.lamps.forEach(([x, y], index) => {
    const flutter = Math.sin(time * (1.35 + index * .39) + index) * .042 + Math.sin(time * 3.81 + index * 1.6) * .019;
    halo(ctx, x, y + 5, 56 + index * 2, 77, '226,134,50', .25 + flutter + progress * .037);
    halo(ctx, x, y, 15, 24, '248,193,105', .33 + flutter);
  });
  ctx.restore();
}
