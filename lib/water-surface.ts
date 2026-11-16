// Refract the artwork in adjoining strips. Each source edge is shared by the
// strips above and below it so the vertical motion stays continuous.
export function drawSurfaceRefraction(
  ctx: CanvasRenderingContext2D,
  image: HTMLImageElement | HTMLCanvasElement,
  left: number, top: number, right: number, bottom: number,
  time: number, amplitude: number,
) {
  const height = bottom - top;
  const width = right - left;
  const strips = 40;
  const step = height / strips;
  const sourceWidth = 'naturalWidth' in image ? image.naturalWidth : image.width;
  const margin = left >= amplitude && right + amplitude <= sourceWidth ? 0 : amplitude * 1.1;
  const verticalAmplitude = Math.min(amplitude * .50, height * .035);

  const sourceY = (depth: number) => {
    const envelope = depth * Math.min(1, (1 - depth) * 8);
    const wave = Math.sin(depth * 26 + time * 2.4) * .66 + Math.sin(depth * 12 + time * 1.55) * .34;
    return top + depth * height + wave * envelope * verticalAmplitude;
  };

  let sourceTop = top;
  for (let index = 0; index < strips; index++) {
    const depth = (index + .5) / strips;
    const lateral = Math.sin(depth * 23 - time * 2.3) * .62 + Math.sin(depth * 12 + time * 1.37) * .38;
    const slip = lateral * depth * amplitude;
    const sourceBottom = sourceY((index + 1) / strips);
    ctx.drawImage(image, left + margin + slip, sourceTop, width - 2 * margin, sourceBottom - sourceTop,
      left, top + index * step, width, step);
    sourceTop = sourceBottom;
  }
}
