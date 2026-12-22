// Pure rules, 100-tile 10-tier Boustrophedon mountain layout, procedural per-game RNG generator
// (randomizing Þórseðlur necks & tails, 10 special tiles, 3 Star Shards, and 5 Fossils every game!),
// and 1–4 player / Fjölspil state for "Háls og hali — Fjalladalurinn".
// Zero DOM, zero Three.js, zero audio — 100% deterministic given `random` and fully unit-testable.

export const TIERS = 10;
export const COLS = 10;
export const GOAL = TIERS * COLS; // 100
export const SHORT_START = 51; // the top five tiers, same summit and camera as the full climb
export const DIE_SIDES = 6;

export const DINO_CAST = Object.freeze([
  { id: 'dino-1', name: 'Gulbrá',  tint: '#f4d378' },
  { id: 'dino-2', name: 'Sólveig', tint: '#f2b878' },
  { id: 'dino-3', name: 'Mosbrún', tint: '#b5d68a' },
  { id: 'dino-4', name: 'Kóralla', tint: '#efa593' },
  { id: 'dino-5', name: 'Birkja',  tint: '#dfd09c' },
  { id: 'dino-6', name: 'Fjóla',   tint: '#cfaee0' },
  { id: 'dino-7', name: 'Sóldís',  tint: '#f6c87b' },
]);

// Exact 8 fossil IDs matching remake/engine/hals/rules.js & book Safnið save storage.
export const FOSSIL_KINDS = Object.freeze([
  { id: 'ammonite',  name: 'Ammónít' },
  { id: 'trilobite', name: 'Þríbroti' },
  { id: 'tooth',     name: 'Risaeðlutönn' },
  { id: 'footprint', name: 'Fótspor' },
  { id: 'leaf',      name: 'Steingert laufblað' },
  { id: 'amber',     name: 'Raf með flugu' },
  { id: 'egg',       name: 'Risaeðluegg' },
  { id: 'skeleton',  name: 'Beinagrind' },
].map(k => Object.freeze(k)));

const FOSSIL_KIND_IDS = new Set(FOSSIL_KINDS.map(k => k.id));

const SPECIAL_DECK = Object.freeze([
  { kind: 'globlom',  boost: 2, label: 'Glóblóm' },
  { kind: 'froskur',  boost: 3, label: 'Froskahopp' },
  { kind: 'gullegg',  boost: 2, extraRoll: true, label: 'Gullna eggið' },
  { kind: 'fidrildi', boost: 2, grantShield: true, label: 'Fiðrildaskjöldur' },
  { kind: 'globlom',  boost: 2, label: 'Glóblóm' },
  { kind: 'froskur',  boost: 2, label: 'Froskahopp' },
  { kind: 'gullegg',  boost: 2, extraRoll: true, label: 'Gullna eggið' },
  { kind: 'fidrildi', boost: 3, grantShield: true, label: 'Fiðrildaskjöldur' },
  { kind: 'globlom',  boost: 2, label: 'Glóblóm' },
  { kind: 'froskur',  boost: 3, label: 'Froskahopp' },
]);

export const DEFAULT_ROSTERS = Object.freeze({
  1: Object.freeze(['egill', 'kambedla']),
  2: Object.freeze(['egill', 'kambedla']),
  3: Object.freeze(['egill', 'kambedla', 'sloedla']),
  4: Object.freeze(['egill', 'kambedla', 'sloedla', 'gramedla']),
});

function shuffle(arr, random) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Deterministic PRNG helper (Mulberry32) so any seed reproduces the exact mountain layout. */
export function seededRandom(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Returns { square, tier, col, dir } for stone `n` (1..100). */
export function tileCoords(n) {
  const clamped = Math.max(1, Math.min(GOAL, Math.round(n)));
  const idx = clamped - 1;
  const tier = Math.floor(idx / COLS);
  const step = idx % COLS;
  const even = tier % 2 === 0;
  const col = even ? step : COLS - 1 - step;
  return { square: clamped, tier, col, dir: even ? 1 : -1 };
}

/** Inverse of tileCoords: square number (1..100) at `(tier, col)`. */
export function squareAt(tier, col) {
  const even = tier % 2 === 0;
  return tier * COLS + (even ? col + 1 : COLS - col);
}

/** Returns the 9 alternating turn-around stairs between tiers (Right on even tiers, Left on odd tiers). */
export function turnStairs() {
  const stairs = [];
  for (let tier = 0; tier < TIERS - 1; tier++) {
    const fromSquare = (tier + 1) * COLS;
    const toSquare = fromSquare + 1;
    const side = tier % 2 === 0 ? 'right' : 'left';
    const col = tier % 2 === 0 ? COLS - 1 : 0;
    stairs.push({ fromTier: tier, toTier: tier + 1, fromSquare, toSquare, side, col });
  }
  return stairs;
}

/**
 * Generates a brand-new, zero-collision 100-square mountain layout:
 * - 7 alternating Left/Right Þórseðlur across Tiers 0..8 (7 upward necks + 6 downward tails; Tier 0 has no tail).
 * - 10 Special Effect tiles (1 per tier: Glóblóm, Froskahopp, Gullna eggið, Fiðrildaskjöldur).
 * - 3 Collectible Star Shards (lower / middle / upper mountain).
 * - 5 3D Fossil squares (spread across 5 height zones, 5 distinct kinds from the 8 book FOSSIL_KINDS).
 * Guarantees ZERO overlaps across all jumps, special spans, Star Shards, Fossils, Square 1, and Square 100!
 */
export function generateBoardLayout(random = Math.random, { short = false } = {}) {
  if (typeof random !== 'function') throw new TypeError('random must be a function.');

  const first = short ? SHORT_START : 1;
  const firstTier = tileCoords(first).tier;
  const reserved = new Set([first, GOAL]);

  // 1. Pick 7 tiers out of 0..8 for our 7 Þórseðlur (always keep Tier 0 & Tier 8, leave 2 scenic tiers open!)
  const openLow = 2 + Math.floor(random() * 3);  // 2, 3, or 4
  const openHigh = 5 + Math.floor(random() * 3); // 5, 6, or 7
  const dinoTiers = [];
  for (let t = firstTier; t <= 8; t++) {
    if (t !== openLow && t !== openHigh) dinoTiers.push(t);
  }

  // Randomly start alternating Left (+1) or Right (-1)
  let facing = random() < 0.5 ? 1 : -1;
  const dinos = [];
  let neckCount = 0;
  let tailCount = 0;

  for (let idx = 0; idx < dinoTiers.length; idx++) {
    const tier = dinoTiers[idx];
    const cast = DINO_CAST[idx % DINO_CAST.length];
    const bodyCols = facing > 0 ? shuffle([1, 2, 3], random) : shuffle([6, 7, 8], random);
    const toShifts = shuffle([1, 0, 2], random);
    const tailShifts = shuffle([-1, 0, -2], random);

    let chosen = null;
    for (const bodyCol of bodyCols) {
      const neckFromCol = Math.max(1, Math.min(COLS - 2, bodyCol + facing));
      const neckFrom = squareAt(tier, neckFromCol);
      if (reserved.has(neckFrom)) continue;

      for (const shift of toShifts) {
        const neckToCol = Math.max(1, Math.min(COLS - 2, neckFromCol + facing * shift));
        const neckTo = squareAt(tier + 1, neckToCol);
        if (neckTo <= neckFrom || neckTo >= GOAL || reserved.has(neckTo)) continue;

        if (tier === firstTier) {
          chosen = {
            neck: { id: `neck-${neckCount + 1}`, from: neckFrom, to: neckTo },
            tail: null,
          };
          break;
        }

        const tailFromCol = Math.max(1, Math.min(COLS - 2, bodyCol));
        const tailFrom = squareAt(tier, tailFromCol);
        if (tailFrom === neckFrom || reserved.has(tailFrom)) continue;

        for (const tShift of tailShifts) {
          const tailToCol = Math.max(0, Math.min(COLS - 1, tailFromCol + facing * tShift));
          const tailTo = squareAt(tier - 1, tailToCol);
          if (tailTo >= tailFrom || tailTo <= first || reserved.has(tailTo)) continue;
          if (tailTo === neckFrom || tailTo === neckTo) continue;
          chosen = {
            neck: { id: `neck-${neckCount + 1}`, from: neckFrom, to: neckTo },
            tail: { id: `tail-${tailCount + 1}`, from: tailFrom, to: tailTo },
          };
          break;
        }
        if (chosen) break;
      }
      if (chosen) break;
    }

    // Ultra-safe fallback scan if random shifts were tight
    if (!chosen) {
      for (let col = 1; col < COLS - 1 && !chosen; col++) {
        const nf = squareAt(tier, col);
        const nt = squareAt(tier + 1, col);
        if (!reserved.has(nf) && !reserved.has(nt) && nt > nf && nt < GOAL) {
          chosen = { neck: { id: `neck-${neckCount + 1}`, from: nf, to: nt }, tail: null };
        }
      }
    }

    if (chosen) {
      neckCount++;
      reserved.add(chosen.neck.from);
      reserved.add(chosen.neck.to);
      if (chosen.tail) {
        tailCount++;
        reserved.add(chosen.tail.from);
        reserved.add(chosen.tail.to);
      }
      dinos.push({
        id: cast.id,
        name: cast.name,
        tint: cast.tint,
        tier,
        facing,
        neck: chosen.neck,
        tail: chosen.tail,
      });
    }
    facing = -facing;
  }

  // 2. Place 10 randomized Special Effect Tiles (1 per tier, 0..9), each leaping cleanly along its own terrace!
  const deck = shuffle(SPECIAL_DECK, random);
  const specialTiles = [];
  const usedSpecial = new Set();

  for (let tier = firstTier; tier < TIERS; tier++) {
    const spec = deck[tier];
    const tierMin = tier * COLS + 1;
    const tierMax = Math.min(GOAL - 1, (tier + 1) * COLS);
    const tierSquares = shuffle(
      Array.from({ length: tierMax - tierMin + 1 }, (_, i) => tierMin + i),
      random,
    );
    const boostsToTry = spec.boost > 2 ? [spec.boost, 2] : [spec.boost];
    let placed = false;

    for (const tryBoost of boostsToTry) {
      for (const from of tierSquares) {
        const to = from + tryBoost;
        if (from <= first || to > tierMax) continue;
        let ok = true;
        for (let s = from; s <= to; s++) {
          if (reserved.has(s) || usedSpecial.has(s)) { ok = false; break; }
        }
        if (!ok) continue;
        for (let s = from; s <= to; s++) usedSpecial.add(s);
        specialTiles.push({
          id: `spec-${specialTiles.length + 1}`,
          kind: spec.kind,
          from,
          to,
          boost: tryBoost,
          ...(spec.extraRoll ? { extraRoll: true } : {}),
          ...(spec.grantShield ? { grantShield: true } : {}),
          label: spec.label,
        });
        placed = true;
        break;
      }
      if (placed) break;
    }

    // Ultra-safe fallback if a crowded tier is split by 4 dino endpoints: try boost=1 within the tier
    if (!placed) {
      for (const from of tierSquares) {
        const to = from + 1;
        if (from <= first || to > tierMax) continue;
        if (reserved.has(from) || reserved.has(to) || usedSpecial.has(from) || usedSpecial.has(to)) continue;
        usedSpecial.add(from);
        usedSpecial.add(to);
        specialTiles.push({
          id: `spec-${specialTiles.length + 1}`,
          kind: spec.kind,
          from,
          to,
          boost: 1,
          ...(spec.extraRoll ? { extraRoll: true } : {}),
          ...(spec.grantShield ? { grantShield: true } : {}),
          label: spec.label,
        });
        break;
      }
    }
  }
  specialTiles.sort((a, b) => a.from - b.from);

  const blockedForCollectibles = new Set([...reserved, ...usedSpecial]);

  // 3. Place 3 randomized Star Shards across lower, middle, and upper mountain bands
  const shardBands = short ? [[52, 67], [68, 83], [84, 99]] : [[12, 35], [36, 66], [67, 94]];
  const starShards = [];
  for (const [lo, hi] of shardBands) {
    const candidates = shuffle(
      Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(sq => !blockedForCollectibles.has(sq)),
      random,
    );
    if (candidates.length) {
      const sq = candidates[0];
      starShards.push(sq);
      blockedForCollectibles.add(sq);
    }
  }
  starShards.sort((a, b) => a - b);

  // 4. Place 5 randomized Fossil Squares across 5 height bands, paired with 5 distinct kinds of the 8 book FOSSIL_KINDS
  const fossilBands = short ? [[52, 67], [68, 83], [84, 99]] : [[2, 19], [20, 39], [40, 59], [60, 79], [80, 98]];
  const fossilSquares = [];
  for (const [lo, hi] of fossilBands) {
    const candidates = shuffle(
      Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).filter(sq => !blockedForCollectibles.has(sq)),
      random,
    );
    if (candidates.length) {
      const sq = candidates[0];
      fossilSquares.push(sq);
      blockedForCollectibles.add(sq);
    }
  }
  fossilSquares.sort((a, b) => a - b);
  const pickedKinds = shuffle(FOSSIL_KINDS.map(k => k.id), random);
  const fossils = Object.fromEntries(fossilSquares.map((sq, i) => [sq, pickedKinds[i]]));

  return { dinos, specialTiles, starShards, fossilSquares, fossils };
}

/** Default deterministic preview layout (for `?view=` deterministic lab screenshots & tests). */
export const DEFAULT_LAYOUT = Object.freeze(generateBoardLayout(seededRandom(20261201)));

export function jumpsOf(layout = DEFAULT_LAYOUT) {
  const out = [];
  for (const d of layout.dinos ?? []) {
    if (d.neck) out.push({ ...d.neck, kind: 'neck', dinoId: d.id, facing: d.facing });
    if (d.tail) out.push({ ...d.tail, kind: 'tail', dinoId: d.id, facing: d.facing });
  }
  return out;
}

export function jumpAt(square, layout = DEFAULT_LAYOUT) {
  for (const d of layout.dinos ?? []) {
    if (d.neck?.from === square) return { ...d.neck, kind: 'neck', dinoId: d.id, facing: d.facing };
    if (d.tail?.from === square) return { ...d.tail, kind: 'tail', dinoId: d.id, facing: d.facing };
  }
  return null;
}

export function specialAt(square, layout = DEFAULT_LAYOUT) {
  return (layout.specialTiles ?? []).find(s => s.from === square) ?? null;
}

export function isFossilSquare(square, layout = DEFAULT_LAYOUT) {
  return Boolean(layout.fossils && Object.hasOwn(layout.fossils, square));
}

export function isShardSquare(square, layout = DEFAULT_LAYOUT) {
  return (layout.starShards ?? []).includes(square);
}

export function rosterOf(setup) {
  if (setup?.seats?.length) {
    const ids = setup.seats.slice(0, 4).map(s => s.avatar);
    if (ids.length === 1) ids.push('kambedla');
    return ids;
  }
  const n = Math.max(1, Math.min(4, Math.round(Number(setup?.players) || 1)));
  return [...(DEFAULT_ROSTERS[n] ?? DEFAULT_ROSTERS[1])];
}

export function computersOf(setup) {
  if (setup?.seats?.length) {
    const ai = setup.seats.slice(0, 4).map(s => s.kind === 'ai');
    if (ai.length === 1) ai.push(true);
    return ai;
  }
  const n = Math.max(1, Math.min(4, Math.round(Number(setup?.players) || 1)));
  if (n === 1) return [false, true];
  return Array.from({ length: n }, () => false);
}

export function isRemoteSeat(seat) {
  return Boolean(seat) && seat.kind === 'remote' && !seat.covered;
}

/**
 * Resolves one dice roll (`roll` 1..6) from `fromSquare` (1..100) using `layout`.
 * - Landing on or past GOAL (100) finishes cleanly on 100 and wins.
 * - Butterfly shield (`hasShield`) blocks a tail slide and consumes the shield.
 * - Star shards are collected whenever walked across or landed on.
 * - Fossils are collected when landed on (unless already found in this game).
 */
export function resolveTurn(fromSquare, roll, {
  layout = DEFAULT_LAYOUT,
  hasShield = false,
  collectedShards = [],
  foundFossils = [],
} = {}) {
  if (!Number.isInteger(roll) || roll < 1 || roll > DIE_SIDES) {
    throw new RangeError(`roll must be an integer 1..${DIE_SIDES}`);
  }
  const start = Math.max(1, Math.min(GOAL, Math.round(fromSquare)));
  const target = Math.min(GOAL, start + roll);
  const steps = [];
  for (let s = start + 1; s <= target; s++) steps.push(s);
  const landed = steps.length ? steps[steps.length - 1] : start;

  const rawJump = jumpAt(landed, layout);
  const shieldBlockedTail = rawJump?.kind === 'tail' && hasShield ? rawJump : null;
  const jump = shieldBlockedTail ? null : rawJump;
  const special = !rawJump ? specialAt(landed, layout) : null;
  const finalSquare = jump ? jump.to : special ? special.to : landed;

  const visited = new Set([start, ...steps, finalSquare]);
  if (special) {
    for (let s = special.from; s <= special.to; s++) visited.add(s);
  }
  const shardsFound = (layout.starShards ?? []).filter(sq => visited.has(sq) && !collectedShards.includes(sq));

  const fossilKind = (!rawJump && !special && layout.fossils?.[landed])
    ? layout.fossils[landed]
    : null;
  const fossilFound = fossilKind && !foundFossils.includes(fossilKind)
    ? { square: landed, kind: fossilKind }
    : null;

  return {
    from: start,
    roll,
    steps,
    landed,
    jump,
    shieldBlockedTail,
    special,
    fossilFound,
    fossilKind,
    extraRoll: Boolean(special?.extraRoll) && finalSquare < GOAL,
    grantShield: Boolean(special?.grantShield),
    shardsFound,
    to: finalSquare,
    won: finalSquare === GOAL,
  };
}

/** Creates a fresh 1–4 player 100-square game state with a freshly randomized mountain layout. */
export function createGame({ players = 2, seats = null, random = Math.random, layout = null, short = false } = {}) {
  const count = seats?.length
    ? Math.max(2, Math.min(4, seats.length))
    : Math.max(2, Math.min(4, Math.round(players)));
  const boardLayout = layout ?? generateBoardLayout(random, { short });
  return {
    version: 3,
    variant: 'dalur',
    goal: GOAL,
    players: count,
    ...(short && { short: true }),
    positions: Array.from({ length: count }, () => short ? SHORT_START : 1),
    shields: Array.from({ length: count }, () => short),
    collectedShards: [],
    layout: boardLayout,
    fossils: boardLayout.fossils,
    foundFossils: [],
    turn: 0,
    turnNumber: 0,
    winner: null,
    lastRoll: null,
  };
}

/** Pure state transition: applies one roll for the active player and returns `{ state, outcome }`. */
export function applyTurn(state, roll) {
  if (state.winner !== null) throw new Error('Game is already finished.');
  const player = state.turn;
  const from = state.positions[player];
  const layout = state.layout ?? DEFAULT_LAYOUT;
  const outcome = resolveTurn(from, roll, {
    layout,
    hasShield: Boolean(state.shields?.[player]),
    collectedShards: state.collectedShards ?? [],
    foundFossils: state.foundFossils ?? [],
  });

  const positions = [...state.positions];
  positions[player] = outcome.to;

  const shields = [...(state.shields ?? Array.from({ length: state.players }, () => false))];
  if (outcome.shieldBlockedTail) shields[player] = false;
  if (outcome.grantShield) shields[player] = true;

  const collectedShards = outcome.shardsFound.length
    ? [...(state.collectedShards ?? []), ...outcome.shardsFound]
    : [...(state.collectedShards ?? [])];

  const foundFossils = outcome.fossilFound
    ? [...(state.foundFossils ?? []), outcome.fossilFound.kind]
    : [...(state.foundFossils ?? [])];

  const winner = outcome.won ? player : null;
  const nextTurn = winner !== null
    ? player
    : outcome.extraRoll
      ? player
      : (player + 1) % state.players;

  return {
    state: {
      ...state,
      positions,
      shields,
      collectedShards,
      foundFossils,
      turn: nextTurn,
      turnNumber: (state.turnNumber ?? 0) + 1,
      winner,
      lastRoll: roll,
    },
    outcome: { ...outcome, player, nextTurn },
  };
}

/** Validates a restored 100-square RNG save snapshot; safely rejects older 80-square or corrupt saves. */
export function validateGame(saved) {
  if (!saved || typeof saved !== 'object' || saved.variant !== 'dalur' || saved.goal !== GOAL) return false;
  if (!Number.isInteger(saved.players) || saved.players < 2 || saved.players > 4) return false;
  if (!Array.isArray(saved.positions) || saved.positions.length !== saved.players) return false;
  const first = saved.short === true ? SHORT_START : 1;
  if (!saved.positions.every(p => Number.isInteger(p) && p >= first && p <= GOAL)) return false;
  if (!Number.isInteger(saved.turn) || saved.turn < 0 || saved.turn >= saved.players) return false;
  if (saved.winner !== null && (!Number.isInteger(saved.winner) || saved.winner < 0 || saved.winner >= saved.players)) return false;
  if (saved.shields && (!Array.isArray(saved.shields) || saved.shields.length !== saved.players)) return false;
  if (saved.collectedShards && !Array.isArray(saved.collectedShards)) return false;
  if (saved.foundFossils && !Array.isArray(saved.foundFossils)) return false;
  if (saved.roster && (!Array.isArray(saved.roster) || saved.roster.length !== saved.players)) return false;
  if (saved.computers && (!Array.isArray(saved.computers) || saved.computers.length !== saved.players)) return false;
  const L = saved.layout;
  if (!L || !Array.isArray(L.dinos) || !L.dinos.length || !Array.isArray(L.specialTiles)) return false;
  if (!Array.isArray(L.starShards) || !Array.isArray(L.fossilSquares) || !L.fossils) return false;
  for (const d of L.dinos) {
    if (!d || typeof d !== 'object') return false;
    if (!d.neck && !d.tail) return false;
    if (d.neck && (!Number.isInteger(d.neck.from) || !Number.isInteger(d.neck.to) || d.neck.from <= first || d.neck.to >= GOAL || d.neck.to <= d.neck.from)) return false;
    if (d.tail && (!Number.isInteger(d.tail.from) || !Number.isInteger(d.tail.to) || d.tail.from >= GOAL || d.tail.to <= first || d.tail.to >= d.tail.from)) return false;
  }
  for (const s of L.specialTiles) {
    if (!s || typeof s !== 'object' || !Number.isInteger(s.from) || !Number.isInteger(s.to) || s.from <= first || s.to >= GOAL || s.to <= s.from) return false;
  }
  for (const sq of L.fossilSquares) {
    if (!Number.isInteger(sq) || sq <= first || sq >= GOAL || !FOSSIL_KIND_IDS.has(L.fossils[sq])) return false;
  }
  return true;
}
