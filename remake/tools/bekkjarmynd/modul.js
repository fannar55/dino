// New models on a turntable: a plain light room with the film's own light, one model at a time, turned to any side. The files come from
// AssetHub through the ignored folder qa/remake/bekkjarmynd/modul/ (tools/bekkjarmynd-modul.mjs in the video repo copies them there).
// shoot.mjs drives it with --page modul.html, as it does the film.
import * as T from 'three';
import { GLTFLoader } from '../../../dist/vendor/GLTFLoader.js';
import { createStage } from './stage.js';

const params = new URLSearchParams(location.search);
const [width, height] = (params.get('size') ?? '720x900').split('x').map(Number);
const canvas = document.getElementById('view');
try {
  const stage = createStage(canvas, { width, height });
  const { scene, camera } = stage;
  scene.fog = null;
  scene.traverse(o => { if (o.isMesh) o.visible = false; }); // the film's sky: only its light is wanted here
  const room = new T.Mesh(new T.SphereGeometry(600, 32, 16), new T.MeshBasicMaterial({ color: '#d9dcdf', side: T.BackSide, depthWrite: false }));
  room.renderOrder = -1;
  const floor = new T.Mesh(new T.CircleGeometry(1, 64).rotateX(-Math.PI / 2), new T.ShadowMaterial({ opacity: 0.32 }));
  floor.receiveShadow = true;
  const table = new T.Group();
  scene.add(room, floor, table);
  const loader = new GLTFLoader();
  const film = {
    T, stage, table, model: null, size: null,
    /**
     * Loads a model, stands it on the ground in the middle and gives its true size. `yaw` turns its front to the camera. A bird and a
     * whale are shown equally big (1.3 m), so that the light and the shadows treat them alike.
     */
    async load(url, { height: tall, length, yaw = 0 } = {}) {
      table.clear();
      const { scene: root, parser } = await loader.loadAsync(url);
      let triangles = 0;
      root.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; triangles += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; for (const m of [o.material].flat()) if (m.map) m.map.anisotropy = 8; } });
      const inner = new T.Group();
      inner.add(root);
      inner.rotation.y = yaw * Math.PI / 180;
      inner.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(inner, true), size = box.getSize(new T.Vector3());
      const scale = tall ? tall / size.y : length / Math.max(size.x, size.z), shown = 1.3 / Math.max(size.x, size.y, size.z);
      const middle = box.getCenter(new T.Vector3());
      inner.position.set(-middle.x, -box.min.y, -middle.z);
      const holder = new T.Group();
      holder.add(inner);
      holder.scale.setScalar(shown);
      table.add(holder);
      table.rotation.y = 0;
      const world = size.clone().multiplyScalar(shown);
      floor.scale.setScalar(Math.max(world.x, world.y, world.z) * 4);
      stage.focus.centre.set(0, world.y / 2, 0);
      stage.focus.radius = Math.max(world.x, world.y, world.z) * 1.05;
      Object.assign(film, { model: root, size: world });
      return { size: size.toArray().map(n => +(n * scale).toFixed(3)), raw: size.toArray().map(n => +n.toFixed(3)), triangles, images: (parser.json.images ?? []).length, meshes: (parser.json.meshes ?? []).length, materials: (parser.json.materials ?? []).map(m => m.name) };
    },
    /** The camera in front, a little above, so that the whole turn fits: `lift` is its height in parts of the model's. */
    frame({ fov = 20, lift = 0.62, margin = 1.04, aim = 0.5 } = {}) {
      const { x, y, z } = film.size, wide = Math.hypot(x, z);
      camera.fov = fov;
      camera.near = 0.01;
      const t = Math.tan(fov * Math.PI / 360), far = Math.max(y / 2 / t, wide / 2 / (t * camera.aspect)) * margin + wide / 2;
      camera.position.set(0, y * lift + far * 0.10, far);
      camera.lookAt(0, y * aim, 0);
      camera.far = far * 40;
      room.scale.setScalar(far * 20 / 600); // always inside the lens's reach, always behind the model
      camera.updateProjectionMatrix();
    },
    turn(degrees) { table.rotation.y = degrees * Math.PI / 180; table.updateMatrixWorld(true); },
  };
  window.__film = film;
  window.__shot = (type = 'image/jpeg', quality = 0.94) => canvas.toDataURL(type, quality).split(',')[1];
  window.__ready = true;
} catch (error) {
  window.__failed = String(error?.stack ?? error);
  console.error(error);
}
