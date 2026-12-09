import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createEffects } from '../engine/effects.js';
import { installFog } from '../engine/fog.js';
import { LOOKS } from '../engine/looks.js';
import { installMurk, restoreMurk } from '../chapters/tjorn3d/murk.js';
import { POND } from '../chapters/tjorn3d/keys.js';
import { glints } from '../world/props/sparkles.js';

// The glints' shader under each fog the game has: three's own, the game's mist (engine/fog.js) and the pond's murk
// (chapters/tjorn3d/murk.js, the table show "Uggeðla í tjörninni"). Node has no WebGL, so the shader is not compiled here: the
// test reads it as the compiler would (the fog chunks put in, the lines the defines switch off taken out) and asks that what
// is left reads no fog varying, and no fogFactor, that nothing declares. That is what broke in the table show: the additive
// glints read vFogDepth, which the murk does not declare (`'vFogDepth' : undeclared identifier`, the playtest of 2026-12-09).

const FOG_CHUNKS = ['fog_pars_vertex', 'fog_vertex', 'fog_pars_fragment', 'fog_fragment'];
const STOCK = Object.fromEntries(FOG_CHUNKS.map(name => [name, THREE.ShaderChunk[name]]));
const stockFog = () => { for (const name of FOG_CHUNKS) THREE.ShaderChunk[name] = STOCK[name]; };

/** The lines of `source` that are compiled with `defines` set: the fog chunks included, every other chunk left out. */
function compiled(source, defines) {
  const on = new Set(defines);
  const text = source.replace(/^[ \t]*#include <(\w+)>/gm, (_, name) => (FOG_CHUNKS.includes(name) ? THREE.ShaderChunk[name] : '')).replace(/\/\/.*$/gm, ''); // (no comments)
  const stack = []; // { outer: the block around it is compiled, taken: one of its branches was, live: this branch is }
  const live = () => stack.every(level => level.live);
  const out = [];
  for (const line of text.split('\n')) {
    const directive = line.trim().match(/^#\s*(\w+)\s*(.*)$/);
    if (!directive) { if (live()) out.push(line); continue; }
    const [, word, rest] = directive;
    const defined = () => rest.split('&&').every(term => { // defined( A ) && ! defined( B )
      const name = term.trim().match(/^(!?)\s*defined\s*\(\s*(\w+)\s*\)$/);
      assert.ok(name, `a condition this test cannot read: ${line.trim()}`);
      return on.has(name[2]) !== Boolean(name[1]);
    });
    if (word === 'ifdef' || word === 'ifndef' || word === 'if') {
      const outer = live();
      const yes = word === 'ifdef' ? on.has(rest.trim()) : word === 'ifndef' ? !on.has(rest.trim()) : defined();
      stack.push({ outer, taken: yes, live: yes });
    } else if (word === 'elif') {
      const level = stack.at(-1);
      level.live = !level.taken && defined();
      level.taken ||= level.live;
    } else if (word === 'else') {
      const level = stack.at(-1);
      level.live = !level.taken;
      level.taken = true;
    } else if (word === 'endif') stack.pop();
    else if (word === 'define') { if (live()) on.add(rest.trim().split(/[\s(]/)[0]); }
    else assert.fail(`a directive this test cannot read: ${line.trim()}`);
  }
  assert.equal(stack.length, 0, 'every #if is closed');
  return out.join('\n');
}

/** The fog names the fragment shader reads that nothing declares (or that the vertex shader does not hand it). */
function undeclared(material, fogDefines) {
  const defines = [...fogDefines, ...Object.keys(material.defines)];
  const vertex = compiled(material.vertexShader, defines);
  const fragment = compiled(material.fragmentShader, defines);
  const missing = [];
  for (const name of new Set(fragment.match(/\bvFog\w*\b/g) ?? [])) {
    const declares = new RegExp(`\\bvarying\\s+\\w+\\s+${name}\\s*;`);
    if (!declares.test(fragment)) missing.push(`${name} (fragment)`);
    if (!declares.test(vertex)) missing.push(`${name} (vertex)`);
  }
  if (/\bfogFactor\b/.test(fragment) && !/\bfloat\s+fogFactor\b/.test(fragment)) missing.push('fogFactor');
  return { missing, fragment };
}

const stage = () => ({ scene: new THREE.Scene(), effects: createEffects() });
const SUN = new THREE.Vector3(0.3, 0.8, 0.5).normalize();
const DROPS = { count: 4, life: 1.7, spread: 0, fall: 0, size: 0.2, colour: '#eefbfd', seed: 'test drops' };
const ADDITIVE = { blending: THREE.AdditiveBlending }; // the sparkles' own, and the table show's drops (tjorn3d/play.js DROP_LOOK)
const NORMAL = { blending: THREE.NormalBlending }; // pollen, and the splashes' spray
const KINDS = [['exp2', ['USE_FOG', 'FOG_EXP2']], ['linear', ['USE_FOG']], ['no fog', []]];
const EXTINCTION = 'gl_FragColor.rgb *= ( 1.0 - fogFactor );';

test('under the pond\'s murk the glints read nothing the murk does not declare, and take the murk itself', t => {
  t.after(() => { restoreMurk(); stockFog(); });
  const world = stage();
  installFog(world.scene, Object.values(LOOKS)[0], SUN); // the table show stands in the game's world: the mist first
  installMurk(world.scene, { level: -0.2, tone: POND.murk.tone, deep: POND.murk.deep, dim: POND.murk.dim, bed: 3, density: POND.murk.density });
  for (const look of [ADDITIVE, NORMAL]) {
    const { material } = glints(world, { ...DROPS, look }).points;
    for (const [kind, defines] of KINDS) {
      const { missing, fragment } = undeclared(material, defines);
      assert.deepEqual(missing, [], `${look === ADDITIVE ? 'additive' : 'normal'} glints, ${kind}`);
      if (defines.length) {
        assert.match(fragment, /murkUnder/, 'the murk\'s own chunk: nothing changes over the surface, where the drops fly');
        assert.ok(!fragment.includes(EXTINCTION), 'not the mist\'s fading, which the murk has no part in');
      }
    }
  }
});

test('in the game\'s mist additive glints fade with it and are not tinted by it, as before', t => {
  t.after(stockFog);
  const world = stage();
  installFog(world.scene, Object.values(LOOKS)[0], SUN);
  const additive = glints(world, { ...DROPS, look: ADDITIVE }).points.material;
  const normal = glints(world, { ...DROPS, look: NORMAL }).points.material;
  for (const [kind, defines] of KINDS) {
    const a = undeclared(additive, defines);
    assert.deepEqual(a.missing, [], `additive glints, ${kind}`);
    const n = undeclared(normal, defines);
    assert.deepEqual(n.missing, [], `normal glints, ${kind}`);
    if (!defines.length) continue;
    assert.ok(a.fragment.includes(EXTINCTION), 'additive: only dimmed');
    assert.match(a.fragment, kind === 'exp2' ? /FOG_FALLOFF \* fogDir\.y/ : /smoothstep\( fogNear, fogFar, fogDist \)/, 'by the mist\'s own measure along the ray');
    assert.ok(!a.fragment.includes('FOG_SUN_COLOR, fogSun'), 'additive: none of the mist\'s colour laid on it');
    assert.ok(n.fragment.includes('FOG_SUN_COLOR, fogSun'), 'normal: the mist\'s own chunk');
  }
});

test('under three\'s own fog additive glints fade by their depth, as before', () => {
  stockFog();
  const world = stage();
  const additive = glints(world, { ...DROPS, look: ADDITIVE }).points.material;
  const normal = glints(world, { ...DROPS, look: NORMAL }).points.material;
  for (const [kind, defines] of KINDS) {
    const a = undeclared(additive, defines);
    assert.deepEqual(a.missing, [], `additive glints, ${kind}`);
    assert.deepEqual(undeclared(normal, defines).missing, [], `normal glints, ${kind}`);
    if (!defines.length) continue;
    assert.ok(a.fragment.includes(EXTINCTION), 'additive: only dimmed');
    assert.match(a.fragment, /vFogDepth/, 'by three\'s own depth');
    assert.ok(!a.fragment.includes('mix( gl_FragColor.rgb, fogColor, fogFactor )'), 'additive: none of the fog\'s colour laid on it');
  }
});
