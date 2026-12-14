import * as THREE from 'three';
import { DONE, Handle } from './handle.js';

// Kambeðla's plates lighting up row by row (scene 9: a glow flower for each row, first at the head and
// then back along her body). The bake marks every plate vertex with its row in the glTF attribute
// _PLATEROW, which three's loader names `_platerow`: 0 off the plates, 1 to N on the back plates counted
// from the head. Each plate has vertices of its own, so a triangle is all of one row (at every character
// LOD level too: they share the full skin's attributes) and the edge of a lit plate is a crisp line.
//
// addPlateGlow(actor) gives the actor's skin its own copy of the material (actors made from one file
// share theirs) and patches that in onBeforeCompile: no draw call and no texture are added. Only a
// plate's own fragments change (its row is 1 or more; the rest of the body never does). A row has a
// level from 0 to 1. At 0 its plates are dull and grey, `dull` of the way to a darker grey; at 1 they have
// their own colour back and the lilac glow is added to their emissive light, which reads in daylight
// without bloom.
//
// Levels ease on the game clock in update(dt), so a scene pauses and seeks with them. Register the glow
// with world.effects (engine/effects.js) and main.js's frame loop calls it, after the actors. setRow and
// setAll return a Handle (handle.js) that finishes when the ease ends.

const ATTRIBUTE = '_platerow';
const SOFT_ATTRIBUTE = '_platemask';
export const MAX_ROWS = 8;
const DURATION = 0.8; // seconds a row takes to light
const GREY = 0.6; // an unlit plate heads for a grey this share of its own brightness
const PULSE_BASE = 2.6; // emissive boost so lit plates shine brightly in daylight
const PULSE_SWING = 0.75; // gentle breathing swing around PULSE_BASE
const PULSE_HZ = 1.1; // pulses per second
const KEY = 'plate-glow';
const SOFT_KEY = 'plate-glow-soft';
const CREST_KEY = 'plate-glow-crest';

const VERTEX_HEAD = `attribute float ${ATTRIBUTE};
flat varying float vPlateRow;
`;
const FRAGMENT_HEAD = `uniform float uRowLevel[ ${MAX_ROWS} ];
uniform vec3 uRowGlow[ ${MAX_ROWS} ];
uniform float uRowOwn[ ${MAX_ROWS} ];
uniform vec3 uPlateGlow;
uniform float uPlateDull;
uniform float uPlatePulse;
flat varying float vPlateRow;
`;
const SOFT_VERTEX_HEAD = `attribute float ${SOFT_ATTRIBUTE};
varying float vPlateMask;
`;
const SOFT_FRAGMENT_HEAD = `uniform float uRowLevel[ ${MAX_ROWS} ];
uniform vec3 uPlateGlow;
uniform float uPlatePulse;
varying float vPlateMask;
`;
// After the maps have made the colour and before the lights read it. Shader source stays ASCII.
const FRAGMENT_PLATES = `
	// The plates (plate-glow.js): only a plate's own fragments change.
	if ( vPlateRow > 0.5 ) {
		float plateLevel = uRowLevel[ int( clamp( vPlateRow + 0.5, 1.0, ${MAX_ROWS}.0 ) ) - 1 ];
		float plateGrey = ${GREY.toFixed(2)} * dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( plateGrey ), uPlateDull * ( 1.0 - plateLevel ) );
		totalEmissiveRadiance += uPlateGlow * plateLevel * uPlatePulse;
		// a row's own colour (setRowColour; 0 of it unless set): the glow moves from uPlateGlow toward it
		int plateRow = int( clamp( vPlateRow + 0.5, 1.0, ${MAX_ROWS}.0 ) ) - 1;
		totalEmissiveRadiance += ( uRowGlow[ plateRow ] - uPlateGlow ) * plateLevel * uPlatePulse * uRowOwn[ plateRow ];
	}
`;
// The three rows on the chapter-one Stegosaurus, measured in the skin's bind pose.
// The flower sends light from the base to the crest and on toward the tail. Colour
// stays on the textured skin once it has passed, with a warmer edge in grazing light.
const CREST_PLATES = `
	if ( vPlateRow > 0.5 ) {
		int row = int( clamp( vPlateRow + 0.5, 1.0, ${MAX_ROWS}.0 ) ) - 1;
		float level = uRowLevel[ row ];
		float luma = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
		float along = row == 0 ? (1.74 - vCrest.x) / 1.29 : (row == 1 ? (0.58 - vCrest.x) / 1.75 : (-1.05 - vCrest.x) / 1.69);
		float height = clamp( vCrest.y - (row == 1 ? 2.64 : (row == 0 ? 2.19 : 1.91)), 0.0, 1.0 );
		float wave = level * 1.52 - 0.86 * clamp( along, 0.0, 1.0 ) - 0.26 * height;
		float lit = mix( level, smoothstep( 0.0, 0.4, wave ), uCrestSweep );
		float edge = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
		float bright = 1.0 - smoothstep( 0.0, 0.2, abs( wave - 0.2 ) );
		diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.60 * luma ), uPlateDull * (1.0 - lit) );
		vec3 hue = mix( uPlateGlow, uRowGlow[ row ], uRowOwn[ row ] );
		float glow = 0.18 + 0.55 * height + 0.68 * luma + 0.32 * edge * edge;
		totalEmissiveRadiance += lit * (hue * uPlatePulse * glow + vec3( 0.62, 0.32, 0.12 ) * edge * edge * height);
		totalEmissiveRadiance += vec3( 1.0, 0.62, 0.16 ) * bright * uCrestSweep;
	}
`;
// Smoothly masked glow (e.g. Uggeðla's sail): interpolated mask prevents jagged triangle bleed onto the torso
// while preserving the sail's 3D shading and ribs.
const SOFT_FRAGMENT_PLATES = `
	// Smooth skin glow (plate-glow.js soft mode): feathered edge and shading-preserving bioluminescent tint.
	if ( vPlateMask > 0.002 ) {
		float plateLevel = uRowLevel[ 0 ] * vPlateMask;
		float luma = dot( diffuseColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
		vec3 sailTint = uPlateGlow * ( 0.42 + 0.95 * luma );
		diffuseColor.rgb = mix( diffuseColor.rgb, sailTint, clamp( plateLevel * 0.85, 0.0, 0.85 ) );
		float rim = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
		float glowBoost = ( 0.36 + 0.48 * rim * rim ) * ( 0.52 + 0.75 * luma );
		totalEmissiveRadiance += uPlateGlow * plateLevel * glowBoost * uPlatePulse;
	}
`;

// Where the patch goes in three's standard shader. A three that has renamed one would leave the plates grey (or not compile), so
// the patch checks them first, as the glow flowers do (world/props/glow-flower.js), and says so instead.
const ANCHORS = { vertex: ['void main() {'], fragment: ['void main() {', '#include <emissivemap_fragment>'] };

function patch(shader, uniforms, soft, crest) {
  const missing = [
    ...ANCHORS.vertex.filter(anchor => !shader.vertexShader.includes(anchor)).map(anchor => `"${anchor}" in the vertex shader`),
    ...ANCHORS.fragment.filter(anchor => !shader.fragmentShader.includes(anchor)).map(anchor => `"${anchor}" in the fragment shader`),
  ];
  if (missing.length) {
    console.warn(`[plate-glow] three's standard shader has changed: the plates cannot light (no ${missing.join(', no ')})`);
    return;
  }
  Object.assign(shader.uniforms, uniforms);
  if (soft) {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', () => `${SOFT_VERTEX_HEAD}void main() {\n\tvPlateMask = ${SOFT_ATTRIBUTE};`);
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', () => `${SOFT_FRAGMENT_HEAD}void main() {`)
      .replace('#include <emissivemap_fragment>', chunk => `${chunk}${SOFT_FRAGMENT_PLATES}`);
    return;
  }
  const extra = crest ? 'varying vec2 vCrest;\n' : '';
  shader.vertexShader = shader.vertexShader
    .replace('void main() {', () => `${VERTEX_HEAD}${extra}void main() {\n\tvPlateRow = ${ATTRIBUTE};${crest ? '\n\tvCrest = position.xy;' : ''}`);
  shader.fragmentShader = shader.fragmentShader
    .replace('void main() {', () => `${FRAGMENT_HEAD}${extra}${crest ? 'uniform float uCrestSweep;\n' : ''}void main() {`)
    .replace('#include <emissivemap_fragment>', chunk => `${chunk}${crest ? CREST_PLATES : FRAGMENT_PLATES}`);
}

// A copy of `source` that glows. clone() leaves the callbacks out, so the copy carries over what
// patched `source` before: its onBeforeCompile runs first, and its program cache key (the source of its
// onBeforeCompile, unless it set one) leads ours, so programs only match when every patch does.
function glowing(source, uniforms, soft, crest) {
  const material = source.clone();
  const earlier = source.onBeforeCompile;
  const earlierKey = source.customProgramCacheKey === THREE.Material.prototype.customProgramCacheKey
    ? () => earlier.toString()
    : () => source.customProgramCacheKey.call(material);
  material.onBeforeCompile = (shader, renderer) => {
    earlier.call(material, shader, renderer);
    patch(shader, uniforms, soft, crest);
  };
  material.customProgramCacheKey = () => `${earlierKey()}|${soft ? SOFT_KEY : crest ? CREST_KEY : KEY}`;
  return material;
}

const skinsBefore = new WeakMap(); // skin mesh -> the material it had before it glowed

const unit = (what, value) => {
  if (!Number.isFinite(value)) throw new TypeError(`The plates' ${what} is a number from 0 to 1, not ${String(value)}`);
  return Math.min(1, Math.max(0, value));
};
const seconds = value => {
  if (!Number.isFinite(value) || value < 0) throw new TypeError(`A plate glow lasts a number of seconds, not ${String(value)}`);
  return value;
};

/**
 * Make `actor`'s plates glow: { rows, setRow(index, level, { duration }), setAll(level, { duration }), update(dt) }.
 * Rows are counted from the head, from 0. Before any row is set the plates are dull and grey. `colour` is
 * the glow's; `dull` (0 to 1) is how far an unlit plate's own colour goes toward a darker grey.
 * `sweep` selects the shading for Kambeðla's crests in chapter 1. True runs the light from neck to tail,
 * false uses an even fade with the same colours. Omit it for the regular material.
 * Adding the glow to an actor that has one starts over from the skin's own material.
 */
export function addPlateGlow(actor, { colour = '#ab85c1', dull = 0.85, soft = false, base = null, sweep = null } = {}) {
  // The skin: the meshes with the attribute that are drawn with a standard material (a shadow caster
  // sharing the geometry, say, has another).
  const attrName = soft ? SOFT_ATTRIBUTE : ATTRIBUTE;
  const skins = [];
  actor.model.traverse(o => {
    if (o.isMesh && o.geometry.attributes[attrName] && o.material.isMeshStandardMaterial) skins.push(o);
  });
  let rows = 0;
  if (soft) {
    let any = false;
    for (const { geometry } of skins) {
      const attribute = geometry.attributes[attrName];
      for (let i = 0; i < attribute.count; i++) if (attribute.getX(i) > 0.002) { any = true; break; }
    }
    rows = any ? 1 : 0;
  } else {
    for (const { geometry } of skins) {
      const attribute = geometry.attributes[attrName];
      for (let i = 0; i < attribute.count; i++) rows = Math.max(rows, Math.round(attribute.getX(i)));
    }
  }
  if (rows < 1) throw new Error(`${actor.name} has no plates to light: no skin carries a ${attrName} attribute with a row of 1 or more`);
  if (rows > MAX_ROWS) throw new RangeError(`${actor.name} has ${rows} plate rows; at most ${MAX_ROWS} can glow`);

  const levels = new Float32Array(MAX_ROWS); // what the shader reads: one level per row
  let pulseTime = 0;
  let pulseHz = PULSE_HZ;
  const pulseBase = Number.isFinite(base) ? base : soft ? 1.1 : PULSE_BASE;
  const crest = sweep !== null && !soft; // false keeps the shading, with a uniform fade for reduced motion
  let pulseSwing = soft ? 0 : PULSE_SWING;
  const uniforms = {
    uRowLevel: { value: levels },
    uRowGlow: { value: Array.from({ length: MAX_ROWS }, () => new THREE.Color(colour)) },
    uRowOwn: { value: new Float32Array(MAX_ROWS) },
    uPlateGlow: { value: new THREE.Color(colour) },
    uPlateDull: { value: unit('dullness', dull) },
    uPlatePulse: { value: pulseBase },
  };
  if (crest) uniforms.uCrestSweep = { value: sweep ? 1 : 0 };
  for (const skin of skins) {
    const earlier = skinsBefore.get(skin);
    const own = earlier ?? skin.material;
    if (earlier) skin.material.dispose(); // the copy an earlier glow made
    skinsBefore.set(skin, own);
    skin.material = glowing(own, uniforms, soft, crest);
  }

  // Each ease moves some rows together, from where they were to their targets, over one duration. A row
  // is in one ease at a time: a new target takes it over, and an ease left with no rows is cancelled.
  const eases = new Set();
  let disposed = false;

  function release(index) {
    for (const ease of eases) if (ease.rows.delete(index) && !ease.rows.size) ease.handle.cancel();
  }

  function move(targets, duration, label) {
    const rowsMoving = new Map();
    for (const [index, to] of targets) {
      release(index);
      if (duration > 0 && levels[index] !== Math.fround(to)) rowsMoving.set(index, { from: levels[index], to });
      else levels[index] = to;
    }
    if (!rowsMoving.size) return DONE;
    const ease = { rows: rowsMoving, time: 0, duration, handle: null };
    ease.handle = new Handle(label, () => eases.delete(ease));
    eases.add(ease);
    return ease.handle;
  }

  return {
    rows,
    /** The glow's colour, a THREE.Color the shader reads: set it to light the plates in another colour (the game's card colours). */
    colour: uniforms.uPlateGlow.value,
    /** Ease row `index` (0 is the row nearest the head) to `level` (0 dull and grey, 1 lit) over `duration` seconds. */
    setRow(index, level, { duration = DURATION } = {}) {
      if (!Number.isInteger(index) || index < 0 || index >= rows) throw new RangeError(`${actor.name} has plate rows 0 to ${rows - 1}, not ${String(index)}`);
      return move([[index, unit('level', level)]], seconds(duration), `${actor.name} plate row ${index + 1}`);
    },
    /**
     * Row `index`'s glow in a colour of its own (a hex or THREE colour, in sRGB as the glow's own), or back to the glow's colour
     * (null). Added for the festival's band (hatid-band.js: Kambeðla's plates in every hue, a row at a time); unset rows are as before.
     */
    setRowColour(index, colour = null) {
      if (!Number.isInteger(index) || index < 0 || index >= rows) throw new RangeError(`${actor.name} has plate rows 0 to ${rows - 1}, not ${String(index)}`);
      if (colour === null) { uniforms.uRowOwn.value[index] = 0; return; }
      uniforms.uRowGlow.value[index].set(colour);
      uniforms.uRowOwn.value[index] = 1;
    },
    /** Ease every row to `level` together. */
    setAll(level, { duration = DURATION } = {}) {
      const to = unit('level', level);
      return move(Array.from({ length: rows }, (_, index) => [index, to]), seconds(duration), `${actor.name} plates`);
    },
    /**
     * The glow's own breathing: `hz` pulses a second, `swing` of the boost (PULSE_HZ and PULSE_SWING unless told; swing 0 holds it
     * still, for a scene that beats the levels itself: the festival's dark).
     */
    setPulse({ hz = PULSE_HZ, swing = PULSE_SWING } = {}) {
      pulseHz = Number.isFinite(hz) ? hz : PULSE_HZ;
      pulseSwing = Number.isFinite(swing) ? swing : PULSE_SWING;
      uniforms.uPlatePulse.value = pulseBase + pulseSwing * Math.sin(pulseTime * Math.PI * 2 * pulseHz);
    },
    /** Advance the eases and gentle glow pulse by dt game seconds. Returns false once disposed. */
    update(dt) {
      if (disposed) return false;
      if (!(dt > 0)) return true; // paused or frozen
      pulseTime += dt;
      uniforms.uPlatePulse.value = pulseBase + pulseSwing * Math.sin(pulseTime * Math.PI * 2 * pulseHz);
      if (eases.size) {
        for (const ease of [...eases]) {
          ease.time += dt;
          const x = Math.min(1, ease.time / ease.duration);
          const eased = x * x * (3 - 2 * x);
          for (const [index, { from, to }] of ease.rows) levels[index] = x < 1 ? from + (to - from) * eased : to;
          if (x >= 1) {
            eases.delete(ease);
            ease.handle.finish();
          }
        }
      }
      return true;
    },
    dispose() {
      disposed = true;
      for (const ease of [...eases]) ease.handle.cancel();
      for (const skin of skins) {
        const own = skinsBefore.get(skin);
        if (own && skin.material !== own) {
          skin.material.dispose();
          skin.material = own;
        }
        skinsBefore.delete(skin);
      }
    },
  };
}
