import { createKoiMesh } from './reactor-koi-mesh';
import { createSoftwareKoi } from './reactor-software';
import { halo, smooth } from './reactor-environment';
import { wide, tall, gateCrossing, fallStart, fishArrival, sequenceEnd, type DreamcoreLayout, type Point } from './dreamcore-layout';
import { createDreamcoreEnvironment } from './dreamcore-environment';
import { drawSanctum } from './dreamcore-sanctum';
import { drawFishSplash, drawWaterfall, waterfallPoint } from './dreamcore-waterfall';
import { drawGateForeground, drawGateStream, inletPoint, outletPoint } from './dreamcore-stream';

const TAU = Math.PI * 2;

function easeBetween(start: Point, end: Point, t: number): Point {
  return [start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * t];
}

function fishPose(layout: DreamcoreLayout, time: number, progress: number, release: number, swimTime: number) {
  const [ox, oy] = layout.orb;
  const [lx, ly] = layout.landing;
  const idle = time * .69;
  const curiosity = smooth(.15, .49, progress);
  const rest: Point = [ox + 29 * Math.sin(idle) + curiosity * 10, oy + 16 * Math.sin(idle * 1.63)];
  if (release < fishArrival) {
    // The fish travels along the same curves as the water, then tips into the fall outside the island.
    const go = smooth(1.23, gateCrossing + .63, release) / smooth(1.23, gateCrossing + .63, gateCrossing);
    const approach = inletPoint(layout, Math.min(1, go));
    const exit = Math.max(0, Math.min(1, (release - gateCrossing) / (fallStart - gateCrossing)));
    const fall = smooth(fallStart, fishArrival, release);
    const depth = fall ** 1.10;
    let point = easeBetween(rest, approach, smooth(1.12, 2.0, release));
    if (release >= fallStart) point = waterfallPoint(layout, depth);
    else if (release >= gateCrossing) point = outletPoint(layout, exit);
    const bank = .15 * Math.sin(idle + .8) * (1 - smooth(1, 2.4, release))
      - .21 * Math.sin(go * Math.PI) * Math.cos(go * Math.PI);
    return {
      point, scale: 159 - Math.min(1, go) * 17 - depth * 26,
      roll: Math.sin(time * .94) * .13,
      pitch: bank - smooth(fallStart - .44, fallStart + .65, release) * 1.46,
      yaw: .58 * Math.sin(idle + .28) * (1 - smooth(1.22, 2.02, release)) + Math.sin(depth * 11) * depth * .14,
      effort: .22 + .23 * curiosity + .31 * Math.sin(Math.min(1, go) * Math.PI) + .15 * depth,
      submerged: smooth(.03, .36, fall) * .52,
    };
  }

  const wideSea = layout.width > 1000;
  const radius = wideSea ? 285 : 178;
  const depth = wideSea ? 43 : 55;
  const angle = swimTime * .54;
  const entry = smooth(0, .7, swimTime);
  function seaPoint(age: number): Point {
    const phase = age * .54;
    return [
      lx - radius * (1 - Math.cos(phase)),
      ly + Math.sin(phase) * depth + smooth(0, 1.2, age) * 38,
    ];
  }
  const point = seaPoint(swimTime);
  const ahead = seaPoint(swimTime + .025);
  const horizontal = ahead[0] - point[0];
  const vertical = point[1] - ahead[1];
  const bank = 1 - smooth(-.55, .55, horizontal / Math.hypot(horizontal, vertical));
  return {
    point,
    scale: 116 + entry * (4 + 5 * Math.sin(angle)),
    roll: Math.sin(time * .94) * .13 + entry * bank * Math.PI,
    pitch: Math.atan2(vertical, horizontal),
    yaw: entry * (.14 + .10 * Math.cos(angle)),
    effort: .43 + .19 * Math.abs(Math.sin(angle)),
    submerged: .52 + entry * .23,
  };
}

function setCamera(ctx: CanvasRenderingContext2D, width: number, height: number, layout: DreamcoreLayout,
  release: number, fishX: number,
) {
  const lower = smooth(fallStart - .16, fishArrival + .46, release);
  const base = Math.max(width / layout.width, height / layout.height);
  const scale = Math.max(width / layout.width, base * (1 - lower * .065));
  const viewHeight = height / scale;
  const viewWidth = width / scale;
  const initialTop = Math.max(0, (layout.height - viewHeight) * (layout.width < 1000 ? .44 : .5));
  const endingTop = Math.min(layout.landing[1] - viewHeight * .74, layout.gate[1] - viewHeight * .12);
  const finalTop = Math.min(Math.max(endingTop, layout.landing[1] + 112 - viewHeight), layout.bottom - viewHeight);
  const top = Math.max(0, initialTop + (finalTop - initialTop) * lower);
  const focus = layout.width / 2 + (layout.width < 1000 ? 19 : 57) * lower;
  const centerLeft = focus - viewWidth / 2;
  const follow = smooth(gateCrossing - 1, fallStart, release);
  const rightSubject = layout.gate[0] + layout.gateWidth * 1.1 + (layout.landing[0] - layout.gate[0]) * follow;
  const framing = Math.max(centerLeft, rightSubject - viewWidth);
  const swimFraming = framing + (Math.min(framing, fishX - viewWidth * .22) - framing)
    * smooth(fishArrival, sequenceEnd, release);
  const left = Math.max(0, Math.min(layout.width - viewWidth, swimFraming));
  ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale);
}

export function createDreamcoreScene() {
  const koi = createKoiMesh('dreamcore');
  const raster = createSoftwareKoi(koi.root);
  const landscape = createDreamcoreEnvironment();
  let pitch = 0;
  let yaw = 0;
  let previousRelease = sequenceEnd;
  let swimTime = Math.PI / .54;

  function draw(ctx: CanvasRenderingContext2D, width: number, height: number, portrait: boolean,
    sky: HTMLImageElement | undefined, sea: HTMLImageElement | undefined, time: number, delta: number, progress: number, release: number,
  ) {
    const layout = portrait ? tall : wide;
    const [ox, oy] = layout.orb;
    const [gx, gy] = layout.gate;
    if (release < sequenceEnd) swimTime = Math.max(0, release - fishArrival);
    else if (!delta && previousRelease < sequenceEnd) swimTime = Math.PI / .54;
    else swimTime = Math.max(sequenceEnd - fishArrival, swimTime + delta);
    previousRelease = release;
    const fish = fishPose(layout, time, progress, release, swimTime);
    const [x, y] = fish.point;
    const influence = 1 - Math.exp(-delta * 6);
    const turn = fish.pitch - pitch;
    pitch += Math.atan2(Math.sin(turn), Math.cos(turn)) * (delta ? influence : 1);
    yaw += (fish.yaw - yaw) * (delta ? influence : 1);
    const gateOpen = smooth(1.25, 3.8, release);
    const inlet = Math.max(Math.min(.96, progress * 1.21 + smooth(.02, .21, progress) * .09), smooth(.1, 3.32, release));
    const outlet = smooth(2.95, fallStart - .22, release);
    const drained = smooth(2.63, fallStart - .29, release);
    const reach = smooth(fallStart - .31, fishArrival - .43, release);
    const residualFall = smooth(fishArrival, fishArrival + .64, release);
    const flow = smooth(fallStart - .34, fallStart + 1.1, release) * (1 - residualFall);
    const streamOff = smooth(fishArrival - .23, fishArrival, release);
    setCamera(ctx, width, height, layout, release, x);
    landscape.drawSky(ctx, layout, sky);
    const seaReveal = smooth(fallStart - .1, fishArrival - 1.26, release);
    if (seaReveal > 0) {
      ctx.save();
      ctx.globalAlpha = seaReveal;
      landscape.drawSea(ctx, layout, sea, time);
      ctx.restore();
    }
    landscape.drawClouds(ctx, layout, sky, time, gateOpen, false);
    landscape.drawArchitecture(ctx, layout, time, progress, gateOpen);
    const pulse = Math.sin(TAU * 0.5 * smooth(.14, 1.46, release)) * (1 - smooth(.76, 1.55, release));
    if (pulse > .001) {
      const t = smooth(.24, 1.44, release);
      halo(ctx, ox + (gx - ox) * t, oy + (gy - oy) * t - Math.sin(Math.PI * t) * 26,
        84, 28, '255,222,165', pulse * .48);
    }
    if (progress > .10 && release < .001) {
      const t = (time * .27) % 1;
      const light = smooth(.10, .32, progress) * Math.sin(t * Math.PI) ** 2;
      halo(ctx, ox + (gx - ox) * t, oy + (gy - oy) * t - Math.sin(Math.PI * t) * 28, 45, 15, '255,220,162', light * .28);
    }

    drawGateStream(ctx, layout, time, inlet, drained, outlet, Math.max(smooth(.02, .24, progress) * .83, gateOpen) * (1 - streamOff), flow);
    drawWaterfall(ctx, layout, time, residualFall, reach, flow);
    const paintFish = () => {
      const underwater = smooth(fishArrival, fishArrival + .42, release);
      ctx.save();
      ctx.globalAlpha = 1 - underwater * .28;
      halo(ctx, x, y + 4, fish.scale * .47, fish.scale * .23, '196,218,255', .18 + underwater * .16);
      koi.root.position.set(x, -y, 38);
      koi.root.rotation.set(fish.roll, yaw, pitch, release >= fishArrival ? 'ZYX' : 'ZXY');
      koi.root.scale.setScalar(fish.scale / 3.45);
      koi.animate(time, fish.effort, delta);
      raster.draw(ctx, x, y, fish.submerged, .54);
      ctx.restore();

      if (underwater > 0) {
        ctx.save();
        ctx.globalAlpha = underwater * .35;
        for (let i = 0; i < 3; i++) {
          const offset = 12 + i * 12;
          const bend = Math.sin(time * 2.1 + i * 3);
          ctx.beginPath();
          ctx.ellipse(x - 8 + bend * 12, y + offset * .24, 22 + i * 5, 3 + i * 1.3, 0, .08, Math.PI * .84);
          ctx.strokeStyle = '#c0e7f8';
          ctx.lineWidth = 1.2 - i * .21;
          ctx.stroke();
        }
        ctx.restore();
      }
    };
    drawSanctum(ctx, sky, layout.orb, layout.radius, time, progress, release, paintFish);
    if (sky && release >= gateCrossing - .42) drawGateForeground(ctx, layout, sky);
    landscape.drawClouds(ctx, layout, sky, time, gateOpen, true);
    if (release >= fishArrival) drawFishSplash(ctx, layout.landing, swimTime);
  }

  return {draw, dispose: koi.dispose};
}
