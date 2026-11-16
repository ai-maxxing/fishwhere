type Point = { x: number; y: number };

function noise(seed: number) {
  let value = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
  return ((value ^ (value >>> 16)) >>> 0) / 0xffffffff;
}

function traceBolt(path: Path2D, from: Point, to: Point, segments: number, spread: number, seed: number) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.hypot(dx, dy) || 1;
  const points = [];
  path.moveTo(from.x, from.y);
  for (let step = 1; step < segments; step++) {
    const progress = (step + (noise(seed + step * 2) - .5) * .54) / segments;
    const bend = (noise(seed + step * 2 + 1) - .5) * spread * Math.sin(Math.PI * progress) ** .55;
    const x = from.x + dx * progress - dy / length * bend;
    const y = from.y + dy * progress + dx / length * bend;
    points.push({x, y});
    path.lineTo(x, y);
  }
  path.lineTo(to.x, to.y);
  return points;
}

export function electricArc(
  ctx: CanvasRenderingContext2D, from: Point, to: Point, seed: number,
  intensity: number, color: 'cyan' | 'violet', forks = 2, width = 1,
) {
  if (intensity < .025) return;
  const distance = Math.hypot(to.x - from.x, to.y - from.y);
  const segments = Math.max(5, Math.min(24, Math.ceil(distance / 12)));
  const trunk = new Path2D();
  const points = traceBolt(trunk, from, to, segments, Math.min(58, distance * .24), seed);
  const branches = new Path2D();
  const angle = Math.atan2(to.y - from.y, to.x - from.x);

  for (let index = 0; index < forks; index++) {
    const start = points[Math.floor((index + 1) * points.length / (forks + 1))];
    const spread = (index % 2 ? -1 : 1) * (.53 + noise(seed + 38 + index) * .75);
    const branchAngle = angle + spread;
    const length = Math.min(68, distance * (.18 + noise(seed + 64 + index) * .18));
    const end = { x: start.x + Math.cos(branchAngle) * length, y: start.y + Math.sin(branchAngle) * length };
    const branch = traceBolt(branches, start, end, Math.max(3, Math.ceil(length / 9)), length * .42, seed + index * 73 + 131);
    if (length > 30) {
      const joint = branch[0];
      traceBolt(branches, joint, {
        x: joint.x + Math.cos(branchAngle + spread * .56) * length * .46,
        y: joint.y + Math.sin(branchAngle + spread * .56) * length * .46,
      }, 3, 8, seed + index * 97 + 173);
    }
  }

  const glow = color === 'cyan' ? '61,163,255' : '194,75,255';
  const plasma = color === 'cyan' ? '117,218,255' : '224,144,255';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.globalAlpha = Math.min(1, intensity);
  ctx.strokeStyle = `rgba(${glow},.16)`;
  ctx.lineWidth = 20 * width;
  ctx.stroke(trunk);
  ctx.strokeStyle = `rgba(${glow},.43)`;
  ctx.lineWidth = 7.5 * width;
  ctx.stroke(trunk);
  ctx.lineWidth = 3.5 * width;
  ctx.stroke(branches);
  ctx.strokeStyle = `rgba(${plasma},.82)`;
  ctx.lineWidth = 2.6 * width;
  ctx.stroke(trunk);
  ctx.lineWidth = .92 * width;
  ctx.stroke(branches);
  ctx.strokeStyle = '#ecf8ff';
  ctx.lineWidth = 1.25 * width;
  ctx.stroke(trunk);
  ctx.restore();
}
