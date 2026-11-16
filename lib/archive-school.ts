import { createKoiMesh } from './reactor-koi-mesh';
import { createSoftwareKoi } from './reactor-software';
import { smooth } from './reactor-environment';
import type { ArchiveLayout, Point } from './archive-layout';

// Depth, release order, and the places the fish settle into across the library.
const school: readonly {
  depth: number;
  delay: number;
  x: number;
  y: number;
  size: number;
  coat: 0 | 1 | 2;
  leavesThroughArch?: boolean;
}[] = [
  {depth: .10, delay: .056, x: .63, y: .25, size: .63, coat: 2},
  {depth: .21, delay: .018, x: .33, y: .33, size: .70, coat: 1},
  {depth: .27, delay: .091, x: .73, y: .34, size: .56, coat: 0, leavesThroughArch: true},
  {depth: .34, delay: .043, x: .47, y: .39, size: .83, coat: 0},
  {depth: .42, delay: .070, x: .81, y: .45, size: .66, coat: 2, leavesThroughArch: true},
  {depth: .49, delay: .104, x: .21, y: .46, size: .69, coat: 2},
  {depth: .57, delay: .000, x: .59, y: .49, size: 1.05, coat: 1},
  {depth: .65, delay: .029, x: .36, y: .54, size: .85, coat: 2},
  {depth: .72, delay: .085, x: .71, y: .59, size: .79, coat: 1, leavesThroughArch: true},
  {depth: .79, delay: .050, x: .48, y: .62, size: .91, coat: 0},
  {depth: .85, delay: .113, x: .25, y: .65, size: .62, coat: 0},
  {depth: .91, delay: .065, x: .62, y: .69, size: .82, coat: 2},
];

function lerp(from: number, to: number, t: number) {
  return from + (to - from) * t;
}

function archSwim(start: Point, layout: ArchiveLayout, depth: number, t: number) {
  const [shelfX, , shelfWidth] = layout.case;
  const [archX, crown, halfWidth, , bottom] = layout.window;
  const middle: Point = [shelfX + shelfWidth * 1.28, start[1] + 12];
  const approach: Point = [archX + halfWidth * .37, lerp(crown, bottom, .54 + depth * .36)];
  const far: Point = [archX + halfWidth * (.63 + depth * .16), lerp(crown, bottom, .34 + depth * .30)];
  const inverse = 1 - t;
  const coordinate = (axis: 0 | 1) => (
    inverse ** 3 * start[axis] + 3 * inverse ** 2 * t * middle[axis]
    + 3 * inverse * t ** 2 * approach[axis] + t ** 3 * far[axis]
  );
  const velocity = (axis: 0 | 1) => (
    inverse ** 2 * (middle[axis] - start[axis]) + 2 * inverse * t * (approach[axis] - middle[axis])
    + t ** 2 * (far[axis] - approach[axis])
  );
  return {x: coordinate(0), y: coordinate(1), angle: Math.atan2(velocity(1), velocity(0))};
}

type View = {left: number; top: number; width: number; height: number};

function explore(view: View, column: number, row: number, time: number, index: number) {
  const phase = index * 2.37;
  const rate = .26 + index * .019 + (index % 3) * .053;
  const angle = time * rate + phase;
  const surge = Math.sin(time * (.105 + index * .009) + phase * 1.37);
  const drift = Math.sin(angle * .63 + 1.2);
  const reach = .069 + .067 * smooth(.24, .97, surge);
  const heading = (index % 2 === 0 ? 1 : -1) * .76;
  const x = column + Math.sin(angle) * reach * heading + .027 * drift;
  const y = row + Math.cos(angle) * (.048 + index % 4 * .012) + .022 * Math.sin(angle * .77 + phase);
  const depth = .5 + .34 * Math.sin(angle * 1.14 + .7) + .16 * drift;
  return {x: view.left + x * view.width, y: view.top + y * view.height, depth};
}

export function createArchiveSchool() {
  const coats = (['archive', 'zen-gold', 'abyss'] as const).map(coat => {
    const fish = createKoiMesh(coat);
    const raster = createSoftwareKoi(fish.root, 112, 70);
    fish.root.position.set(6, 0, 26);
    fish.root.scale.setScalar(26);
    return {fish, raster};
  });
  const frames = school.map(() => {
    const canvas = document.createElement('canvas');
    canvas.width = 112;
    canvas.height = 70;
    const brush = canvas.getContext('2d')!;
    brush.translate(canvas.width / 2, canvas.height / 2);
    return {canvas, brush, yaw: 0, pitch: 0, stroke: 0, clock: 0, rendered: false};
  });

  function draw(ctx: CanvasRenderingContext2D, layout: ArchiveLayout, view: View,
    opening: number, time: number, delta: number, progress: number, trip: number,
    paintHardware: () => void,
  ) {
    const [left, top, width, height] = layout.case;
    const unit = Math.min(view.width / 780, view.height / 690);
    const foreground: (() => void)[] = [];
    ctx.save();
    ctx.beginPath();
    ctx.rect(left + 1, top + 1, Math.max(0, opening - 5), height - 2);
    ctx.clip();
    school.forEach(({depth, delay, x: column, y: row, size, coat, leavesThroughArch}, index) => {
      const phase = index * 2.37;
      const rate = .58 + (index % 5) * .19;
      const hover = time * rate + phase;
      const activity = progress * (1 - smooth(.54, .80, trip));
      const thresholdX = left + width * (.43 + Math.sin(phase) * .105);
      const thresholdY = top + height * lerp(.105, .885, depth) + Math.sin(phase) * 9;

      // All bodies stay clipped to the revealed opening until the shelf has finished sliding.
      const release = smooth(.37 + delay, .48 + delay, trip);
      const distance = smooth(.43 + delay, .89 + delay * .72, trip);
      const drawingDepth = smooth(.32 + delay, .65 + delay, trip);
      const retreat = leavesThroughArch ? smooth(.46 + delay, .96 + delay * .23, trip) : 0;
      if (retreat === 1) return;

      const restX = left + width * (.16 + Math.sin(hover) * (.088 + activity * .073) + activity * .13);
      const restY = thresholdY + Math.cos(hover * .67) * (5 + activity * 8);
      const free = explore(view, column, row, time, index);
      const next = explore(view, column, row, time + .042, index);
      const arch = leavesThroughArch ? archSwim([thresholdX, thresholdY], layout, depth, retreat) : undefined;
      const x = lerp(restX, arch?.x ?? lerp(thresholdX, free.x, distance), release);
      const y = lerp(restY, arch?.y ?? lerp(thresholdY, free.y, distance), release);

      const shove = 1 - smooth(.61 + delay, .91 + delay * .68, trip);
      const horizontal = (next.x - free.x) / view.width / .042 + shove * (column - .50) * .28;
      const vertical = (next.y - free.y) / view.height / .042 + shove * (row - .50) * .19;
      const away = (next.depth - free.depth) / .042;
      const facing = Math.atan2(-away * .14, horizontal * 1.6);
      const roomYaw = arch ? .26 + retreat * .86 : facing;
      const roomPitch = arch ? -arch.angle : Math.atan2(-vertical, Math.max(.085, Math.abs(horizontal))) * .70;
      const idleYaw = Math.sin(hover) * (1.03 + activity * .42) + phase * .37;
      const steering = smooth(.02, .90, release);
      const yaw = idleYaw + Math.atan2(Math.sin(roomYaw - idleYaw), Math.cos(roomYaw - idleYaw)) * steering;
      const pitch = lerp(Math.sin(hover * .67) * .18, roomPitch, steering);
      const effort = (.23 + rate * .12 + activity * .21) + Math.sin(release * Math.PI) * .27;

      const pose = frames[index];
      const ease = pose.rendered && delta ? 1 - Math.exp(-delta * 6.6) : 1;
      pose.yaw += Math.atan2(Math.sin(yaw - pose.yaw), Math.cos(yaw - pose.yaw)) * ease;
      pose.pitch += (pitch - pose.pitch) * ease;
      pose.stroke += delta * (2.9 + effort * 3.7) * (.81 + index * .031);
      pose.clock += delta;

      // Split the individual mesh poses across frames to keep the canvas inexpensive.
      if (!pose.rendered || pose.clock >= .056 + (index % 3) * .013) {
        const {fish, raster} = coats[coat];
        const {brush, canvas} = pose;
        fish.root.rotation.set(.13 + Math.sin(hover * .77) * .20, pose.yaw, pose.pitch, 'ZXY');
        fish.animate(time + phase, effort, 0, phase + pose.stroke);
        brush.clearRect(-canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
        raster.draw(brush, 0, 0, .48 + depth * .16, .29);
        brush.globalCompositeOperation = 'source-atop';
        brush.fillStyle = '#21454b44';
        brush.fillRect(-canvas.width / 2, -canvas.height / 2, canvas.width, canvas.height);
        brush.globalCompositeOperation = 'source-over';
        pose.rendered = true;
        pose.clock = 0;
      }

      const recession = smooth(.36, 1, retreat);
      const scale = size * lerp(width / 295, unit * (.79 + free.depth * .24), drawingDepth) * (1 - recession * .81);
      const opacity = lerp(.60 + depth * .19, .94, drawingDepth) * (1 - smooth(.76, 1, retreat));
      const {canvas} = pose;
      const paint = (alpha: number) => {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(scale, scale * (coat === 2 ? .86 : 1));
        ctx.globalAlpha = opacity * alpha;
        ctx.drawImage(canvas, -canvas.width / 2, -canvas.height / 2);
        ctx.restore();
      };
      const out = smooth(.12, .82, release);
      if (out < 1) paint(1 - out);
      if (out > 0) foreground.push(() => paint(out));
    });
    ctx.restore();
    paintHardware();
    foreground.forEach(paint => paint());
  }

  return {draw, dispose: () => coats.forEach(({fish}) => fish.dispose())};
}
