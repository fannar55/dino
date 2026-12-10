import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  TIERS, COLS, GOAL, FOSSIL_KINDS, DEFAULT_LAYOUT,
  seededRandom, tileCoords, squareAt, turnStairs, generateBoardLayout,
  jumpsOf, resolveTurn, createGame, applyTurn, validateGame, rosterOf, computersOf,
} from '../engine/hals/rules.js';
import { VOICE_CAPTIONS, VOICE_POOLS, createVariantPicker, speakerOfLine, createDalurVoices } from '../engine/hals/voices.js';

const EXPECTED_FOSSIL_IDS = ['ammonite', 'trilobite', 'tooth', 'footprint', 'leaf', 'amber', 'egg', 'skeleton'];

const REMAKE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

test('100-tile 10-tier Boustrophedon layout, squareAt inverse, and 9 alternating stairs are valid', () => {
  assert.equal(TIERS, 10);
  assert.equal(COLS, 10);
  assert.equal(TIERS * COLS, GOAL);
  assert.equal(GOAL, 100);

  assert.deepEqual(tileCoords(1), { square: 1, tier: 0, col: 0, dir: 1 });
  assert.deepEqual(tileCoords(10), { square: 10, tier: 0, col: 9, dir: 1 });
  assert.deepEqual(tileCoords(11), { square: 11, tier: 1, col: 9, dir: -1 });
  assert.deepEqual(tileCoords(20), { square: 20, tier: 1, col: 0, dir: -1 });
  assert.deepEqual(tileCoords(91), { square: 91, tier: 9, col: 9, dir: -1 });
  assert.deepEqual(tileCoords(100), { square: 100, tier: 9, col: 0, dir: -1 });

  for (let sq = 1; sq <= GOAL; sq++) {
    const { tier, col } = tileCoords(sq);
    assert.equal(squareAt(tier, col), sq, `squareAt(${tier}, ${col}) must invert tileCoords(${sq})`);
  }

  const stairs = turnStairs();
  assert.equal(stairs.length, 9);
  stairs.forEach((st, i) => {
    assert.equal(st.side, i % 2 === 0 ? 'right' : 'left');
    assert.equal(st.fromSquare, (i + 1) * 10);
    assert.equal(st.toSquare, st.fromSquare + 1);
  });
});

test('Procedural RNG generator guarantees zero collisions and real variety across 200 seeds', () => {
  assert.deepEqual(FOSSIL_KINDS.map(k => k.id), EXPECTED_FOSSIL_IDS);

  const seenDinoKeys = new Set();
  const seenSpecialKeys = new Set();
  const seenShardKeys = new Set();
  const seenFossilKeys = new Set();

  for (let seed = 1; seed <= 200; seed++) {
    const layout = generateBoardLayout(seededRandom(seed * 7919));
    assert.equal(layout.dinos.length, 7, `seed ${seed}: expected 7 Þórseðlur`);
    assert.equal(layout.specialTiles.length, 10, `seed ${seed}: expected 10 special tiles`);
    assert.equal(layout.starShards.length, 3, `seed ${seed}: expected 3 Star Shards`);
    assert.equal(layout.fossilSquares.length, 5, `seed ${seed}: expected 5 Fossil squares`);

    const jumps = jumpsOf(layout);
    const necks = jumps.filter(j => j.kind === 'neck');
    const tails = jumps.filter(j => j.kind === 'tail');
    assert.equal(necks.length, 7, `seed ${seed}: expected 7 necks`);
    assert.equal(tails.length, 6, `seed ${seed}: expected 6 tails`);

    // Strictly alternating left/right facing across all 7 dinos
    for (let i = 1; i < layout.dinos.length; i++) {
      assert.equal(layout.dinos[i].facing, -layout.dinos[i - 1].facing, `seed ${seed}: dinos must alternate sides`);
    }
    assert.equal(layout.dinos[0].tier, 0);
    assert.equal(layout.dinos[0].tail, null, `seed ${seed}: Tier 0 dino has no downward tail`);

    const jumpSquares = new Set();
    for (const j of jumps) {
      assert.ok(j.from > 1 && j.from < GOAL, `seed ${seed}: jump start out of bounds ${j.from}`);
      assert.ok(j.to > 1 && j.to < GOAL, `seed ${seed}: jump end out of bounds ${j.to}`);
      assert.ok(!jumpSquares.has(j.from), `seed ${seed}: duplicate jump start ${j.from}`);
      assert.ok(!jumpSquares.has(j.to), `seed ${seed}: jump end ${j.to} collides`);
      jumpSquares.add(j.from);
      jumpSquares.add(j.to);
      if (j.kind === 'neck') assert.ok(j.to > j.from);
      else assert.ok(j.to < j.from);
    }

    const specialSpan = new Set();
    for (const s of layout.specialTiles) {
      assert.ok(s.from > 1 && s.to < GOAL, `seed ${seed}: special ${s.id} out of bounds`);
      assert.ok(s.to > s.from);
      assert.equal(tileCoords(s.from).tier, tileCoords(s.to).tier, `seed ${seed}: special ${s.id} must stay on one terrace`);
      for (let sq = s.from; sq <= s.to; sq++) {
        assert.ok(!jumpSquares.has(sq), `seed ${seed}: special ${s.id} sq ${sq} collides with jump`);
        assert.ok(!specialSpan.has(sq), `seed ${seed}: special ${s.id} sq ${sq} overlaps special`);
        specialSpan.add(sq);
      }
    }

    for (const sq of layout.starShards) {
      assert.ok(sq > 1 && sq < GOAL);
      assert.ok(!jumpSquares.has(sq), `seed ${seed}: shard ${sq} collides with jump`);
      assert.ok(!specialSpan.has(sq), `seed ${seed}: shard ${sq} collides with special`);
      assert.ok(!layout.fossilSquares.includes(sq), `seed ${seed}: shard ${sq} collides with fossil`);
    }

    const fossilKinds = Object.values(layout.fossils);
    assert.equal(fossilKinds.length, 5);
    assert.equal(new Set(fossilKinds).size, 5, `seed ${seed}: 5 fossils must have 5 distinct kinds`);
    for (const sq of layout.fossilSquares) {
      assert.ok(sq > 1 && sq < GOAL);
      assert.ok(!jumpSquares.has(sq), `seed ${seed}: fossil ${sq} collides with jump`);
      assert.ok(!specialSpan.has(sq), `seed ${seed}: fossil ${sq} collides with special`);
    }

    seenDinoKeys.add(jumps.map(j => `${j.from}-${j.to}`).join(','));
    seenSpecialKeys.add(layout.specialTiles.map(s => `${s.kind}@${s.from}`).join(','));
    seenShardKeys.add(layout.starShards.join(','));
    seenFossilKeys.add(layout.fossilSquares.join(','));
  }

  assert.ok(seenDinoKeys.size >= 40, `Expected high RNG variety for dinos, got ${seenDinoKeys.size}/50`);
  assert.ok(seenSpecialKeys.size >= 45, `Expected high RNG variety for specials, got ${seenSpecialKeys.size}/50`);
  assert.ok(seenShardKeys.size >= 40, `Expected high RNG variety for Star Shards, got ${seenShardKeys.size}/50`);
  assert.ok(seenFossilKeys.size >= 40, `Expected high RNG variety for Fossils, got ${seenFossilKeys.size}/50`);
});

test('Gameplay mechanics on randomized 100-square board: neck, special, shield vs tail, shard, fossil, win', () => {
  const g0 = createGame({ players: 2, layout: DEFAULT_LAYOUT });
  const L = g0.layout;

  // 1. Gullna eggið -> boost + extra roll (same player keeps turn!)
  const egg = L.specialTiles.find(s => s.kind === 'gullegg');
  assert.ok(egg, 'DEFAULT_LAYOUT must contain a Gullna eggið tile');
  const gEgg = { ...g0, positions: [egg.from - 2, 1], turn: 0 };
  const rEgg = applyTurn(gEgg, 2);
  assert.equal(rEgg.outcome.special?.kind, 'gullegg');
  assert.equal(rEgg.outcome.to, egg.to);
  assert.equal(rEgg.outcome.extraRoll, true);
  assert.equal(rEgg.state.turn, 0, 'Same player keeps turn on Gullna eggið!');

  // 2. Fiðrildaskjöldur grants shield, then blocks a tail slide and consumes shield
  const shieldTile = L.specialTiles.find(s => s.kind === 'fidrildi');
  assert.ok(shieldTile, 'DEFAULT_LAYOUT must contain a Fiðrildaskjöldur tile');
  const gShield = { ...g0, positions: [shieldTile.from - 2, 1], turn: 0 };
  const rShield = applyTurn(gShield, 2);
  assert.equal(rShield.outcome.grantShield, true);
  assert.equal(rShield.state.shields[0], true);
  assert.equal(rShield.state.turn, 1);

  const tail = jumpsOf(L).find(j => j.kind === 'tail');
  assert.ok(tail, 'DEFAULT_LAYOUT must contain a tail slide');
  const gTailBlocked = { ...rShield.state, positions: [tail.from - 3, 1], turn: 0 };
  const rTailBlocked = applyTurn(gTailBlocked, 3);
  assert.equal(rTailBlocked.outcome.landed, tail.from);
  assert.ok(rTailBlocked.outcome.shieldBlockedTail, 'Shield must block tail slide');
  assert.equal(rTailBlocked.outcome.jump, null);
  assert.equal(rTailBlocked.outcome.to, tail.from);
  assert.equal(rTailBlocked.state.shields[0], false, 'Shield is consumed after saving');

  // 3. Neck climb jumps player upward
  const neck = jumpsOf(L).find(j => j.kind === 'neck');
  assert.ok(neck, 'DEFAULT_LAYOUT must contain a neck climb');
  const gNeck = { ...g0, positions: [Math.max(1, neck.from - 1), 1], turn: 0 };
  const rollToNeck = neck.from - gNeck.positions[0];
  const rNeck = applyTurn(gNeck, rollToNeck);
  assert.equal(rNeck.outcome.jump?.kind, 'neck');
  assert.equal(rNeck.outcome.to, neck.to);

  // 4. Pass-through Star Shard collection
  const shardSq = L.starShards[0];
  const rShard = resolveTurn(shardSq - 2, 4, { layout: L, collectedShards: [] });
  assert.ok(rShard.shardsFound.includes(shardSq), 'Walking across a Star Shard collects it');

  // 5. Fossil discovery on randomized fossil square
  const fossilSq = L.fossilSquares[0];
  const gFossil = { ...g0, positions: [Math.max(1, fossilSq - 1), 1], turn: 0 };
  const rFossil = applyTurn(gFossil, fossilSq - gFossil.positions[0]);
  assert.equal(rFossil.outcome.landed, fossilSq);
  assert.ok(rFossil.outcome.fossilFound);
  assert.equal(rFossil.outcome.fossilFound.kind, L.fossils[fossilSq]);
  assert.equal(rFossil.state.foundFossils.length, 1);

  // 6. Clean finish on >= 100 (97 + 6 clamps cleanly to 100 and wins)
  const nearWin = { ...g0, positions: [97, 72], turn: 0 };
  const rWin = applyTurn(nearWin, 6);
  assert.equal(rWin.outcome.to, 100);
  assert.equal(rWin.outcome.won, true);
  assert.equal(rWin.state.winner, 0);
  assert.equal(validateGame(rWin.state), true);

  // 7. Old v2 80-square saves without layout are safely rejected so players get a fresh 100-square mountain
  assert.equal(validateGame({ variant: 'dalur', goal: 80, players: 2, positions: [12, 8], turn: 0, winner: null }), false);
  assert.equal(validateGame({ variant: 'other' }), false);
});

test('Every Fjalladalurinn voice line exists in lines-source.json, lines.json, and on disk in hals/', () => {
  const source = JSON.parse(fs.readFileSync(path.join(REMAKE, 'assets/audio/hals/lines-source.json'), 'utf8'));
  const lines = JSON.parse(fs.readFileSync(path.join(REMAKE, 'assets/audio/lines.json'), 'utf8'));
  const sourceIds = new Set(source.map(l => l.id));

  const allReferenced = new Set([
    ...Object.keys(VOICE_CAPTIONS),
    ...Object.values(VOICE_POOLS).flat(),
  ]);

  for (const id of allReferenced) {
    assert.ok(sourceIds.has(id), `Missing ${id} in hals/lines-source.json`);
    assert.ok(lines[id]?.src, `Missing ${id} in lines.json`);
    assert.ok(lines[id].src.startsWith('assets/audio/hals/'), `Line ${id} must come from assets/audio/hals/ (got ${lines[id].src})`);
    const mp3Path = path.join(REMAKE, lines[id].src);
    assert.ok(fs.existsSync(mp3Path), `Missing MP3 on disk: ${mp3Path}`);
  }

  // Non-repeating shuffled picker never repeats immediately back-to-back
  const picker = createVariantPicker(() => 0.37);
  let prev = null;
  for (let i = 0; i < 12; i++) {
    const pick = picker.pick('globlom');
    assert.notEqual(pick, prev);
    prev = pick;
  }
  assert.equal(speakerOfLine('halsd_kambedla_tail'), 'kambedla');
  assert.equal(speakerOfLine('hals_fossil_ammonite'), 'narrator');
  assert.equal(speakerOfLine('halsd_mosi_fossil_c'), 'mosi');

  // Every gameplay event pool offers at least 3 distinct lines so dinosaurs don't repeat themselves!
  for (const [poolName, ids] of Object.entries(VOICE_POOLS)) {
    if (poolName === 'valleyIntro' || poolName === 'thorClose') continue;
    assert.ok(ids.length >= 3, `Expected pool "${poolName}" to have >= 3 variants, got ${ids.length}`);
  }
});

test('Voice queue strictly serializes lines: never overwrites or cuts off active speech', async () => {
  const events = [];
  let active = null;
  const mockVoice = {
    muted: false,
    play(src) {
      if (active && !active.done) events.push(`OVERWROTE:${active.src}`);
      const tok = { src, started: false, done: false };
      active = tok;
      events.push(`start:${path.basename(src)}`);
      setTimeout(() => { tok.started = true; }, 15);
      setTimeout(() => {
        if (!tok.done) {
          tok.done = true;
          events.push(`end:${path.basename(src)}`);
        }
      }, 90);
      return tok;
    },
    started: tok => Boolean(tok?.started),
    done: tok => Boolean(tok?.done),
    stop(tok) {
      const target = tok ?? active;
      if (target && !target.done) {
        target.done = true;
        events.push(`stopped:${path.basename(target.src)}`);
      }
    },
    unlock() {},
    preload() { return Promise.resolve(); },
  };

  const voices = createDalurVoices({
    lines: {
      hals2_mosi_roll6_a: { src: 'assets/audio/hals/hals2_mosi_roll6_a.mp3', duration: 2.0 },
      hals_mosi_1: { src: 'assets/audio/hals/hals_mosi_1.mp3', duration: 0.8 },
      hals_mosi_roll: { src: 'assets/audio/hals/hals_mosi_roll.mp3', duration: 1.5 },
    },
    voiceImpl: mockVoice,
  });

  // Fire two lines back-to-back plus an idle nudge while active:
  const p1 = voices.say('hals2_mosi_roll6_a', { breathMs: 30 });
  const pNudge = voices.say('hals_mosi_roll', { isNudge: true, breathMs: 30 });
  const p2 = voices.say('hals_mosi_1', { breathMs: 30 });
  await Promise.all([p1, pNudge, p2]);

  assert.deepEqual(events, [
    'start:hals2_mosi_roll6_a.mp3',
    'end:hals2_mosi_roll6_a.mp3',
    'start:hals_mosi_1.mp3',
    'end:hals_mosi_1.mp3',
  ], 'Second line must wait for first line to end, and idle nudge must never interrupt or queue');
});

test('Regression: voices lip-sync open > 0, synchronous stop(), autoplay-blocked caption hold, and strict validation', async () => {
  // 1. Seat clamping for 1 or >4 seats
  assert.equal(rosterOf({ seats: [{ avatar: 'egill', kind: 'host' }] }).length, 2);
  assert.equal(computersOf({ seats: [{ avatar: 'egill', kind: 'host' }] }).length, 2);
  assert.equal(rosterOf({ seats: Array.from({ length: 6 }, () => ({ avatar: 'egill', kind: 'remote' })) }).length, 4);

  // 2. validateGame rejects broken dinos / mismatched roster lengths
  const valid = createGame({ players: 3, layout: DEFAULT_LAYOUT });
  assert.equal(validateGame({ ...valid, roster: ['egill', 'kambedla'] }), false);
  assert.equal(validateGame({
    ...valid,
    layout: { ...DEFAULT_LAYOUT, dinos: [{ id: 'bad', neck: { from: 1, to: 100 }, tail: null }] },
  }), false);

  // 3. Lip-sync returns live `open > 0` while talking, and stop() clears speaking synchronously
  const autoplayBlockedMock = {
    muted: false,
    play() { return { started: false, done: true }; }, // simulates autoplay NotAllowedError -> immediate done without started
    started: () => false,
    done: () => true,
    stop() {},
    unlock() {},
    preload() { return Promise.resolve(); },
    dispose() {},
  };

  let bubbleShown = null;
  const voices = createDalurVoices({
    lines: {
      hals_mosi_1: { src: 'assets/audio/hals/hals_mosi_1.mp3', duration: 1.4, mouth: '08f8f8f8f8f800' },
    },
    onBubble(b) { bubbleShown = b; },
    voiceImpl: autoplayBlockedMock,
  });

  const p = voices.say('hals_mosi_1', { bubble: true, breathMs: 20 });
  await new Promise(r => setTimeout(r, 40));
  const pose = voices.update(0.05);
  assert.ok(pose.open > 0.01, `Expected live lip-sync open > 0.01 while speaking, got ${pose.open}`);
  assert.ok(bubbleShown?.text, 'Caption bubble must stay visible when autoplay is blocked instead of flashing away');

  voices.stop();
  await p;
  assert.equal(voices.speaking, false, 'voices.speaking must clear immediately after stop()');
  voices.dispose();
});

