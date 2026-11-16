import { halo, reactor, smooth } from './reactor-environment';

const TAU = Math.PI * 2;
const textureSize = 512;
let face: HTMLCanvasElement | undefined;
let plasma: HTMLCanvasElement | undefined;

function gaussian(value: number, center: number, spread: number) {
  return Math.exp(-((value - center) ** 2) / spread);
}

function hash(x: number, y: number) {
  let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

function noise(x: number, y: number) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const u = smooth(0, 1, x - ix), v = smooth(0, 1, y - iy);
  const a = hash(ix, iy) * (1 - u) + hash(ix + 1, iy) * u;
  const b = hash(ix, iy + 1) * (1 - u) + hash(ix + 1, iy + 1) * u;
  return a * (1 - v) + b * v;
}

// Transparent light maps leave the photographed metal and its shadows visible.
function createLightMap(moving: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = textureSize;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(textureSize, textureSize);
  for (let row = 0; row < textureSize; row++) {
    for (let col = 0; col < textureSize; col++) {
      const x = (col / textureSize - .5) * 2.76;
      const y = (row / textureSize - .5) * 2.76;
      const radius = Math.hypot(x, y);
      const theta = Math.atan2(y, x);
      const smoke = .57 * noise(x * 5 + 12, y * 5 + 16) + .30 * noise(x * 13 - 6, y * 13 + 3) +
        .13 * noise(x * 33 + 18, y * 33);
      const violet = smooth(.10, .9, .57 + .41 * Math.sin(theta + .52) + .32 * (smoke - .5));
      const offset = (row * textureSize + col) * 4;
      let energy: number;
      let white: number;
      if (moving) {
        const whirl = theta * 3 + radius * 9.8 + smoke * 6.8;
        const streamer = gaussian(Math.cos(whirl), 1, .21) * smooth(.32, .66, smoke);
        const fleck = smooth(.90, 1, hash(col, row)) * smooth(.36, .68, smoke + .22 * streamer);
        const gas = smooth(.29, .84, smoke + .23 * streamer);
        const envelope = (1 - smooth(.60, .85, radius)) * smooth(.04, .24, radius);
        energy = (gas * .42 + fleck * .51 + streamer * .22) * envelope;
        white = Math.min(.9, fleck * 2 + streamer * .37);
      } else {
        const gaps = .20 + .80 * smooth(-.76, .18, Math.sin(theta * 10 + .46) + (smoke - .5) * .9);
        const ring = gaussian(radius, .973 + (smoke - .5) * .027, .00033);
        const channel = gaussian(radius, .92, .0065);
        const edge = gaussian(radius, 1.09, .0019);
        const bed = gaussian(radius, .12, .39) * (.32 + smoke * .46);
        const innerRim = gaussian(radius, .72, .0014);
        energy = bed * .70 + channel * .47 * gaps + ring * .76 * gaps +
          edge * (.10 + smoke * .23) + innerRim * .14 + gaussian(radius, .99, .055) * .14;
        white = Math.min(.92, ring * gaps * .75 + innerRim * .23 + bed * .14);
      }
      image.data[offset] = 92 + 119 * violet + white * 43;
      image.data[offset + 1] = 151 - 70 * violet + white * 103;
      image.data[offset + 2] = 250 + white * 5;
      image.data[offset + 3] = Math.min(1, energy) * 255;
    }
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

export function drawReactorIllumination(
  ctx: CanvasRenderingContext2D, time: number, activation: number, release: number, surge: number,
) {
  face ??= createLightMap(false);
  plasma ??= createLightMap(true);
  const {x, y, rx, ry} = reactor;
  const live = (1 - release * .86) * (1 - surge * .34);
  const voltage = (.70 + activation * .39) * live;
  const fluctuation = .91 + .09 * Math.sin(time * 2.4) * Math.sin(time * .89 + 1.1);
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  halo(ctx, x, y + 21, rx * 1.68, ry * 1.53, '137,52,225', .44 * voltage);
  halo(ctx, x + 43, y - 36, rx * 1.21, ry * 1.29, '102,97,255', .26 * voltage);
  halo(ctx, x - rx * .83, y + 58, 239, 187, '73,82,255', .30 * voltage);
  halo(ctx, x + 10, y + ry + 26, 283, 110, '142,68,244', .29 * voltage);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx * 1.38, ry * 1.38);
  ctx.globalAlpha = voltage * fluctuation;
  ctx.drawImage(face, -1, -1, 2, 2);
  ctx.rotate(time * .16);
  ctx.globalAlpha = live * (.68 + activation * .28);
  ctx.drawImage(plasma, -1, -1, 2, 2);
  ctx.restore();

  for (let index = 0; index < 6; index++) {
    const theta = index * TAU / 6 + time * .62;
    const flicker = .40 + .60 * Math.sin(time * (2.6 + index * .27) + index) ** 2;
    const px = x + Math.cos(theta) * rx * .97;
    const py = y + Math.sin(theta) * ry * .97;
    halo(ctx, px, py, 62, 49, index % 3 ? '198,97,255' : '103,170,255', voltage * flicker * .54);
  }

  // The flooded floor picks up the same violet light as the reactor housing.
  halo(ctx, x - 22, 815, 204, 68, '145,62,251', voltage * fluctuation * .28);
  halo(ctx, x - 29, 862, 106, 74, '123,108,255', voltage * .24);
  ctx.restore();
}
