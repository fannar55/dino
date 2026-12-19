import * as THREE from 'three';
import { shedLeaves } from './kafli1-touch.js';
import { visitor } from './kafli1-visitors.js';
import { glint } from './kafli1-fx.js';
import { eyesOf } from '../engine/eyelids.js';
import { keepLeaf } from '../engine/book/travel-leaf.js';

const arc = t => t > 0 && t < 1 ? Math.sin(t * Math.PI) : 0;
const local = (x, y, z = 0) => ({ actor: 'mosi', part: 'feet', offset: [x, y, z], local: true });

// Local to Mosi in this chapter. His eyes and eyebrows are painted in the
// skin. A very small displacement before skinning lets the brow lift and
// the eyes converge on the leaf, without moving the eyelids or the jaw.
export function expression(actor, reduced) {
  const face = eyesOf(actor.model);
  const pose = new THREE.Vector4();
  if (reduced || !actor.world.renderer || !face?.mesh.material?.isMeshStandardMaterial) return { pose, stop() {} };
  const { mesh } = face;
  const source = mesh.material;
  const material = source.clone();
  material.customProgramCacheKey = () => source.customProgramCacheKey() + '-mosi-expression';
  material.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile.call(material, shader, renderer);
    if (!shader.uniforms.uEyeCentre) return;
    shader.uniforms.uExpression = { value: pose };
    shader.vertexShader = `
      uniform vec4 uExpression;
      uniform vec3 uEyeCentre[2], uEyeRight[2], uEyeDown[2], uEyeNormal[2], uEyeSize[2];
    ` + shader.vertexShader.replace('#include <morphtarget_vertex>', `
      #include <morphtarget_vertex>
      for (int i = 0; i < 2; ++i) {
        vec3 d = position - uEyeCentre[i];
        float width = max(0.0001, uEyeSize[i].x);
        float y = dot(d, uEyeDown[i]) / max(0.0001, uEyeSize[i].y);
        float x = dot(d, uEyeRight[i]) / width;
        float depth = dot(d, uEyeNormal[i]) / width;
        float front = 1.0 - smoothstep(0.45, 1.12, abs(depth));
        float lid = 1.0 - smoothstep(0.18, 0.95, x*x + y*y);
        float brow = 1.0 - smoothstep(0.15, 1.42, length(vec2(x * 0.68, y + 1.94)));
        float inward = sign(dot(uEyeCentre[1-i] - uEyeCentre[i], uEyeRight[i]));
        vec3 gaze = uEyeRight[i] * (uExpression.x + inward * uExpression.w) - uEyeDown[i] * uExpression.y;
        transformed += front * width * (lid * gaze - brow * uEyeDown[i] * uExpression.z);
      }
    `);
  };
  mesh.material = material;
  return { pose, stop() { mesh.material = source; material.dispose(); } };
}

// A second layer over the authored performance. Keep story targets (the
// pollen, the saddle and the butterfly) first in line for every single tap.
export function befriend(c, { horn, other, brow, nose, tail }) {
  const { s, world, reduced, mosi: { raw: mosi }, egill: { raw: egill } } = c;
  const { camera } = world;
  const face = expression(mosi, reduced);
  const base = new THREE.Vector3();
  const alongHorn = (tip, k) => out => tip(out).lerp(brow(base), k);
  const zones = [
    ['horn', horn, 0.264], ['horn2', other, 0.262],
    ['horn2', alongHorn(other, 0.41), 0.239], ['horn', alongHorn(horn, 0.62), 0.299],
    ['horn', brow, 0.314], ['head', 'mosi.head', 0.87], ['head', nose, 0.51],
    ['belly', local(0.52, 1.52), 0.82], ['belly', local(-0.6, 1.58), 0.76],
    ['tail', tail, 0.52], ['tail', local(-2.85, 1.5), 0.49],
  ];
  const ray = new THREE.Raycaster();
  const p = new THREE.Vector3();
  let last = -Infinity, response = '', xAim = 0, yAim = 0, focus = -Infinity;
  let inhaleAt = -Infinity, inhaleFor = 1, achoo = -Infinity, landed = -Infinity;
  let eyesUntil = -Infinity, petAgain = 0, leafAt = -Infinity;
  const canvas = world.renderer?.domElement;
  const enabled = () => !s.seeking && !s.journal.isOpen && !world.clock?.paused && c.scene >= 2 &&
    c.scene <= 6 && !c.tutorial && !c.reading;
  function hit(x, y) {
    if (!enabled()) return null;
    ray.setFromCamera({ x, y }, camera);
    for (const zone of zones) {
      const [, at, r] = zone;
      world.resolvePoint(at, p);
      if (ray.ray.distanceSqToPoint(p) <= r * r) return zone;
    }
    return null;
  }
  function respond(part, point, x) {
    if (s.time - last < 0.26 || s.time - achoo < 0.85) return;
    last = s.time;
    response = part;
    s.sfx('friend', { part, pan: 0.68 * x });
    if (part === 'head') {
      mosi.closeEyes(0.97, { duration: 0.18 });
      eyesUntil = last + 0.77;
      petAgain = last + 1.18;
    } else {
      mosi.blink();
      if (part.startsWith('horn')) glint(c, point, 0.43, part);
    }
  }
  function move(e) {
    if (reduced || !enabled() || !canvas?.getBoundingClientRect) return;
    const box = canvas.getBoundingClientRect();
    const x = 2 * (e.clientX - box.left) / box.width - 1;
    const y = 1 - 2 * (e.clientY - box.top) / box.height;
    if (!c.tickling && (c.scene === 3 || c.scene === 4)) {
      focus = s.time;
      xAim = x;
      yAim = y;
    }
    if (!e.buttons || s.time <= petAgain || c.tickling) return;
    const zone = hit(x, y);
    if (zone?.[0] === 'head') respond('head', zone[1], x);
  }
  canvas?.addEventListener?.('pointermove', move);
  mosi.setOverlay((dt, { head, pitchNeck, pitchHead }) => {
    const now = s.time;
    if (eyesUntil > 0 && now > eyesUntil) {
      mosi.openEyes({ duration: 0.28 });
      eyesUntil = -Infinity;
    }
    if (reduced || c.scene > 6) { face.pose.set(0, 0, 0, 0); return; }
    const t = now - last;
    const k = arc(t / 1.09);
    const lift = arc((now - inhaleAt) / inhaleFor);
    const sneeze = arc((now - achoo) / 0.48);
    const bob = arc((now - landed) / 0.66) - 1.4 * arc((now - (c.startled ?? -10)) / 0.62);
    const laugh = response === 'belly' ? k * Math.abs(Math.sin(10 * t)) : 0;
    const follow = THREE.MathUtils.smoothstep(1.54 - (now - focus), 0, 1) * (c.tickling ? 0 : 1);
    const press = response === 'head' ? k : 0;
    const inspect = THREE.MathUtils.smoothstep(now - leafAt, 0, 0.33) * arc((now - leafAt) / 2.36);
    const glance = follow * (eyesUntil > now ? 0 : 1);
    face.pose.set(0.12 * glance * xAim, 0.09 * glance * yAim - 0.085 * inspect,
      0.31 * lift + 0.21 * k + 0.26 * inspect - 0.14 * sneeze, 0.19 * inspect);
    mosi.model.position.y = 0.009 * Math.sin(now * 2.2) + 0.073 * laugh - 0.061 * bob;
    if (lift || sneeze || press || k || follow || bob) {
      pitchNeck(5 * lift - 6 * sneeze - 4 * press + 5 * laugh - 3 * bob);
      pitchHead(7 * lift - 9 * sneeze + 5 * follow * yAim + 4 * k);
      if (head) {
        head.rotateY((response === 'tail' ? 0.38 : response === 'horn2' ? -0.12 : 0.105) * k - 0.085 * follow * xAim);
        head.rotateX(0.1 * press + 0.037 * laugh);
      }
    }
  });
  return {
    followLeaf(x, y) {
      if (!enabled() || reduced || c.tickling) return;
      focus = s.time;
      xAim = THREE.MathUtils.clamp(x * 1.45, -1, 1);
      yAim = THREE.MathUtils.clamp(y, -1, 1);
    },
    bookmark() { return keepLeaf(c, nose(new THREE.Vector3())); },
    tap(x, y) {
      const zone = hit(x, y);
      if (!zone) return false;
      respond(zone[0], zone[1], x);
      return true;
    },
    breathe(seconds) {
      inhaleFor = seconds;
      inhaleAt = s.time;
      world.music?.setLevel?.(0.36, 0.4);
      if (reduced) return;
      s.after(Math.max(0, seconds - 0.83), () => s.sfx('whooshIn'));
      const leaves = shedLeaves(world, new THREE.Vector3(), new THREE.Vector3(), 0.09, 1);
      const pose = new THREE.Object3D();
      c.animate({ ...leaves, duration: seconds, step(age, t) {
        for (let i = 0; i < 3; i++) {
          const a = t * 5 + 2.09 * i;
          nose(pose.position);
          p.set(0.86 * Math.cos(a), 0.6 * Math.sin(a), 0.4).applyQuaternion(camera.quaternion);
          pose.position.addScaledVector(p, 1 - t);
          pose.rotation.set(i * 1.3, age * 5, a);
          pose.scale.setScalar(0.082 * arc(t));
          pose.updateMatrix();
          leaves.object.setMatrixAt(i, pose.matrix);
        }
        leaves.object.instanceMatrix.needsUpdate = true;
      } });
    },
    sneeze() {
      achoo = s.time;
      world.music?.setLevel?.(1, 1.25);
      if (reduced) return;
      const start = nose(new THREE.Vector3());
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
      const out = camera.position.clone().sub(start).normalize();
      c.ripple(start, 4);
      for (const side of [-1, 1]) {
        const origin = start.clone();
        const spray = shedLeaves(world, origin, right, side > 0 ? 0.104 : 0.077, side);
        c.animate({ ...spray, step(age, t) {
          origin.copy(start).addScaledVector(out, 1.28 * (1 - Math.exp(-age * 6))).addScaledVector(right, age * side);
          spray.step(age, t);
        } });
      }
      egill.setOverlay((dt, { pitchHead }) => {
        const k = arc((s.time - achoo) / 0.76);
        egill.model.rotation.z = k * 0.14;
        pitchHead(6 * k);
      });
      c.animate({ duration: 0.82, step() {}, end() { egill.setOverlay(null); } });
    },
    *leaf() {
      if (reduced) return;
      const shape = new THREE.Shape();
      shape.moveTo(0, -0.81);
      shape.bezierCurveTo(-0.78, -0.51, -0.5, 0.4, 0, 1.04);
      shape.bezierCurveTo(0.59, 0.26, 0.66, -0.57, 0, -0.81);
      const leaf = new THREE.Mesh(new THREE.ShapeGeometry(shape, 9), new THREE.MeshBasicMaterial({ color: '#8ec744', side: THREE.DoubleSide }));
      const vein = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.048, 1.75, 5), new THREE.MeshBasicMaterial({ color: '#ffec89' }));
      vein.position.set(0, -0.23, 0.028);
      leaf.add(vein);
      leaf.name = 'LeafOnNose';
      const at = out => {
        nose(out).lerp(camera.position, 0.071);
        out.y += 0.12;
        return out;
      };
      world.scene.add(leaf);
      leafAt = s.time;
      s.target('leaf', { point: at, radius: 0.37 });
      const flutter = c.animate({
        duration: 3.3,
        step(age) {
          at(leaf.position);
          leaf.position.y += 0.68 * Math.max(0, 1 - age / 0.56) ** 2;
          leaf.quaternion.copy(camera.quaternion);
          leaf.rotateZ(0.9 + 0.2 * Math.sin(age * 11));
          leaf.scale.setScalar(0.18);
        },
        end() {
          leaf.removeFromParent();
          leaf.geometry.dispose();
          leaf.material.dispose();
          vein.geometry.dispose();
          vein.material.dispose();
        },
      });
      let pause;
      try {
        yield s.race(s.tap('leaf'), s.wait(2.23));
        glint(c, at, 0.27, 'nose leaf');
        mosi.blink();
        pause = keepLeaf(c, leaf.position);
      } finally {
        flutter.cancel();
        leafAt = -Infinity;
        s.target('leaf', null);
      }
      if (pause) yield s.wait(pause);
    },
    settle() {
      landed = s.time;
      if (reduced) return;
      const size = c.saddle.size;
      c.animate({
        duration: 0.76,
        step(age, t) { c.saddle.size = size * (1 - 0.16 * Math.sin(age * 13) * (1 - t) ** 2); },
        end() { c.saddle.size = size; },
      });
    },
    guest() {
      if (!reduced) c.animate(visitor(world, horn, 1.74, -1, true));
    },
    stop() {
      face.stop();
      canvas?.removeEventListener?.('pointermove', move);
      mosi.setOverlay(null);
      if (eyesUntil > 0) mosi.openEyes();
    },
  };
}
