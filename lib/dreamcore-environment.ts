import { halo, smooth, wrap } from './reactor-environment';
import { drawSurfaceRefraction } from './water-surface';
import type { DreamcoreLayout } from './dreamcore-layout';

const TAU = Math.PI * 2;

export function createDreamcoreEnvironment() {
  const ocean = document.createElement('canvas');
  ocean.width = 840;
  ocean.height = 473;
  const surface = ocean.getContext('2d')!;
  let lastSeaFrame = -10;
  let lastSeaAsset: HTMLImageElement | undefined;
  let cloudArtwork: HTMLImageElement | undefined;
  let clouds: HTMLCanvasElement[] = [];

  function cloudLayer(image: HTMLImageElement, x: number, y: number, rx: number, ry: number) {
    const layer = document.createElement('canvas');
    layer.width = rx * 2;
    layer.height = ry * 2;
    const ctx = layer.getContext('2d')!;
    ctx.drawImage(image, x - rx, y - ry, layer.width, layer.height, 0, 0, layer.width, layer.height);
    ctx.globalCompositeOperation = 'destination-in';
    ctx.translate(rx, ry);
    ctx.scale(rx, ry);
    const edge = ctx.createRadialGradient(0, 0, .18, 0, 0, 1);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(.53, '#fff9');
    edge.addColorStop(1, '#fff0');
    ctx.fillStyle = edge;
    ctx.fillRect(-1, -1, 2, 2);
    return layer;
  }

  function drawSky(ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, image: HTMLImageElement | undefined) {
    ctx.fillStyle = '#a39cc8';
    ctx.fillRect(0, 0, layout.width, layout.bottom);
    if (image) ctx.drawImage(image, 0, 0, layout.width, layout.height);
  }

  function drawSea(ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, image: HTMLImageElement | undefined, time: number) {
    const {width, seaTop, bottom} = layout;
    if (!image) {
      const tint = ctx.createLinearGradient(0, seaTop, 0, bottom);
      tint.addColorStop(0, '#a8a2c600');
      tint.addColorStop(.57, '#8994bb');
      tint.addColorStop(1, '#283b6d');
      ctx.fillStyle = tint;
      ctx.fillRect(0, seaTop, width, bottom - seaTop);
      return;
    }
    if (image !== lastSeaAsset || time - lastSeaFrame > .049) {
      const w = image.naturalWidth;
      const h = image.naturalHeight;
      const horizon = Math.round(h * .265);
      surface.resetTransform();
      surface.clearRect(0, 0, ocean.width, ocean.height);
      surface.scale(ocean.width / w, ocean.height / h);
      surface.drawImage(image, 0, 0, w, horizon, 0, 0, w, horizon);
      drawSurfaceRefraction(surface, image, 0, horizon, w, h, time * .72, 24);
      surface.resetTransform();
      surface.globalCompositeOperation = 'destination-in';
      const haze = surface.createLinearGradient(0, 0, 0, ocean.height);
      haze.addColorStop(0, '#fff0');
      haze.addColorStop(.28, '#fff0');
      haze.addColorStop(.40, '#ffffff74');
      haze.addColorStop(.59, '#fff');
      surface.fillStyle = haze;
      surface.fillRect(0, 0, ocean.width, ocean.height);
      surface.globalCompositeOperation = 'source-over';
      lastSeaAsset = image;
      lastSeaFrame = time;
    }
    ctx.drawImage(ocean, 0, seaTop, width, bottom - seaTop);
  }

  function drawClouds(ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, image: HTMLImageElement | undefined,
    time: number, activation: number, foreground: boolean,
  ) {
    if (!image) return;
    if (cloudArtwork !== image) {
      clouds = layout.clouds.map(([x, y, rx, ry]) => cloudLayer(image, x, y, rx, ry));
      cloudArtwork = image;
    }
    ctx.save();
    layout.clouds.forEach(([x, y, rx, ry], index) => {
      if ((index === 2) !== foreground) return;
      const swing = Math.sin(time * (.14 + index * .035) + index * 2.1);
      const drift = swing * (15 + index * 13) + (index === 1 ? activation * 40 : 0);
      ctx.globalAlpha = [.68, .60, .64][index] * (index === 1 ? 1 - activation * .23 : 1);
      ctx.drawImage(clouds[index], x - rx + drift, y - ry + Math.cos(time * .19 + index) * (4 + index * 2));
    });
    ctx.restore();
  }

  function drawArchitecture(ctx: CanvasRenderingContext2D, layout: DreamcoreLayout, time: number, level: number, opened: number) {
    const light = smooth(.12, .70, level);
    const [gateX, gateY] = layout.gate;
    const half = layout.gateWidth / 2;
    const top = gateY - layout.gateHeight * .55;
    const base = gateY + layout.gateHeight * .50;
    const [ornamentX, ornamentY] = layout.ornament;
    ctx.save();
    halo(ctx, layout.width * .18, layout.height * .18, layout.width * .25, layout.height * .19,
      '255,184,139', .12 + Math.sin(time * .22) * .045);
    ctx.lineWidth = .85;
    ctx.strokeStyle = '#ffe0aa92';
    const swing = Math.sin(time * .84) * 5;
    ctx.beginPath();
    ctx.moveTo(ornamentX, ornamentY);
    ctx.quadraticCurveTo(ornamentX + swing * .3, ornamentY + 22, ornamentX + swing, ornamentY + 39);
    ctx.stroke();
    ctx.translate(ornamentX + swing, ornamentY + 46);
    const turn = .32 + .68 * Math.abs(Math.cos(time * .63));
    ctx.beginPath();
    ctx.ellipse(0, 0, 6 * turn, 11, -.1, 0, TAU);
    ctx.strokeStyle = '#ffe8b8d2';
    ctx.stroke();
    ctx.fillStyle = '#ffe4b3';
    ctx.fillRect(-1.5, -3, 3, 6);
    halo(ctx, 0, 0, 21, 19, '255,224,162', .18 + light * .24);
    ctx.restore();

    ctx.save();
    for (const [index, [x, y]] of layout.vines.entries()) {
      const sway = Math.sin(time * .82 + index * 1.3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x - 4, y + 13, x + sway * 5, y + 28);
      ctx.strokeStyle = '#6052799a';
      ctx.lineWidth = 1.15;
      ctx.stroke();
      for (let bloom = 0; bloom < 6; bloom++) {
        const depth = bloom / 6;
        ctx.fillStyle = bloom % 2 ? '#e4abd3b2' : '#ac83bfc0';
        ctx.beginPath();
        ctx.ellipse(x + sway * depth * 5 + (bloom % 2 ? -2 : 2), y + 6 + bloom * 3.5,
          2.9 - depth, 3.7 - depth, sway * .31, 0, TAU);
        ctx.fill();
      }
    }
    for (let index = 0; index < 18; index++) {
      const age = wrap(index * .618 + time * (.041 + index % 4 * .008));
      const x = layout.width * (.12 + wrap(index * .431) * .64) + age * 94 + Math.sin(age * 5 + index) * 15;
      const y = layout.height * (.18 + wrap(index * .22) * .43) + age * 145;
      ctx.fillStyle = `rgba(255,203,228,${Math.sin(age * Math.PI) * (.31 + index % 3 * .085)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, 2 + index % 4, 1.4, time * .39 + index, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    if (light < .001 && opened < .001) return;
    ctx.save();
    const gateLight = Math.max(opened, smooth(.29, .82, level) * .68);
    const aperture = new Path2D();
    aperture.moveTo(gateX - half, base);
    aperture.lineTo(gateX - half, top + 31);
    aperture.quadraticCurveTo(gateX, top - 20, gateX + half, top + 31);
    aperture.lineTo(gateX + half, base);
    aperture.closePath();
    ctx.save();
    ctx.clip(aperture);
    const blue = ctx.createLinearGradient(0, top, 0, base);
    blue.addColorStop(0, '#e1f8ff06');
    blue.addColorStop(.38, '#bfe9ff79');
    blue.addColorStop(.68, '#97e9f3aa');
    blue.addColorStop(1, '#93cde225');
    ctx.globalAlpha = gateLight;
    ctx.fillStyle = blue;
    ctx.fillRect(gateX - half, top, layout.gateWidth, base - top);
    halo(ctx, gateX, gateY + 9, half * 1.6, layout.gateHeight * .60, '166,243,255', .67);
    ctx.restore();
    ctx.globalAlpha = light * (.78 + Math.sin(time * .86) * .13);
    ctx.strokeStyle = '#ffe1a3';
    ctx.lineWidth = 1.45;
    ctx.beginPath();
    for (const side of [-1, 1]) {
      const x = gateX + side * (half + 11);
      ctx.moveTo(x, base - 2);
      ctx.lineTo(x, top + 29);
      for (let index = 0; index < 8; index++) {
        const y = top + 37 + index * 9;
        ctx.moveTo(x - 2.2, y);
        ctx.lineTo(x, y - 3);
        ctx.lineTo(x + 2.2, y);
      }
    }
    ctx.moveTo(gateX - half - 11, top + 28);
    ctx.quadraticCurveTo(gateX, top - 29, gateX + half + 11, top + 28);
    ctx.stroke();
    ctx.restore();
    halo(ctx, gateX, gateY, 105, 87, '146,225,248', gateLight * .23);
  }

  return {drawSky, drawSea, drawClouds, drawArchitecture};
}
