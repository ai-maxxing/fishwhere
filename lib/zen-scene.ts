import { smooth } from './reactor-environment';
import { createKoiMesh } from './reactor-koi-mesh';
import { createSoftwareKoi } from './reactor-software';
import { tallGarden, wideGarden, type Point } from './zen-layout';
import { drawPetals } from './zen-petals';
import { drawCascade, drawChannelFlow, drawSluice, outline, refractPool, ripples } from './zen-water';

const TAU = Math.PI * 2;

function mix(a: Point, b: Point, t: number): Point {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

function spline(points: readonly Point[], progress: number, endControl = points[points.length - 1]): Point {
  const segment = Math.min(points.length - 2, Math.floor(progress * (points.length - 1)));
  const t = progress * (points.length - 1) - segment;
  const a = points[Math.max(0, segment - 1)], b = points[segment];
  const c = points[segment + 1], d = points[segment + 2] ?? endControl;
  function axis(i: 0 | 1) {
    return .5 * ((2 * b[i]) + (-a[i] + c[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t ** 2
      + (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t ** 3);
  }
  return [axis(0), axis(1)];
}

function ellipse([x, y]: Point, rx: number, ry: number, angle: number): Point {
  return [x + Math.cos(angle) * rx, y + Math.sin(angle) * ry];
}

function makeFish(variant: 'zen' | 'zen-gold') {
  const koi = createKoiMesh(variant);
  const raster = createSoftwareKoi(koi.root);
  let heading: number | undefined;

  function draw(ctx: CanvasRenderingContext2D, point: Point, direction: Point, time: number, delta: number,
    size: number, effort: number, depth: number, alpha = 1,
  ) {
    const [x, y] = point;
    const [dx, dy] = direction;
    const facing = Math.atan2(-dy, dx);
    heading ??= facing;
    const distance = Math.hypot(dx, dy);
    if (distance > .001) {
      const turn = facing - heading;
      const response = delta > 0 ? 1 - Math.exp(-delta * 12 - distance * 1.2) : 1;
      heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * response;
    }
    const dive = -.17 + Math.sin(time * 1.32) * .07;
    koi.root.position.set(x, -y, 36);
    // The nose is on local +X. Apply the screen heading last so the nose follows the swim direction at any roll.
    koi.root.rotation.set(.86 + Math.sin(time * 1.84) * .093, dive, heading, 'ZYX');
    koi.root.scale.setScalar(size / 3.45);
    koi.animate(time, effort, delta);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(12,33,28,.16)';
    ctx.beginPath();
    ctx.ellipse(x + 4, y + 6, size * .38, size * .11, -heading, 0, TAU);
    ctx.fill();
    raster.draw(ctx, x, y, depth, .38);
    ctx.restore();
  }

  return {draw, dispose: koi.dispose};
}

export function createZenScene() {
  const fish = makeFish('zen');
  const gold = makeFish('zen-gold');
  const silver = makeFish('zen');
  const surface = document.createElement('canvas');
  const water = surface.getContext('2d')!;
  let artwork = '';
  let lastRefraction = -10;
  let landscape = wideGarden;
  let pond = new Path2D();
  let upper = new Path2D();
  let channel = new Path2D();
  let pondTime = 0;
  let previousTrip = 0;
  let previousPosition: Point | undefined;
  let releaseRoute: Point[] | undefined;
  const pondEntry = .88;
  const pondSpeed = .36;
  const releaseDuration = 7.2;

  function draw(ctx: CanvasRenderingContext2D, image: HTMLImageElement, width: number, height: number,
    time: number, delta: number, level: number, trip: number,
  ) {
    const worldWidth = image.naturalWidth;
    const worldHeight = image.naturalHeight;
    const portrait = worldHeight > worldWidth;
    if (artwork !== image.currentSrc) {
      landscape = portrait ? tallGarden : wideGarden;
      pond = outline(landscape.pond);
      upper = outline(landscape.upperWater);
      channel = outline(landscape.channel);
      previousPosition = undefined;
      releaseRoute = undefined;
      surface.width = Math.round(worldWidth * .63);
      surface.height = Math.round(worldHeight * .63);
      lastRefraction = -10;
      artwork = image.currentSrc;
    }

    const base = Math.max(width / worldWidth, height / worldHeight);
    const worldViewWidth = width / base;
    const worldViewHeight = height / base;
    const point = (t: number) => spline(landscape.route, t);
    const [poolX, poolY] = landscape.pool;
    const ready = smooth(.04, .92, level);
    const angle = time * .79;
    const steady = (t: number) => ellipse([poolX + ready * (portrait ? 26 : 32), poolY],
      portrait ? 44 : 51, portrait ? 16 : 13, t);
    const [center, rx, ry, entryAngle] = landscape.swim;
    const main = (t: number) => ellipse(center, rx, ry, t);
    const entry = main(entryAngle);
    const entryTangent: Point = [-rx * Math.sin(entryAngle), ry * Math.cos(entryAngle)];
    const lastWaypoint = landscape.route[landscape.route.length - 1];
    // Match both the direction and speed of the free-swim ellipse.
    const tangentScale = 2 * pondSpeed * pondEntry * releaseDuration / landscape.route.length;
    const endControl: Point = [
      lastWaypoint[0] + entryTangent[0] * tangentScale, lastWaypoint[1] + entryTangent[1] * tangentScale,
    ];
    releaseRoute ??= [previousPosition ?? steady(angle), ...landscape.route.slice(1), entry];
    const depart = Math.min(1, trip / pondEntry);
    const cruising = smooth(.72, .96, trip);
    if (trip < 1 && previousTrip === 1) {
      // Use the nearest turn of the ellipse when returning to the channel.
      const drift = pondTime * pondSpeed;
      pondTime = Math.atan2(Math.sin(drift), Math.cos(drift)) / pondSpeed;
    } else if (trip === 1 && previousTrip === 1) {
      pondTime += delta;
    }
    if (trip <= pondEntry) pondTime = 0;
    const loop = entryAngle + (Math.max(0, trip - pondEntry) * releaseDuration + pondTime * smooth(pondEntry, 1, trip)) * pondSpeed;
    const route = releaseRoute;
    const routePosition = (position: number) => spline(route, position * position * (2 - position), endControl);
    const pondPosition = trip >= pondEntry ? main(loop) : routePosition(depart);
    const approach = steady(angle);
    const koiPoint = mix(approach, pondPosition, smooth(0, .19, trip));
    const ahead = trip === 0 ? steady(angle + .025) : trip >= pondEntry
      ? main(loop + .018) : routePosition(Math.min(1, depart + .008));
    const direction: Point = previousPosition && (delta > 0 || trip === previousTrip)
      ? [koiPoint[0] - previousPosition[0], koiPoint[1] - previousPosition[1]]
      : [ahead[0] - koiPoint[0], ahead[1] - koiPoint[1]];
    previousPosition = koiPoint;
    previousTrip = trip;
    if (trip === 0) releaseRoute = undefined;
    const homeFocus = worldWidth * .53;
    const follow = 1 - smooth(1.15, 1.43, width / height);
    const later = smooth(.16, .72, trip);
    const focus = homeFocus + (koiPoint[0] - homeFocus) * follow * .72 * later;
    const left = Math.max(0, Math.min(worldWidth - worldViewWidth, focus - worldViewWidth / 2));
    const sceneY = worldHeight / 2 + (koiPoint[1] - worldHeight / 2) * later * .52;
    const top = Math.max(0, Math.min(worldHeight - worldViewHeight, sceneY - worldViewHeight / 2));

    ctx.setTransform(base, 0, 0, base, -left * base, -top * base);
    ctx.drawImage(image, 0, 0);
    if (time - lastRefraction >= .075) {
      water.resetTransform();
      water.clearRect(0, 0, surface.width, surface.height);
      water.scale(surface.width / worldWidth, surface.height / worldHeight);
      refractPool(water, image, pond, portrait ? 857 : 443, worldHeight, time * .76, portrait ? 22 : 25);
      refractPool(water, image, upper, portrait ? 692 : 350, portrait ? 865 : 449, time, 8);
      lastRefraction = time;
    }
    ctx.drawImage(surface, 0, 0, worldWidth, worldHeight);

    landscape.falls.forEach((fall, index) => {
      drawCascade(ctx, fall, time + index * .67, index === 0 ? .34 : .08 + ready * .92);
    });
    drawChannelFlow(ctx, channel, point, time, ready);

    // The pond's resident koi keep their own pace while the task fish approaches.
    ctx.save();
    ctx.clip(pond);
    landscape.companions.forEach(([center, rx, ry], index) => {
      const pace = time * (index ? -.56 : .45) + index * 1.57;
      const [x, y] = ellipse(center, rx, ry, pace);
      const next = ellipse(center, rx, ry, pace + (index ? -.05 : .05));
      const visitor = index ? silver : gold;
      visitor.draw(ctx, [x, y], [next[0] - x, next[1] - y], time + index * 4, delta, (portrait ? 74 : 78) + index * 14,
        .35, .76, index ? .63 : .73);
      ripples(ctx, x - 6, y, time + index, 46, .16);
    });
    ctx.restore();

    const crossing = smooth(.14, .28, depart) * (1 - smooth(.67, .95, depart));
    const size = (portrait ? 96 : 119) - crossing * 25 + cruising * 6;
    fish.draw(ctx, koiPoint, direction, time, delta, size, .30 + crossing * .44 + cruising * .18, .51, .89);
    ripples(ctx, koiPoint[0] + 5, koiPoint[1] + 3, time + .37, size * .51, .23);
    const opening = Math.max(ready, smooth(.01, .21, trip));
    drawSluice(ctx, landscape.gate, opening);
    drawPetals(ctx, worldWidth, worldHeight, time);
  }

  return {draw, dispose() { fish.dispose(); gold.dispose(); silver.dispose(); }};
}
