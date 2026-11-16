import { halo, smooth } from './reactor-environment';
import type { ArchiveLayout } from './archive-layout';

const sealCount = 5;

function metal(ctx: CanvasRenderingContext2D, x: number, width: number) {
  const bronze = ctx.createLinearGradient(x, 0, x + width, 0);
  bronze.addColorStop(0, '#311f1b');
  bronze.addColorStop(.22, '#805c39');
  bronze.addColorStop(.39, '#b09461');
  bronze.addColorStop(.57, '#5d4432');
  bronze.addColorStop(.86, '#3a2924');
  bronze.addColorStop(1, '#98734a');
  return bronze;
}

function engravedLeaf(ctx: CanvasRenderingContext2D, x: number, y: number, direction: number, size: number) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(direction * size, size);
  ctx.beginPath();
  ctx.moveTo(0, 7);
  ctx.bezierCurveTo(-.1, 2, 8, 1, 8, -6);
  ctx.bezierCurveTo(2, -6, -2, -2, 0, 2);
  ctx.bezierCurveTo(1, 4, 4, .5, 5, -2);
  ctx.stroke();
  ctx.restore();
}

function inscribe(ctx: CanvasRenderingContext2D, index: number, unsealed: number) {
  ctx.beginPath();
  if (unsealed >= .5) {
    ctx.moveTo(-4, .5);
    ctx.quadraticCurveTo(0, -3.5, 4, .5);
    ctx.moveTo(-4, 2.25);
    ctx.quadraticCurveTo(0, -1.75, 4, 2.25);
  } else {
    ctx.moveTo(0, -5);
    ctx.lineTo(3.5, 0);
    ctx.lineTo(0, 4);
    ctx.lineTo(-3.5, 0);
    ctx.closePath();
    if (index % 2 === 0) {
      ctx.moveTo(-5.1, 0);
      ctx.lineTo(5.1, 0);
    } else {
      ctx.moveTo(0, -6);
      ctx.lineTo(0, 5);
    }
  }
  ctx.stroke();
}

export function drawShelfHardware(ctx: CanvasRenderingContext2D, layout: ArchiveLayout,
  opening: number, time: number, progress: number, trip: number,
) {
  const [x, y, width, height] = layout.case;
  const edge = x + opening;
  const movement = smooth(.02, .33, trip);
  const pulse = Math.sin(Math.PI * movement);
  const wood = ctx.createLinearGradient(x, 0, x + width, 0);
  wood.addColorStop(0, '#38271e');
  wood.addColorStop(.48, '#201715');
  wood.addColorStop(1, '#563724');
  ctx.save();

  // Carved frame stays anchored while the books and leading bronze stile slide together.
  const engravedWidth = 17;
  ctx.globalAlpha = .68;
  ctx.fillStyle = wood;
  ctx.fillRect(x - engravedWidth, y + 8, engravedWidth, height - 16);
  ctx.fillRect(x + width, y + 8, engravedWidth, height - 16);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#bc985448';
  ctx.lineWidth = 1.05;
  for (const [post, direction] of [[x - 4, -1], [x + width + 4, 1]]) {
    ctx.beginPath();
    ctx.moveTo(post, y + 13);
    ctx.lineTo(post, y + height - 12);
    ctx.stroke();
    for (let row = 0; row < 12; row++) {
      const stem = y + 24 + (height - 48) / 11 * row;
      engravedLeaf(ctx, post, stem, direction, 1);
      engravedLeaf(ctx, post, stem + 11, direction, .65);
    }
  }
  ctx.fillStyle = metal(ctx, x - 12, width + 24);
  ctx.fillRect(x - 12, y - 7, width + 24, 6);
  ctx.fillRect(x - 12, y + height + 1, width + 24, 4);
  if (opening < width - 2) {
    ctx.fillStyle = metal(ctx, edge + 1, 6);
    ctx.fillRect(edge + 1, y + 5, 6, height - 10);
  }

  const lockX = x - 10;
  const lockY = y + height * .54;
  ctx.fillStyle = '#191512';
  ctx.fillRect(lockX - 10, lockY - 25, 20, 50);
  ctx.fillStyle = metal(ctx, lockX - 9, 18);
  ctx.fillRect(lockX - 9, lockY - 24, 18, 48);
  ctx.strokeStyle = '#2c2017';
  ctx.strokeRect(lockX - 6, lockY - 20, 12, 40);
  ctx.save();
  ctx.translate(lockX, lockY);
  ctx.rotate(movement * Math.PI * 1.75 + progress * .27 + Math.sin(time * .58) * .07 * (1 - progress));
  ctx.fillStyle = '#30231d';
  ctx.strokeStyle = '#c49c5a';
  ctx.beginPath();
  ctx.arc(0, 0, 7, 0, 2 * Math.PI);
  ctx.fill();
  ctx.stroke();
  for (let spoke = 0; spoke < 8; spoke++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#b49152';
    ctx.fillRect(-1.05, -9, 2.1, 3.2);
  }
  ctx.restore();

  for (let i = 0; i < sealCount; i++) {
    const lower = i / sealCount;
    const unsealed = smooth(lower, lower + 1 / sealCount, progress);
    const place = y + height * (.84 - i * .155);
    const breath = .84 + Math.sin(time * (.86 + i * .093) + i * 1.71) * .16;
    const released = Math.max(unsealed, smooth(.018 + i * .032, .25, trip));
    const latchLength = 7 + (1 - released) * (20 + 3 * (i % 2));
    ctx.fillStyle = '#221813';
    ctx.fillRect(x - 15, place - 9, 16, 18);
    ctx.fillStyle = metal(ctx, x - 13, 15);
    ctx.fillRect(x - 13, place - 7, 14, 14);
    ctx.fillStyle = '#584029';
    ctx.fillRect(x - 4, place - 1.75, latchLength, 3.5);
    ctx.fillStyle = '#a48959';
    ctx.fillRect(x - 4, place - 1.75, latchLength, 1);
    ctx.fillStyle = '#221915';
    ctx.fillRect(x - 10, place - 5, 9, 10);

    ctx.save();
    ctx.translate(x - 5.5, place);
    ctx.lineWidth = .95;
    ctx.strokeStyle = released >= .5 ? '#b6a988' : '#ffe0a2';
    ctx.globalAlpha = (.44 + (1 - released) * .49) * breath;
    inscribe(ctx, i, released);
    ctx.restore();

    if (released >= .995) continue;
    const reach = (edge - x) * (1 - smooth(.58, 1, released) * .42);
    if (reach < 2) continue;
    const arc = 5 + i % 2 * 4 + released * 8;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, opening, height);
    ctx.clip();
    ctx.globalAlpha = (1 - released) * breath;
    ctx.strokeStyle = '#ad8c5780';
    ctx.beginPath();
    ctx.moveTo(x, place);
    ctx.quadraticCurveTo(x + reach * .55, place - arc, x + reach, place + 2);
    ctx.stroke();
    for (const bead of [.26, .53, .79]) {
      const bx = x + reach * bead;
      const by = place - arc * 2 * bead * (1 - bead) + 2 * bead ** 2;
      halo(ctx, bx, by, 5.5, 4, '216,166,91', .36);
      ctx.fillStyle = '#e4c286c2';
      ctx.fillRect(bx, by, 1.4, 1.4);
    }
    ctx.restore();
  }
  halo(ctx, lockX + 2, lockY, 27, 33, '235,172,87', .07 + pulse * .11);
  ctx.restore();
}
