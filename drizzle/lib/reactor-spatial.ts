import {
  AmbientLight, DirectionalLight, Group, HemisphereLight, OrthographicCamera,
  PointLight, Scene, WebGLRenderer,
} from 'three';
import { reactor, releaseWater, smooth } from './reactor-environment';
import { createKoiMesh } from './reactor-koi-mesh';
import { createPlasma, reactorCore } from './reactor-plasma';
import { createSoftwareKoi } from './reactor-software';
import type { FishPose } from './reactor-fish';

export function createReactorSpatial() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
  const renderer = context ? new WebGLRenderer({canvas, context, alpha: true, antialias: true}) : undefined;
  const scene = new Scene();
  const camera = new OrthographicCamera(0, 1, 1, 0, 1, 2600);
  camera.position.z = 1600;
  const plasmaGroup = new Group();
  scene.add(plasmaGroup);
  const plasma = createPlasma(plasmaGroup, !!renderer);
  const koi = createKoiMesh();
  scene.add(koi.root);
  let software = renderer ? undefined : createSoftwareKoi(koi.root);
  scene.add(new AmbientLight(0x8c9dc8, .67));
  scene.add(new HemisphereLight(0xb8d8ff, 0x6750a6, 1.2));
  const key = new DirectionalLight(0xffd0c2, 2.0);
  key.position.set(135, 220, 350);
  scene.add(key);
  const rim = new DirectionalLight(0x6476ff, 2.1);
  rim.position.set(-260, 75, -210);
  scene.add(rim);
  const fieldLight = new PointLight(0x8179ff, 0, 0, 1);
  fieldLight.position.set(reactor.x, -reactor.y, 60);
  scene.add(fieldLight);
  let lastWidth = 0;
  let lastHeight = 0;
  let lastScale = 0;
  let lastX = NaN;
  let lastY = NaN;

  function draw(
    painter: CanvasRenderingContext2D, width: number, height: number, scale: number, offsetX: number, offsetY: number,
    pose: FishPose, time: number, delta: number, pulse: number, progress: number, breakAge: number, releaseAge: number,
  ) {
    const useWebGL = renderer && !renderer.getContext().isContextLost();
    if (useWebGL && (width !== lastWidth || height !== lastHeight || scale !== lastScale || offsetX !== lastX || offsetY !== lastY)) {
      if (width !== lastWidth || height !== lastHeight) renderer.setSize(width, height, false);
      lastWidth = width;
      lastHeight = height;
      lastScale = scale;
      lastX = offsetX;
      lastY = offsetY;
      camera.left = -offsetX / scale;
      camera.right = (width - offsetX) / scale;
      camera.top = offsetY / scale;
      camera.bottom = (offsetY - height) / scale;
      camera.updateProjectionMatrix();
    }

    const submerged = smooth(releaseWater.y - 12, releaseWater.y + 46, pose.y);
    key.intensity = 2.0 - submerged * .84;
    rim.intensity = 2.1 + submerged * .36;

    koi.root.position.set(pose.x, -pose.y, pose.z);
    koi.root.rotation.set(pose.roll, pose.yaw, pose.pitch, 'ZXY');
    koi.root.scale.setScalar(pose.size * (1 + (pose.z - 40) * .00065) / 3.44);
    koi.animate(time, pose.effort, delta);
    const fish = koi.restraintPoint(reactorCore);
    const brightness = plasma.update(time, fish, progress, breakAge, releaseAge, !!useWebGL);
    plasma.drawSpill(painter, fish);
    fieldLight.intensity = 45 + 120 * pulse + 270 * brightness;
    if (!useWebGL) {
      software ??= createSoftwareKoi(koi.root);
      plasma.drawSoftware(painter, fish, false);
      software.draw(painter, pose.x, pose.y, submerged, Math.max(pulse, brightness));
      plasma.drawSoftware(painter, fish, true);
      return;
    }
    renderer.render(scene, camera);

    painter.save();
    painter.resetTransform();
    painter.drawImage(renderer.domElement, 0, 0);
    painter.restore();
  }

  return {draw, usesSoftware: () => !renderer || renderer.getContext().isContextLost(), dispose() {
    plasma.dispose();
    koi.dispose();
    renderer?.dispose();
    renderer?.forceContextLoss();
  }};
}
