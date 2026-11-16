import { Color, Matrix3, Mesh, MeshStandardMaterial, Vector3, type Group, type Texture } from 'three';

const key = new Vector3(.24, .53, .81).normalize();
const rim = new Vector3(-.78, .29, -.55).normalize();
const half = key.clone().add(new Vector3(0, 0, 1)).normalize();

type TexturePixels = {data: Uint8ClampedArray; width: number; height: number};

function texturePixels(texture: Texture): TexturePixels {
  const canvas = texture.image as HTMLCanvasElement;
  return canvas.getContext('2d')!.getImageData(0, 0, canvas.width, canvas.height);
}

function channel(value: number) {
  return value > .0031308 ? 1.055 * value ** (1 / 2.4) - .055 : 12.92 * value;
}

// Rasterize the same deformed meshes with a depth buffer when WebGL is unavailable.
export function createSoftwareKoi(root: Group, width = 352, height = 234) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const image = ctx.createImageData(width, height);
  const depth = new Float32Array(width * height);
  const meshes: Mesh[] = [];
  const textures = new Map<Texture, TexturePixels>();
  root.traverse(object => {
    if (!(object instanceof Mesh)) return;
    meshes.push(object);
    const map = (object.material as MeshStandardMaterial).map;
    if (map && !textures.has(map)) textures.set(map, texturePixels(map));
  });
  const vertex = new Vector3();
  const normal = new Vector3();
  const matrix = new Matrix3();
  const color = new Color();
  const emissive = new Color();
  const coordinates = new Float32Array(Math.max(...meshes.map(mesh => mesh.geometry.attributes.position.count)) * 6);

  function draw(painter: CanvasRenderingContext2D, x: number, y: number, submersion: number, power: number) {
    const pixels = image.data;
    pixels.fill(0);
    depth.fill(-Infinity);
    root.updateMatrixWorld(true);
    for (const mesh of meshes) {
      const {position, normal: normals, uv} = mesh.geometry.attributes;
      const indices = mesh.geometry.index!.array;
      const material = mesh.material as MeshStandardMaterial;
      const texture = material.map && textures.get(material.map);
      color.copy(material.color).convertLinearToSRGB();
      emissive.copy(material.emissive).convertLinearToSRGB().multiplyScalar(material.emissiveIntensity);
      const baseRed = color.r * 255, baseGreen = color.g * 255, baseBlue = color.b * 255;
      const glowRed = 63 * channel(emissive.r), glowGreen = 46 * channel(emissive.g), glowBlue = 58 * channel(emissive.b);
      matrix.getNormalMatrix(mesh.matrixWorld);

      for (let index = 0; index < position.count; index++) {
        const offset = index * 6;
        vertex.fromBufferAttribute(position, index).applyMatrix4(mesh.matrixWorld);
        normal.fromBufferAttribute(normals, index).applyNormalMatrix(matrix);
        if (material.side === 2 && normal.z < 0) normal.negate();
        coordinates[offset] = vertex.x - x + width / 2;
        coordinates[offset + 1] = -vertex.y - y + height / 2;
        coordinates[offset + 2] = vertex.z;
        coordinates[offset + 3] = Math.max(0, normal.dot(key));
        coordinates[offset + 4] = Math.max(0, normal.dot(rim));
        coordinates[offset + 5] = Math.max(0, normal.dot(half)) ** (7 + (1 - material.roughness) * 20);
      }
      for (let index = 0; index < indices.length; index += 3) {
        const i0 = indices[index], i1 = indices[index + 1], i2 = indices[index + 2];
        const a = i0 * 6, b = i1 * 6, c = i2 * 6;
        const ax = coordinates[a], ay = coordinates[a + 1];
        const bx = coordinates[b], by = coordinates[b + 1];
        const cx = coordinates[c], cy = coordinates[c + 1];
        const determinant = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy);
        if (Math.abs(determinant) < .001 || (material.side === 0 && determinant > 0)) continue;
        const left = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
        const right = Math.min(width - 1, Math.ceil(Math.max(ax, bx, cx)));
        const top = Math.max(0, Math.floor(Math.min(ay, by, cy)));
        const bottom = Math.min(height - 1, Math.ceil(Math.max(ay, by, cy)));
        const w0x = (by - cy) / determinant;
        const w0y = (cx - bx) / determinant;
        const w1x = (cy - ay) / determinant;
        const w1y = (ax - cx) / determinant;
        const u0 = uv.getX(i0), u1 = uv.getX(i1), u2 = uv.getX(i2);
        const v0 = uv.getY(i0), v1 = uv.getY(i1), v2 = uv.getY(i2);
        for (let py = top; py <= bottom; py++) {
          for (let px = left; px <= right; px++) {
            const dx = px + .5 - cx, dy = py + .5 - cy;
            const w0 = dx * w0x + dy * w0y, w1 = dx * w1x + dy * w1y;
            const w2 = 1 - w0 - w1;
            if (w0 < 0 || w1 < 0 || w2 < 0) continue;
            const offset = py * width + px;
            const z = w0 * coordinates[a + 2] + w1 * coordinates[b + 2] + w2 * coordinates[c + 2];
            if (z <= depth[offset]) continue;
            depth[offset] = z;
            const diffuse = w0 * coordinates[a + 3] + w1 * coordinates[b + 3] + w2 * coordinates[c + 3];
            const edge = w0 * coordinates[a + 4] + w1 * coordinates[b + 4] + w2 * coordinates[c + 4];
            const specular = (w0 * coordinates[a + 5] + w1 * coordinates[b + 5] + w2 * coordinates[c + 5]) * (30 + material.metalness * 105);
            let red = baseRed, green = baseGreen, blue = baseBlue;
            if (texture) {
              const tx = Math.min(texture.width - 1, Math.floor((w0 * u0 + w1 * u1 + w2 * u2) * texture.width));
              const ty = Math.min(texture.height - 1, Math.floor((1 - w0 * v0 - w1 * v1 - w2 * v2) * texture.height));
              const texel = (ty * texture.width + tx) * 4;
              red *= texture.data[texel] / 255;
              green *= texture.data[texel + 1] / 255;
              blue *= texture.data[texel + 2] / 255;
            }
            const shadow = .38 + diffuse * (.9 - submersion * .27);
            const violet = (.24 + power * .35) * edge;
            pixels[offset * 4] = red * (shadow + violet * .7) + specular + glowRed;
            pixels[offset * 4 + 1] = green * (shadow + violet * .67 + submersion * .13) + specular * .86 + glowGreen;
            pixels[offset * 4 + 2] = blue * (shadow + violet + submersion * .37) + specular * .91 + glowBlue;
            pixels[offset * 4 + 3] = 255;
          }
        }
      }
    }
    ctx.putImageData(image, 0, 0);
    painter.drawImage(canvas, x - width / 2, y - height / 2);
  }
  return {draw};
}
