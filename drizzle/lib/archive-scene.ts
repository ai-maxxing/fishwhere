import { halo, smooth } from './reactor-environment';
import { drawSurfaceRefraction } from './water-surface';
import { archiveTall, archiveWide, type ArchiveLayout } from './archive-layout';
import { createArchCurrent, drawArchDepth, drawArchLight } from './archive-arch';
import { drawArchiveLights, drawBooks, drawWaterMotes } from './archive-light';
import { drawShelfHardware } from './archive-mechanism';
import { createArchiveSchool } from './archive-school';
import { archiveFloorPath, drawCorridorCurrent, drawFloatingBooks, drawWaterCurrents } from './archive-water';

function drawBookcase(ctx: CanvasRenderingContext2D, room: HTMLImageElement, layout: ArchiveLayout, floorPath: Path2D,
  time: number, progress: number, trip: number,
) {
  const [x, y, width, height] = layout.case;
  const opening = smooth(.065, .36, trip);
  const settling = Math.sin(trip * 40) * Math.sin(opening * Math.PI) * 1.35;
  const slide = Math.min(width, width * (.27 + progress * .32 + (.73 - progress * .32) * opening) + settling);
  const threshold = y + height - 7;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  if (slide > .4) {
    const chamber = ctx.createLinearGradient(x, y, x + width, y);
    chamber.addColorStop(0, '#131b22');
    chamber.addColorStop(.16, '#202a34');
    chamber.addColorStop(.53, '#192a37');
    chamber.addColorStop(1, '#111c24');
    ctx.fillStyle = chamber;
    ctx.fillRect(x, y, width, height);
    ctx.globalAlpha = .08;
    const [wx, wt, ww, , wb] = layout.window;
    ctx.drawImage(room, wx - ww * .58, wt + 45, ww * 1.16, wb - wt - 52, x, y, width, height);
    ctx.globalAlpha = 1;
    const tunnel = ctx.createLinearGradient(0, y, 0, threshold);
    tunnel.addColorStop(0, '#060e12f0');
    tunnel.addColorStop(.27, '#10202000');
    tunnel.addColorStop(.70, '#163f4410');
    tunnel.addColorStop(1, '#141e1cbe');
    ctx.fillStyle = tunnel;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = '#b59b5b38';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x + width * .14, y + height * .07, width * .65, height * .87);
    ctx.beginPath();
    ctx.moveTo(x, threshold);
    ctx.lineTo(x + width, threshold);
    ctx.stroke();
    halo(ctx, x + slide * .41, y + height * .45, width * .61, height * .29, '88,138,161', .17 + trip * .08);
    ctx.drawImage(room, x, y, width, height, x + slide, y, width, height);
    const trim = ctx.createLinearGradient(x + slide, 0, x + slide + 7, 0);
    trim.addColorStop(0, '#080f13');
    trim.addColorStop(.72, '#936641');
    trim.addColorStop(1, '#281f18');
    ctx.fillStyle = trim;
    ctx.fillRect(x + slide - 2, y, 8, height);
  }
  ctx.globalCompositeOperation = 'screen';
  layout.shelves.forEach((shelf, index) => {
    const charge = smooth(index / layout.shelves.length, (index + .95) / layout.shelves.length, progress);
    const flicker = .89 + Math.sin(time * (2.31 + index * .19) + index * 1.4) * .11;
    const sx = x + slide + 15;
    const edge = Math.max(sx, Math.min(x + width - 7, sx + width * .76));
    if (charge <= .001 || edge - sx < 1) return;
    halo(ctx, (sx + edge) / 2, shelf - 5, (edge - sx) * .68, 35, '255,154,56', charge * .61 * flicker);
    const line = ctx.createLinearGradient(sx, 0, edge, 0);
    line.addColorStop(0, '#edb87300');
    line.addColorStop(.29, '#ffbd6cc7');
    line.addColorStop(.75, '#ffd194d9');
    line.addColorStop(1, '#edb87300');
    ctx.globalAlpha = charge * flicker * .89;
    ctx.fillStyle = line;
    ctx.fillRect(sx, shelf, edge - sx, 2.2);
  });
  ctx.restore();

  // Light spills from the newly uncovered passage onto the floor and adjoining wood.
  if (slide > .4) {
    ctx.save();
    ctx.clip(floorPath);
    ctx.globalCompositeOperation = 'screen';
    halo(ctx, x + slide * .5, layout.waterline + 16, width * .77, 25, '102,145,158', .19 * slide / width);
    ctx.restore();
  }
  return slide;
}

export function createArchiveScene() {
  const school = createArchiveSchool();
  const drawArchCurrent = createArchCurrent();
  const backdrop = document.createElement('canvas');
  const backdropContext = backdrop.getContext('2d')!;
  const floor = document.createElement('canvas');
  const floorContext = floor.getContext('2d')!;
  const water = document.createElement('canvas');
  const surface = water.getContext('2d')!;
  const floors = new Map([archiveTall, archiveWide].map(layout => [layout, archiveFloorPath(layout)]));
  let waterSource = '';
  let lastRefraction = -10;

  function draw(ctx: CanvasRenderingContext2D, room: HTMLImageElement,
    width: number, height: number, time: number, delta: number, level: number, trip: number,
  ) {
    const narrow = room.naturalHeight > room.naturalWidth;
    const layout = narrow ? archiveTall : archiveWide;
    const floorPath = floors.get(layout)!;
    const scale = Math.max(width / layout.width, height / layout.height);
    const view = {
      left: (layout.width - width / scale) / 2,
      top: (layout.height - height / scale) / 2,
      width: width / scale,
      height: height / scale,
    };
    ctx.setTransform(scale, 0, 0, scale, -view.left * scale, -view.top * scale);
    if (waterSource !== room.currentSrc) {
      backdrop.width = layout.width;
      backdrop.height = layout.height;
      backdropContext.drawImage(room, 0, 0);
      drawArchDepth(backdropContext, layout);
      // Mask the source as well so refraction cannot pull shelf pixels onto the floor.
      floor.width = layout.width;
      floor.height = layout.height;
      floorContext.save();
      floorContext.clip(floorPath);
      floorContext.drawImage(room, 0, 0);
      floorContext.restore();
      water.width = Math.round(layout.width * .55);
      water.height = Math.round(layout.height * .55);
      lastRefraction = -10;
      waterSource = room.currentSrc;
    }
    ctx.drawImage(backdrop, 0, 0);
    const {waterline, waterBottom} = layout;
    if (time - lastRefraction >= .043) {
      surface.resetTransform();
      surface.clearRect(0, 0, water.width, water.height);
      surface.scale(water.width / layout.width, water.height / layout.height);
      const shade = surface.createLinearGradient(0, waterline, 0, waterBottom);
      shade.addColorStop(0, '#ffffff00');
      shade.addColorStop(.12, '#ffffffcc');
      shade.addColorStop(.27, '#ffffff');
      shade.addColorStop(.79, '#ffffff');
      shade.addColorStop(1, narrow ? '#ffffff00' : '#ffffff');
      drawSurfaceRefraction(surface, floor, 0, waterline, layout.width, waterBottom, time * 1.31, narrow ? 39 : 47);
      surface.globalCompositeOperation = 'destination-in';
      surface.fillStyle = shade;
      surface.fillRect(0, waterline, layout.width, waterBottom - waterline);
      surface.globalCompositeOperation = 'source-over';
      lastRefraction = time;
    }
    ctx.save();
    ctx.clip(floorPath);
    ctx.save();
    ctx.globalAlpha = .88;
    ctx.drawImage(water, 0, 0, layout.width, layout.height);
    ctx.restore();
    drawCorridorCurrent(ctx, floor, layout, time);
    drawWaterCurrents(ctx, layout, time);
    ctx.restore();
    drawArchLight(ctx, layout, time);
    drawArchCurrent(ctx, layout, time);
    const opening = drawBookcase(ctx, room, layout, floorPath, time, level, trip);
    drawArchiveLights(ctx, layout, time, level);
    drawBooks(ctx, layout, time, level);
    drawFloatingBooks(ctx, layout, time);
    drawWaterMotes(ctx, layout, time);
    school.draw(ctx, layout, view, opening, time, delta, level, trip, () => {
      drawShelfHardware(ctx, layout, opening, time, level, trip);
    });
  }

  return {draw, dispose: school.dispose};
}
