import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Group, Mesh, MeshStandardMaterial,
  SphereGeometry, SRGBColorSpace, Vector3,
} from 'three';

const TAU = Math.PI * 2;
const profile = [
  [-1.22, .001, .001, .004], [-1.12, .068, .067, .018], [-.96, .117, .097, .036],
  [-.76, .19, .139, .048], [-.53, .284, .192, .053], [-.25, .354, .233, .049],
  [.06, .391, .262, .032], [.37, .374, .268, .013], [.63, .326, .251, -.015],
  [.84, .263, .223, -.046], [1.01, .196, .187, -.073],
  [1.16, .134, .141, -.098], [1.24, .09, .107, -.109], [1.27, .001, .001, -.115],
];

function makeSkin() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const body = ctx.createLinearGradient(0, 0, 0, 512);
  body.addColorStop(0, '#13383f');
  body.addColorStop(.2, '#1b6170');
  body.addColorStop(.46, '#0b333d');
  body.addColorStop(.62, '#246978');
  body.addColorStop(.84, '#174752');
  body.addColorStop(1, '#13383f');
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 1024, 512);

  for (let row = -1; row <= 16; row++) {
    for (let col = 0; col < 24; col++) {
      const x = col * 34 + row % 2 * 17;
      const y = row * 32;
      if (x > 744) continue;
      const shine = (Math.sin(col * 4.71 + row * 7.1) + 1) / 2;
      const gradient = ctx.createLinearGradient(x, y - 16, x + 27, y + 18);
      gradient.addColorStop(0, '#081d26');
      gradient.addColorStop(.48, `rgb(${22 + shine * 14}, ${64 + shine * 46}, ${78 + shine * 45})`);
      gradient.addColorStop(1, '#286376');
      ctx.beginPath();
      ctx.moveTo(x - 13, y - 14);
      ctx.quadraticCurveTo(x + 4, y - 18, x + 16, y - 8);
      ctx.quadraticCurveTo(x + 23, y + 3, x + 12, y + 13);
      ctx.quadraticCurveTo(x + 2, y + 19, x - 13, y + 14);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();
      ctx.lineWidth = .85;
      ctx.strokeStyle = shine > .8 ? '#be8a59' : '#669294';
      ctx.stroke();
    }
  }

  const bronze = ctx.createLinearGradient(738, 0, 1024, 0);
  bronze.addColorStop(0, '#172e37');
  bronze.addColorStop(.18, '#5a4938');
  bronze.addColorStop(.48, '#94744c');
  bronze.addColorStop(.7, '#584b3a');
  bronze.addColorStop(1, '#9b7348');
  ctx.fillStyle = bronze;
  ctx.fillRect(746, 0, 278, 512);
  for (let band = 0; band < 3; band++) {
    const x = 782 + band * 68;
    ctx.beginPath();
    ctx.moveTo(x - 14, 0);
    ctx.lineTo(x + 19, 112);
    ctx.lineTo(x - 10, 256);
    ctx.lineTo(x + 19, 400);
    ctx.lineTo(x - 14, 512);
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#142c34';
    ctx.stroke();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = band === 0 ? '#ff7a52' : '#cba67b';
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function makeFinTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const light = ctx.createLinearGradient(0, 0, 0, 128);
  light.addColorStop(0, '#542b30');
  light.addColorStop(.35, '#a93e30');
  light.addColorStop(.77, '#e76a3b');
  light.addColorStop(1, '#934449');
  ctx.fillStyle = light;
  ctx.fillRect(0, 0, 256, 128);
  for (let index = 0; index < 25; index++) {
    ctx.strokeStyle = index % 3 ? '#fa966259' : '#ffd49d98';
    ctx.lineWidth = index % 3 ? 1 : 1.6;
    ctx.beginPath();
    ctx.moveTo(index * 10.65, 0);
    ctx.lineTo(index * 10.65 + 1.4, 128);
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

type Surface = (u: number, v: number) => [number, number, number];

function surface(columns: number, rows: number, point: Surface, fin = false) {
  const positions = [];
  const uv = [];
  const indices = [];
  for (let row = 0; row <= rows; row++) {
    const v = row / rows;
    for (let column = 0; column <= columns; column++) {
      const u = column / columns;
      positions.push(...point(u, v));
      uv.push(fin ? v : u, fin ? u : v);
      if (column < columns && row < rows) {
        const index = row * (columns + 1) + column;
        const next = index + columns + 1;
        indices.push(index, index + 1, next, next, index + 1, next + 1);
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

function bodyGeometry() {
  return surface(36, 32, (u, v) => {
    const index = Math.min(profile.length - 2, Math.floor(u * (profile.length - 1)));
    const f = u * (profile.length - 1) - index;
    const [x, height, width, shift] = profile[index].map((value, axis) => value + (profile[index + 1][axis] - value) * f);
    const angle = -v * TAU;
    return [x, shift + Math.cos(angle) * height, Math.sin(angle) * width];
  });
}

function makeAbyssSkin(dream = false, archive = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;
  const body = ctx.createLinearGradient(0, 0, 0, canvas.height);
  const colors = archive
    ? ['#403c3a', '#79593d', '#bd8d59', '#e2b57a', '#b79461', '#655743', '#403c3a']
    : dream
    ? ['#764d7a', '#ad779a', '#e0adc1', '#ffe1b8', '#ead0e9', '#b89ec9', '#764d7a']
    : ['#14284c', '#355785', '#557cb0', '#87d3dc', '#6677aa', '#3b648b', '#14284c'];
  [0, .19, .37, .50, .65, .80, 1].forEach((stop, index) => body.addColorStop(stop, colors[index]));
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let row = 0; row < 19; row++) {
    for (let col = 0; col < 29; col++) {
      const x = col * 23 + row % 2 * 11;
      const y = row * 22;
      const sheen = .5 + .5 * Math.sin(col * 2.39 + row * 7.8);
      ctx.strokeStyle = `rgba(${archive ? '255,222,165' : dream ? '255,225,213' : '169,215,249'}, ${.19 + sheen * .35})`;
      ctx.lineWidth = .7;
      ctx.beginPath();
      ctx.moveTo(x - 6, y - 7);
      ctx.quadraticCurveTo(x + 12, y - 6, x + 9, y + 7);
      ctx.quadraticCurveTo(x + 5, y + 11, x - 5, y + 8);
      ctx.stroke();
      if (row % 5 === 2 && col < 24 && col % 2 === 0) {
        ctx.fillStyle = archive ? '#ffdaa0' : dream ? '#ffe7d4' : '#bcfbff';
        ctx.beginPath();
        ctx.arc(x + 7, y + 1, 1.4 + sheen * 2.35, 0, TAU);
        ctx.fill();
      }
    }
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function makeAbyssFin(dream = false, archive = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 127, 0, 0);
  grad.addColorStop(0, archive ? '#544c46' : dream ? '#8c5b9b' : '#4b689d');
  grad.addColorStop(.35, archive ? '#906746' : dream ? '#bd86b3' : '#609aca');
  grad.addColorStop(.77, archive ? '#ad936a' : dream ? '#e6b7d1' : '#9a9de7');
  grad.addColorStop(1, archive ? '#dfc192' : dream ? '#ffe3b9' : '#c1f3ff');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  for (let ray = 0; ray < 23; ray++) {
    ctx.strokeStyle = ray % 3 === 0 ? '#ddf9ff9a' : '#b1deff58';
    ctx.beginPath();
    ctx.moveTo(ray * 11.6, 0);
    ctx.quadraticCurveTo(ray * 11.5 + 4, 63, ray * 11.6, 128);
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function makeGardenSkin(gold: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const body = ctx.createLinearGradient(0, 0, 0, 256);
  body.addColorStop(0, gold ? '#bd672f' : '#c9aa7e');
  body.addColorStop(.40, gold ? '#f8c36e' : '#fff1d7');
  body.addColorStop(.70, gold ? '#e99851' : '#eadbc5');
  body.addColorStop(1, gold ? '#bd672f' : '#c9aa7e');
  ctx.fillStyle = body;
  ctx.fillRect(0, 0, 512, 256);
  for (const [x, y, rx, ry, angle] of [
    [109, 19, 32, 45, -.27], [229, 39, 49, 45, .28], [336, 65, 32, 33, -.5],
    [407, 18, 34, 45, .35], [189, 205, 29, 25, .2], [306, 240, 47, 34, -.22],
  ]) {
    ctx.beginPath();
    for (let step = 0; step <= 32; step++) {
      const t = step / 32 * TAU;
      const edge = 1 + .13 * Math.cos(t * 5 + x) + .07 * Math.sin(t * 7 - y);
      const u = Math.cos(t) * rx * edge;
      const v = Math.sin(t) * ry * edge;
      const px = x + u * Math.cos(angle) - v * Math.sin(angle);
      const py = y + u * Math.sin(angle) + v * Math.cos(angle);
      if (!step) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    const patch = ctx.createLinearGradient(x - rx, y - ry, x + rx, y + ry);
    patch.addColorStop(0, gold ? '#d88b40' : '#bd452b');
    patch.addColorStop(.60, gold ? '#ffdc9a' : '#f0894d');
    patch.addColorStop(1, gold ? '#de9551' : '#b63627');
    ctx.fillStyle = patch;
    ctx.fill();
  }
  for (let row = 0; row < 19; row++) {
    ctx.beginPath();
    for (let col = 0; col < 29; col++) {
      const x = col * 18 + row % 2 * 9;
      const y = row * 14;
      ctx.moveTo(x - 5, y - 5);
      ctx.quadraticCurveTo(x + 11, y, x - 5, y + 5);
    }
    ctx.lineWidth = .75;
    ctx.strokeStyle = '#fff5cc4f';
    ctx.stroke();
  }
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createKoiMesh(style: 'reactor' | 'abyss' | 'dreamcore' | 'zen' | 'zen-gold' | 'archive' = 'reactor') {
  const root = new Group();
  const abyss = style !== 'reactor';
  const dream = style === 'dreamcore';
  const archive = style === 'archive';
  const garden = style === 'zen' || style === 'zen-gold';
  const skin = garden ? makeGardenSkin(style === 'zen-gold') : abyss ? makeAbyssSkin(dream, archive) : makeSkin();
  const membrane = garden ? skin : abyss ? makeAbyssFin(dream, archive) : makeFinTexture();
  const armor = new MeshStandardMaterial({map: skin, roughness: .41, metalness: .34,
    emissive: archive ? 0x725a43 : garden ? 0x8f562b : dream ? 0xc479ae : abyss ? 0x4d9bc6 : 0x103c42, emissiveIntensity: abyss ? .34 : .23, side: DoubleSide});
  const finMaterial = new MeshStandardMaterial({map: membrane, color: archive || garden ? 0xffddb4 : dream ? 0xffe6f3 : abyss ? 0xd0e9ff : 0xffb689, roughness: .49, metalness: .18,
    emissive: archive ? 0x695440 : garden ? 0x916137 : dream ? 0xc58bd3 : abyss ? 0x617ed3 : 0x9b301c, emissiveIntensity: abyss ? .33 : .18, side: DoubleSide});
  const eyeCase = new MeshStandardMaterial({color: dream ? 0x8b667e : abyss ? 0x7488a3 : 0xac7547, roughness: .29, metalness: .57});
  const eyeLight = new MeshStandardMaterial({color: archive ? 0xc99759 : garden ? 0x744e35 : dream ? 0xffdd9b : abyss ? 0xb8faff : 0xffa44f,
    emissive: archive || garden ? 0x261d18 : dream ? 0xffba86 : abyss ? 0x6fe5f8 : 0xff522c, emissiveIntensity: 1.7, roughness: .24});
  const pupil = new MeshStandardMaterial({color: abyss ? 0x0e1b37 : 0x281018,
    emissive: abyss ? 0x205878 : 0xf62715, emissiveIntensity: .27, roughness: .27});
  const eyeGlint = new MeshStandardMaterial({color: abyss ? 0xe0fbff : 0xffd3aa,
    emissive: abyss ? 0x72f7fb : 0xff823c, emissiveIntensity: 1.15});
  const sphere = new SphereGeometry(1, 18, 12);

  function detail(parent: Group, material: MeshStandardMaterial, x: number, y: number, z: number, rx: number, ry: number, rz: number) {
    const mesh = new Mesh(sphere, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(rx, ry, rz);
    parent.add(mesh);
  }

  const body = bodyGeometry();
  const bodyRest = new Float32Array(body.getAttribute('position').array);
  root.add(new Mesh(body, armor));
  for (const side of [-1, 1]) {
    if (abyss) {
      detail(root, eyeCase, .88, .091, side * .202, .094, .082, .045);
      detail(root, eyeLight, .904, .098, side * .231, .067, .061, .028);
      detail(root, pupil, .923, .100, side * .252, .039, .043, .017);
      detail(root, eyeGlint, .937, .117, side * .265, .014, .016, .008);
    } else {
      detail(root, eyeCase, .88, .091, side * .193, .127, .116, .067);
      detail(root, eyeLight, .902, .099, side * .244, .086, .085, .042);
      detail(root, pupil, .927, .099, side * .273, .042, .048, .02);
      detail(root, eyeGlint, .937, .117, side * .289, .021, .022, .009);
      detail(root, eyeCase, 1.216, -.117, side * .048, .053, .032, .062);
    }
  }

  const tailPivot = new Group();
  root.add(tailPivot);
  const tail = surface(16, 14, (u, v) => {
    const angle = (v - .5) * 2;
    const edge = Math.abs(angle);
    const lobes = Math.sin(Math.PI * edge) ** 1.2;
    const x = abyss ? -(.67 + (1 - edge ** 1.6) * .33 + .07 * Math.sin(v * TAU * 4)) * u
      : -(.51 + edge * .14 + lobes * .42) * u;
    return [x, angle * (.045 + .52 * u) + .04 * u, .075 * Math.sin(v * TAU) * u];
  }, true);
  tailPivot.add(new Mesh(tail, finMaterial));

  const dorsal = surface(10, 16, (u, v) => {
    const edge = Math.sin(Math.PI * v) ** .68;
    return [.45 - v * 1.27 - u * .19 * edge, .365 - v * .163 + u * .34 * edge, .04 * Math.sin(v * TAU) * u];
  }, true);
  root.add(new Mesh(dorsal, finMaterial));

  const pectorals = [-1, 1].map(side => {
    const pivot = new Group();
    pivot.position.set(.41, -.12, side * .225);
    const fin = surface(10, 12, (u, v) => {
      const edge = Math.sin(Math.PI * v) ** .7;
      return [-u * (.46 + .17 * edge), -u * (.12 + v * .30), side * u * (.12 + edge * .29)];
    }, true);
    pivot.add(new Mesh(fin, finMaterial));
    root.add(pivot);
    return pivot;
  });

  const lower = [-1, 1].map(side => {
    const pivot = new Group();
    pivot.position.set(-.36, -.19, side * .104);
    const fin = surface(8, 10, (u, v) => {
      const edge = Math.sin(Math.PI * v);
      return [-u * (.26 + .2 * v), -u * (.12 + edge * .19), side * u * (.05 + edge * .07)];
    }, true);
    pivot.add(new Mesh(fin, finMaterial));
    root.add(pivot);
    return pivot;
  });
  const dorsalRest = new Float32Array(dorsal.getAttribute('position').array);
  const tailRest = new Float32Array(tail.getAttribute('position').array);
  let stroke = 0;
  let strokeEffort = 0;

  function wave(x: number, effort: number) {
    const amount = Math.max(0, (.79 - x) / 2.01);
    return amount * amount * Math.sin(stroke - x * 3.6) * (.064 + .18 * effort);
  }

  function deform(geometry: BufferGeometry, rest: Float32Array, amount: (x: number, y: number) => number) {
    const position = geometry.getAttribute('position') as BufferAttribute;
    for (let index = 0; index < position.count; index++) {
      const offset = index * 3;
      position.setZ(index, rest[offset + 2] + amount(rest[offset], rest[offset + 1]));
    }
    position.needsUpdate = true;
    geometry.computeVertexNormals();
  }

  function animate(time: number, effort: number, delta: number, strokePhase?: number) {
    strokeEffort = effort;
    stroke = strokePhase ?? stroke + delta * (3.25 + effort * 3.55);
    deform(body, bodyRest, x => wave(x, effort));
    deform(dorsal, dorsalRest, (x, y) => wave(x, effort) + Math.max(0, y - .38) * .14 * Math.sin(stroke * .81 + x * 7));
    const tailZ = wave(-1.20, effort);
    tailPivot.position.set(-1.2, .02, tailZ);
    tailPivot.rotation.y = Math.atan2(wave(-1.34, effort) - tailZ, .14);
    deform(tail, tailRest, (x, y) => x * x * (.07 + effort * .10) * Math.sin(stroke - x * 6 + y));
    pectorals.forEach((fin, index) => {
      const sign = index === 0 ? -1 : 1;
      fin.rotation.x = sign * (.13 + Math.sin(time * (index === 0 ? 3.5 : 3.75) + index * .65) * (.10 + effort * .13));
      fin.rotation.y = sign * Math.sin(time * 2.45 + index * .9) * .14;
    });
    lower.forEach((fin, index) => {
      fin.position.z = (index === 0 ? -1 : 1) * .104 + wave(-.36, effort);
      fin.rotation.x = Math.sin(stroke * .51 + index) * .12;
    });
  }

  const contact = new Vector3();
  const approach = new Vector3();
  const view = new Vector3();
  function restraintPoint(core: Vector3) {
    const x = -.25;
    root.worldToLocal(approach.copy(core));
    root.worldToLocal(view.copy(root.position).setZ(root.position.z + 300));
    // Bias the attachment toward the visible flank while still facing the core.
    const angle = Math.atan2(approach.z + view.z * 1.65, approach.y + view.y * 1.65);
    return root.localToWorld(contact.set(
      x, .049 + Math.cos(angle) * .36,
      wave(x, strokeEffort) + Math.sin(angle) * .237,
    ));
  }

  return {root, animate, restraintPoint, dispose() {
    root.traverse(object => {
      if (object instanceof Mesh && object.geometry !== sphere) object.geometry.dispose();
    });
    sphere.dispose();
    for (const material of [armor, finMaterial, eyeCase, eyeLight, pupil, eyeGlint]) material.dispose();
    skin.dispose();
    if (membrane !== skin) membrane.dispose();
  }};
}
