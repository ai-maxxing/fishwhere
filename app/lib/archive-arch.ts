import { halo } from './reactor-environment';
import type { ArchiveLayout } from './archive-layout';

function traceOpening(ctx: CanvasRenderingContext2D, layout: ArchiveLayout) {
  const [center, crown, half, spring, bottom] = layout.window;
  ctx.beginPath();
  ctx.moveTo(center - half, bottom);
  ctx.lineTo(center - half, spring);
  ctx.bezierCurveTo(center - half, crown + (spring - crown) * .42, center - half * .55, crown, center, crown);
  ctx.bezierCurveTo(center + half * .55, crown, center + half, crown + (spring - crown) * .42, center + half, spring);
  ctx.lineTo(center + half, bottom);
  ctx.closePath();
}

function silhouettes(ctx: CanvasRenderingContext2D, floor: number, center: number, half: number, span: number) {
  // Two ruined arcades, each with cut-out lancet windows and buttresses.
  for (const layer of [0, 1]) {
    const step = half * (layer === 0 ? .40 : .60);
    const x0 = center - half * (layer === 0 ? 1.2 : 1.09);
    const base = floor - span * (layer === 0 ? .095 : .018);
    ctx.fillStyle = layer === 0 ? '#172f45' : '#0c202d';
    ctx.globalAlpha = layer === 0 ? .38 : .62;
    ctx.beginPath();
    ctx.moveTo(x0, floor);
    ctx.lineTo(x0, base - span * .25);
    for (let bay = 0; bay < 6; bay++) {
      const x = x0 + bay * step;
      const peak = base - span * (.22 + Math.sin(bay * 2.73 + layer) * .058 + (bay === 2 ? .09 : 0));
      ctx.lineTo(x + step * .09, peak + span * .045);
      ctx.lineTo(x + step * .13, peak);
      ctx.lineTo(x + step * .20, peak + span * .06);
      ctx.lineTo(x + step * .74, peak + span * .086);
      ctx.lineTo(x + step * .84, peak + span * .019);
      ctx.lineTo(x + step, peak + span * .10);
    }
    ctx.lineTo(x0 + step * 6, floor);
    ctx.closePath();
    for (let bay = 0; bay < 6; bay++) {
      const x = x0 + (bay + .50) * step;
      const top = base - span * (.161 + Math.sin(bay * 2.73 + layer) * .050);
      const opening = step * .24;
      ctx.moveTo(x - opening, base - span * .027);
      ctx.lineTo(x - opening, top + span * .073);
      ctx.quadraticCurveTo(x - opening, top + span * .028, x, top);
      ctx.quadraticCurveTo(x + opening, top + span * .028, x + opening, top + span * .073);
      ctx.lineTo(x + opening, base - span * .027);
      ctx.closePath();
    }
    ctx.fill('evenodd');
  }
  ctx.globalAlpha = 1;
}

export function drawArchDepth(ctx: CanvasRenderingContext2D, layout: ArchiveLayout) {
  const [center, crown, half, , bottom] = layout.window;
  const span = bottom - crown;
  ctx.save();
  // Also temper the spill on the stone and ceiling. The existing highlights show through.
  const wash = ctx.createRadialGradient(center, crown, 0, center, crown, half * 2.25);
  wash.addColorStop(0, '#151b35a8');
  wash.addColorStop(.52, '#111c3069');
  wash.addColorStop(1, '#151b3500');
  ctx.fillStyle = wash;
  ctx.fillRect(center - half * 2.25, 0, half * 4.5, Math.min(layout.height, bottom + span * .24));

  const plate = document.createElement('canvas');
  plate.width = layout.width;
  plate.height = layout.height;
  const fog = plate.getContext('2d')!;
  const water = fog.createLinearGradient(0, crown, 0, bottom);
  water.addColorStop(0, '#24324cb3');
  water.addColorStop(.54, '#1a293e9d');
  water.addColorStop(.84, '#192b3ad1');
  water.addColorStop(1, '#132733c9');
  fog.fillStyle = water;
  fog.fillRect(center - half - 14, crown - 14, half * 2 + 28, span + 28);
  fog.filter = 'blur(2px)';
  silhouettes(fog, bottom + 11, center, half, span);
  fog.filter = 'none';
  const haze = fog.createLinearGradient(0, crown + span * .65, 0, bottom);
  haze.addColorStop(0, '#44607600');
  haze.addColorStop(.63, '#4d778342');
  haze.addColorStop(1, '#18393e34');
  fog.fillStyle = haze;
  fog.fillRect(center - half - 14, crown + span * .65, half * 2 + 28, span * .35 + 14);
  fog.globalCompositeOperation = 'destination-in';
  fog.filter = 'blur(6px)';
  fog.fillStyle = '#fff';
  traceOpening(fog, layout);
  fog.fill();
  ctx.drawImage(plate, 0, 0);
  ctx.restore();
}

export function drawArchLight(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number) {
  const [center, crown, half, , bottom] = layout.window;
  const span = bottom - crown;
  ctx.save();
  traceOpening(ctx, layout);
  ctx.clip();
  ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const sway = Math.sin(time * (.46 + i * .063) + i * 1.8);
    const swell = Math.sin(time * .76 + i * 1.4);
    ctx.save();
    ctx.translate(center + (i - 1) * half * .38 + sway * half * .12, crown + span * .16);
    ctx.rotate(.33 + i * .095 + sway * .083);
    halo(ctx, 0, span * (.25 + .035 * swell), 15 + i * 13, span * .43, '109,151,184', .105 + .035 * swell);
    ctx.restore();
  }
  halo(ctx, center + Math.sin(time * .36) * half * .32, bottom - span * .105,
    half * .85, span * .14, '96,145,154', .12);
  ctx.restore();
}

export function createArchCurrent() {
  const texture = document.createElement('canvas');
  texture.width = 132;
  texture.height = 174;
  const paint = texture.getContext('2d')!;
  const frame = paint.createImageData(texture.width, texture.height);
  let lastUpdate = -Infinity;

  return (ctx: CanvasRenderingContext2D, layout: ArchiveLayout, time: number) => {
    const [center, crown, half, , bottom] = layout.window;
    const span = bottom - crown;
    if (time - lastUpdate >= 1 / 24) {
      // Refracted light moves in two intersecting currents. Cells widen and soften below the surface.
      const seconds = time * 1.3;
      const {width, height, data} = frame;
      for (let row = 0; row < height; row++) {
        const depth = row / (height - 1);
        const drift = Math.sin(depth * 11.6 - seconds * .87);
        const band = Math.sin(depth * 23 - seconds * 1.63) * .6 + Math.sin(depth * 12 + seconds * .91) * .4;
        const density = 20 - depth * 10;
        const surface = Math.exp(-depth * 3.0);
        const threshold = Math.exp(-((depth - .92) ** 2) / .010);
        for (let col = 0; col < width; col++) {
          const x = col / (width - 1);
          const contour = Math.sin(x * density + depth * 18 - seconds * 2.2 + drift * 1.7);
          const cross = Math.sin(x * (10 - depth * 3) - depth * 29 + seconds * 1.53 + contour * 1.54);
          const lens = Math.max(0, (contour + cross) * .5 + .16 * band);
          const swell = depth * 39 - seconds * 2.5 + Math.sin(x * 11.3 - seconds * .65) * 1.7
            + contour * .94;
          const crest = Math.max(0, Math.cos(swell)) ** 4;
          const glint = crest * (.32 + lens * .68) * (surface * .21 + threshold * .18);
          const shimmer = lens ** 3 * (surface * .47 + threshold * .22) + glint;
          const haze = Math.max(0, Math.sin(x * 7.2 + depth * 9.3 - seconds * 1.24 + drift * .83));
          const i = (row * width + col) * 4;
          data[i] = 105;
          data[i + 1] = 151;
          data[i + 2] = 171;
          data[i + 3] = 255 * Math.min(1, shimmer + haze * (.045 + .044 * (1 - depth)));
        }
      }
      paint.putImageData(frame, 0, 0);
      lastUpdate = time;
    }

    ctx.save();
    traceOpening(ctx, layout);
    ctx.clip();
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(texture, center - half, crown, half * 2, span);
    ctx.restore();
  };
}
