import { halo, smooth, wrap } from './reactor-environment';
import type { Point } from './dreamcore-layout';

const TAU = Math.PI * 2;
const rings = [
  {tilt: 1.03, bearing: -.38, speed: .24, scale: 1.17, offset: -.04},
  {tilt: 1.14, bearing: .59, speed: -.17, scale: 1.26, offset: .09},
  {tilt: .54, bearing: -1.35, speed: .12, scale: 1.36, offset: -.03},
];

export function drawSanctum(
  ctx: CanvasRenderingContext2D, art: HTMLImageElement | undefined, center: Point, radius: number,
  time: number, progress: number, release: number, fish: () => void,
) {
  const [x, y] = center;
  const breakup = smooth(.27, 2.48, release);
  const shell = 1 - smooth(.27, 1.69, release);
  const charge = smooth(.10, .88, progress);
  const pulse = smooth(0, .39, release) * (1 - smooth(.47, 1.44, release));
  const r = radius * (1 + Math.sin(time * .94) * .016 + pulse * .07);
  if (breakup >= 1) {
    fish();
    return;
  }

  function drawRings(front: boolean) {
    rings.forEach(({tilt, bearing, speed, scale, offset}, index) => {
      const loose = smooth(.12 + index * .21, .38 + index * .22, progress);
      const rotation = bearing + Math.sin(time * (.33 + index * .065)) * .15 + breakup * (.42 - index * .35);
      const incline = tilt + Math.sin(time * (.37 + index * .054) + index) * .14 - loose * .12;
      const ringR = r * (scale + loose * .11 + breakup * (.4 + index * .17));
      const sinZ = Math.sin(rotation), cosZ = Math.cos(rotation);
      const sinX = Math.sin(incline), cosX = Math.cos(incline);
      const axisY = r * offset + breakup * (index - 1) * 30;
      function project(angle: number, size: number) {
        const ax = Math.cos(angle) * size;
        const ay = Math.sin(angle) * size;
        const depth = ay * sinX;
        const perspective = 1 / (1 - depth / 1150);
        return {
          x: x + (ax * cosZ - ay * cosX * sinZ) * perspective,
          y: y + axisY + (ax * sinZ + ay * cosX * cosZ) * perspective,
          depth,
        };
      }
      const start = front ? 0 : Math.PI;
      const edge = ctx.createLinearGradient(x - ringR, y + ringR, x + ringR, y - ringR);
      edge.addColorStop(0, '#76536a');
      edge.addColorStop(.27, '#d3996c');
      edge.addColorStop(.52, '#ffdf9d');
      edge.addColorStop(.67, '#fff3c8');
      edge.addColorStop(1, '#a5747b');

      ctx.save();
      if (!front && shell > 0) {
        ctx.beginPath();
        ctx.rect(x - r * 4, y - r * 4, r * 8, r * 8);
        ctx.arc(x, y, r - 2, 0, TAU);
        ctx.clip('evenodd');
      }
      ctx.globalAlpha *= (front ? .97 : .56) * (1 - breakup);
      function rail(size: number) {
        ctx.beginPath();
        for (let node = 0; node <= 48; node++) {
          const p = project(start + node * Math.PI / 48, size);
          if (node === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
      }
      rail(ringR);
      ctx.strokeStyle = '#77516ab9';
      ctx.lineWidth = index === 1 ? 8 : 6;
      ctx.stroke();
      ctx.strokeStyle = edge;
      ctx.lineWidth = index === 1 ? 5.9 : 4.3;
      ctx.stroke();
      rail(ringR + 2.5);
      ctx.strokeStyle = '#ffefbe9c';
      ctx.lineWidth = 1;
      ctx.stroke();
      rail(ringR - 2.5);
      ctx.strokeStyle = '#925e69a1';
      ctx.stroke();

      const spin = time * speed;
      for (let mark = 0; mark < 44; mark++) {
        const angle = wrap((mark * TAU / 44 + spin) / TAU) * TAU;
        if ((angle < Math.PI) !== front) continue;
        const jewel = mark % 11 === 0;
        const a = project(angle, ringR - (jewel ? 6 : 1.9));
        const b = project(angle, ringR + (jewel ? 6 : 1.9));
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = jewel ? '#fff7d1' : '#754a689b';
        ctx.lineWidth = jewel ? 2.7 : 1.1;
        ctx.stroke();
        if (!jewel) continue;
        const p = project(angle, ringR);
        halo(ctx, p.x, p.y, 17, 17, '255,206,125', .16 + charge * .36 + pulse * .2);
        ctx.beginPath();
        ctx.moveTo(p.x - 4, p.y);
        ctx.lineTo(p.x, p.y - 5);
        ctx.lineTo(p.x + 4, p.y);
        ctx.lineTo(p.x, p.y + 5);
        ctx.closePath();
        ctx.fillStyle = '#ffe7ae';
        ctx.fill();
      }
      ctx.restore();
    });
  }

  ctx.save();
  drawRings(false);
  halo(ctx, x, y, r * 1.53, r * 1.43, '233,192,255', .21 + pulse * .45);
  if (shell > .001) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.clip();
    if (art) {
      const height = 2 * r / 24;
      ctx.globalAlpha = shell * (.73 - charge * .32);
      for (let band = 0; band < 24; band++) {
        const depth = (band + .5) / 24;
        const bend = Math.sin(depth * Math.PI);
        const slip = Math.sin(depth * 15 + time * 1.1) * 6 * bend;
        ctx.drawImage(art, x - r + 16 + slip, y - r + band * height + (depth - .5) * 21,
          2 * r - 32, height + .3, x - r, y - r + band * height, 2 * r, height + .4);
      }
    }
    ctx.globalAlpha = shell * (1 - charge * .41);
    const glass = ctx.createRadialGradient(x - r * .31, y - r * .37, 4, x, y, r * 1.08);
    glass.addColorStop(0, '#e6dfff22');
    glass.addColorStop(.54, '#514c9971');
    glass.addColorStop(.79, '#3e437cbf');
    glass.addColorStop(.94, '#b2dcf6c9');
    glass.addColorStop(1, '#f3edffc4');
    ctx.fillStyle = glass;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    halo(ctx, x, y - r * .64, r * .57, r * .34, '255,227,177', .47 + pulse * .34);
    halo(ctx, x + r * .28, y + r * .62, r * .60, r * .28, '151,234,255', .49);
    for (let index = 0; index < 32; index++) {
      const orbit = index * 2.399 + time * (.28 + index % 3 * .07);
      const rise = wrap(index * .618 - time * (.064 + index % 4 * .016));
      const depth = Math.sin(orbit);
      const px = x + Math.cos(orbit) * r * (.39 + index % 6 * .076);
      const py = y + (rise * 1.55 - .78) * r + Math.sin(orbit * .56) * 6;
      ctx.beginPath();
      ctx.arc(px, py, 1.12 + (depth + 1) * .75, 0, TAU);
      ctx.fillStyle = `rgba(${index % 3 ? '185,235,251' : '255,225,162'},${(.30 + (depth + 1) * .28) * Math.sin(Math.PI * rise)})`;
      ctx.fill();
    }
    ctx.restore();
  }

  fish();
  if (shell > .001) {
    ctx.save();
    ctx.globalAlpha = shell;
    const rim = ctx.createLinearGradient(x - r, y - r, x + r, y + r);
    rim.addColorStop(0, '#ffedc5ea');
    rim.addColorStop(.44, '#cfe5ffd1');
    rim.addColorStop(.70, '#a5b4f321');
    rim.addColorStop(.95, '#fbe3ffd4');
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    const wave = wrap(time / 7.4 + .14);
    const travel = Math.sin(wave * Math.PI) ** 5;
    ctx.beginPath();
    ctx.ellipse(x, y, r - 5, r - 6, time * .55, 3.84, 4.61);
    ctx.lineWidth = 2;
    ctx.strokeStyle = `rgba(255,239,211,${.24 + travel * .44 + pulse * .23})`;
    ctx.stroke();
    halo(ctx, x, y - r * .88, 38, 27, '255,216,148', .62);
    ctx.beginPath();
    ctx.moveTo(x - 7, y - r * .88);
    ctx.lineTo(x, y - r * .88 - 12);
    ctx.lineTo(x + 7, y - r * .88);
    ctx.lineTo(x, y - r * .88 + 12);
    ctx.closePath();
    ctx.fillStyle = '#ffeecc';
    ctx.fill();
    ctx.restore();
  }
  drawRings(true);
  for (let index = 0; index < 9; index++) {
    const angle = index * TAU / 9 + time * .16;
    const reach = r * (1.49 + Math.sin(time * .75 + index) * .10 + breakup * .64);
    const px = x + Math.cos(angle) * reach;
    const py = y + Math.sin(angle) * reach * .71;
    const size = 3.2 + index % 3 * 1.45;
    ctx.save();
    ctx.globalAlpha *= (1 - breakup) * (.59 + .23 * Math.sin(time + index));
    ctx.translate(px, py);
    ctx.rotate(time * .37 + index);
    ctx.beginPath();
    ctx.moveTo(0, -size * 1.6);
    ctx.lineTo(size, 0);
    ctx.lineTo(0, size * 1.6);
    ctx.lineTo(-size, 0);
    ctx.closePath();
    ctx.fillStyle = index % 3 ? '#dfd7f9' : '#ffe5ae';
    ctx.fill();
    ctx.strokeStyle = '#fff4d8aa';
    ctx.lineWidth = .65;
    ctx.stroke();
    ctx.restore();
  }
  if (release > 0) {
    for (let index = 0; index < 42; index++) {
      const flight = smooth(index % 5 * .09, 2.8, release);
      const angle = index * 2.399 + flight * .18;
      const reach = r * (.86 + .80 * flight + wrap(index * .34) * .29);
      const px = x + Math.cos(angle) * reach;
      const py = y + Math.sin(angle) * reach * .80 + 45 * flight ** 2;
      ctx.fillStyle = `rgba(255,224,174,${Math.sin(flight * Math.PI) * .72})`;
      ctx.fillRect(px, py, 1.7 + index % 3, 1.4 + index % 4 * .64);
    }
  }
  ctx.restore();
}
