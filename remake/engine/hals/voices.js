import { createVoice } from '../scene/voice.js';
import { createTalk } from '../talk.js';

// Pronunciation-book-verified Icelandic Voice Director for "Háls og hali — Fjalladalurinn".
// - Exclusively uses mastered ElevenLabs v4 lines from `remake/assets/audio/hals/`.
// - Strict serialized FIFO queue: NO gameplay line EVER overwrites or cuts off a line in progress!
// - Waits for the real `<audio>` `ended` event (`voice.done(sound)`), starting safety fallback only
//   AFTER audio actually starts playing (`voice.started(sound)`), plus a gentle breath after speaking.

const REMAKE = new URL('../../', import.meta.url);

export const VOICE_CAPTIONS = Object.freeze({
  // Core hals_*
  hals_mosi_intro: 'Þetta er Háls og hali! Sá sem kemst fyrstur upp á topp vinnur.',
  hals_mosi_intro_neck: 'Ef þú lendir hjá hálsi, lyftir þórseðlan þér upp!',
  hals_mosi_intro_tail: 'En ef þú lendir á hala, rennurðu niður. Vúúú!',
  hals_mosi_roll: 'Ýttu á teninginn!',
  hals_mosi_count: 'Teldu með!',
  hals_mosi_1: 'Einn!',
  hals_mosi_2: 'Tveir!',
  hals_mosi_3: 'Þrír!',
  hals_mosi_4: 'Fjórir!',
  hals_mosi_5: 'Fimm!',
  hals_mosi_6: 'Sex!',
  hals_mosi_good: 'Vel gert!',
  hals_mosi_go: 'Áfram, Egill!',
  hals_mosi_near: 'Við erum næstum komnir upp!',
  hals_mosi_after_tail: 'Allt í lagi. Við klifrum bara aftur upp!',
  hals_mosi_new_fossil: 'Nýr steingervingur í safnið!',
  hals_mosi_won: 'Við unnum! Við komumst upp á topp!',
  hals_mosi_lost: 'Þórseðlan vann í þetta sinn. Reynum aftur!',
  hals_egill_yay: 'Jibbí!',
  hals_thor_hello: 'Halló, litli vinur! Viltu keppa við mig?',
  hals_thor_my_turn: 'Nú er komið að mér.',
  hals_thor_neck: 'Upp á hálsinn minn!',
  hals_thor_tail: 'Vúúú, niður halann!',
  hals_thor_fossil: 'Steingervingur!',
  hals_thor_won: 'Ég vann! Þetta var gaman.',
  hals_thor_you_won: 'Þú vannst! Vel gert, litli vinur!',
  hals_thor_again: 'Keppum aftur?',
  hals_fossil_ammonite: 'Ammónít. Ammónítar voru sjávardýr með undna skel.',
  hals_fossil_trilobite: 'Þríbroti. Þríbrotar skriðu á hafsbotninum löngu áður en risaeðlurnar komu.',
  hals_fossil_tooth: 'Risaeðlutönn. Þegar risaeðla missti tönn, óx ný tönn í staðinn.',
  hals_fossil_footprint: 'Fótspor. Risaeðla steig í mjúka leðju, og sporið varð að steini.',
  hals_fossil_leaf: 'Steingert laufblað. Það sýnir hvaða plöntur uxu á tímum risaeðlanna.',
  hals_fossil_amber: 'Raf með flugu. Flugan festist í trjákvoðu sem varð að rafi.',
  hals_fossil_egg: 'Risaeðluegg. Risaeðlur verptu eggjum, eins og fuglarnir gera í dag.',
  hals_fossil_skeleton: 'Beinagrind. Úr steingerðum beinum lærum við hvernig risaeðlurnar litu út.',
  // Varied hals2_*
  hals2_mosi_roll6_a: 'Vá, sexa! Hvílíkt kast!',
  hals2_mosi_roll6_b: 'Sex skref! Nú fljúgum við áfram!',
  hals2_egill_roll6: 'Jibbí! Ég fékk sex!',
  hals2_mosi_roll1_a: 'Eitt lítið skref, en öll skref telja!',
  hals2_mosi_roll1_b: 'Stutt skref, rólega og örugglega!',
  hals2_mosi_neck_short: 'Upp hálsinn! Þetta er svo skemmtilegt!',
  hals2_egill_neck: 'Hæ, Þórseðla! Upp, upp, upp!',
  hals2_thor_neck_giant: 'Haltu þér fast, nú förum við alveg upp til skýjanna!',
  hals2_mosi_tail_short: 'Úps, lítil rennibraut! Vúúú!',
  hals2_mosi_tail_giant: 'Hí hí! Risastór rennibraut niður halann! Vúúú!',
  hals2_egill_tail: 'Vúúú! Þetta kitlar í maganum!',
  hals2_thor_tail_giant: 'Hí hí, halinn minn er eins og rennibraut!',
  hals2_mosi_comfort_a: 'Ekkert mál! Við náum þessu samt!',
  hals2_mosi_comfort_b: 'Haha, góð ferð! Prófum bara aftur!',
  hals2_mosi_race_tie: 'Spennandi! Við erum hlið við hlið!',
  hals2_mosi_race_lead: 'Glæsilegt! Við erum komnir í forystu!',
  hals2_mosi_race_close: 'Bara örfá skref eftir upp á topp!',
  hals2_thor_close: 'Ó, þú ert svo nálægt toppnum!',
  hals2_mosi_fossil_b: 'Frábær fundur! Sjáðu hvað við fundum!',
  hals2_kambedla_turn: 'Nú er komið að mér! Plöturnar mínar eru tilbúnar!',
  hals2_kambedla_yay: 'Jibbí! Plöturnar mínar lýsa af gleði!',
  hals2_kambedla_won: 'Ég vann! Takk fyrir skemmtilegan leik!',
  hals2_sloedla_turn: 'Komið að mér! Hvað ætli teningurinn segi?',
  hals2_sloedla_won: 'Vá, ég náði á toppinn! Þetta var gaman!',
  // Dedicated Fjalladalurinn halsd_*
  halsd_mosi_valley_intro: 'Velkomin í Fjalladalinn! Klifrum upp á topp að gullstjörnunni!',
  halsd_mosi_globlom_a: 'Sjáðu, glóblóm! Það gefur okkur kraft tvö skref áfram!',
  halsd_mosi_globlom_b: 'Vá, hvað glóblómið ljómar fallega! Hoppum áfram!',
  halsd_egill_globlom: 'Glóblóm! Svo fallegt!',
  halsd_mosi_froskur_a: 'Kvakk, kvakk! Froskurinn hjálpar okkur að stökkva hátt!',
  halsd_mosi_froskur_b: 'Hopp! Þetta er risastórt froskahopp upp fjallið!',
  halsd_egill_froskur: 'Hæ, froskur! Stökkvum saman!',
  halsd_mosi_gullegg_a: 'Vá, gullna eggið! Við fáum aukakast!',
  halsd_mosi_gullegg_b: 'Gullna eggið í hreiðrinu! Kastaðu aftur!',
  halsd_egill_gullegg: 'Jibbí, gullna eggið! Ég má kasta aftur!',
  halsd_mosi_fidrildi_a: 'Fiðrildaskjöldur! Nú getur næsti hali ekki látið okkur renna!',
  halsd_mosi_fidrildi_b: 'Sjáðu fiðrildin! Þau vernda okkur á leiðinni upp!',
  halsd_egill_fidrildi: 'Fiðrildi! Þau flögra kringum okkur!',
  halsd_mosi_shield_save_a: 'Vá! Fiðrildaskjöldurinn bjargaði okkur frá halanum!',
  halsd_mosi_shield_save_b: 'Hjúkk! Fiðrildin gripu okkur og við rennum ekkert niður!',
  halsd_egill_shield_save: 'Takk, fiðrildi! Við rennum ekki niður!',
  halsd_mosi_shard_1: 'Fyrsta stjörnubrotið fundið! Tvö eftir!',
  halsd_mosi_shard_2: 'Annað stjörnubrotið! Bara eitt eftir!',
  halsd_mosi_shard_3: 'Vá! Öll þrjú stjörnubrotin fundin! Gullstjarnan skín!',
  halsd_kambedla_hello: 'Halló! Sjáum hver kemst fyrst upp á topp í Fjalladalnum!',
  halsd_kambedla_neck: 'Jibbí! Upp hálsinn hennar Þórseðlu!',
  halsd_kambedla_tail: 'Úps! Þetta kitlar! Vúúú, niður rennibrautina!',
  // Expanded 3–4 line variety across all events & dinosaurs
  halsd_egill_roll6_b: 'Sex! Við hlaupum upp fjallið!',
  halsd_egill_roll1: 'Hopp, bara lítið skref áfram!',
  halsd_mosi_roll1_c: 'Allt í lagi, eitt skref nær toppnum!',
  halsd_kambedla_neck_b: 'Takk fyrir farið, Þórseðla! Alla leið upp!',
  halsd_kambedla_neck_c: 'Sjáðu mig klifra hátt upp í fjallið!',
  halsd_sloedla_neck_a: 'Jibbí! Upp hálsinn, þetta er yndislegt!',
  halsd_sloedla_neck_b: 'Hærra og hærra! Takk, Þórseðla!',
  halsd_sloedla_neck_c: 'Sjáðu útsýnið hérna uppi!',
  halsd_thor_neck_c: 'Komdu á bakið, nú lyfti ég þér hærra!',
  halsd_kambedla_tail_b: 'Vúúú! Niður halann, þetta er algjört fjör!',
  halsd_kambedla_tail_c: 'Hí hí, plöturnar mínar hristast í rennibrautinni!',
  halsd_sloedla_tail_a: 'Vúúú! Niður halann á fullri ferð!',
  halsd_sloedla_tail_b: 'Hí hí, hvað þetta er skemmtileg rennibraut!',
  halsd_sloedla_tail_c: 'Allt í lagi, ég klifra bara aftur upp!',
  halsd_thor_tail_c: 'Passaðu þig, halinn minn er mjúk rennibraut! Vúúú!',
  halsd_egill_comfort: 'Hí hí, það var gaman! Klifrum aftur upp!',
  halsd_egill_globlom_b: 'Glóblómið gefur okkur aukakraft!',
  halsd_egill_froskur_b: 'Kvakk, kvakk! Hátt í loftið!',
  halsd_mosi_gullegg_c: 'Glæsilegt! Gullna eggið gefur okkur annað kast!',
  halsd_egill_fidrildi_b: 'Nú eigum við töfraskjöld úr fiðrildum!',
  halsd_mosi_shield_save_c: 'Frábært! Fiðrildin héldu okkur föstum á steininum!',
  halsd_egill_shard_1: 'Jibbí! Ég fann fyrsta stjörnubrotið!',
  halsd_mosi_shard_1_b: 'Sjáðu hvað það glitrar! Fyrsta stjörnubrotið er komið!',
  halsd_egill_shard_2: 'Annað stjörnubrotið! Nú vantar okkur bara eitt!',
  halsd_mosi_shard_2_b: 'Glæsilegt! Eitt stjörnubrot eftir á fjallinu!',
  halsd_egill_shard_3: 'Jibbí! Við fundum öll stjörnubrotin!',
  halsd_mosi_shard_3_b: 'Æðislegt! Nú skín gullstjarnan á toppnum!',
  halsd_egill_fossil: 'Sjáðu, Mosi! Þetta er steingervingur!',
  halsd_mosi_fossil_c: 'Þvílíkur fjársjóður! Setjum hann í safnið okkar!',
  halsd_kambedla_fossil: 'Sjáðu! Þarna er gamall steingervingur í fjallinu!',
  halsd_sloedla_fossil: 'Skemmtilegt! Þarna leynist steingervingur!',
  halsd_egill_race_tie: 'Jafnt! Við erum alveg á sama stað!',
  halsd_mosi_race_tie_b: 'Hvílíkt kapphlaup! Alveg hnífjafnt!',
  halsd_egill_race_lead: 'Jibbí! Við erum fremst!',
  halsd_mosi_race_lead_b: 'Frábært klifur, Egill! Við leiðum kapphlaupið!',
  halsd_egill_race_close: 'Ég sé gullstjörnuna! Við erum næstum á toppnum!',
  halsd_mosi_roll_b: 'Kastaðu teningnum, Egill! Hvert skyldum við fara næst?',
  halsd_mosi_roll_c: 'Það er komið að þér! Ýttu á teninginn!',
  halsd_kambedla_turn_b: 'Þá er komið að mér! Sjáum hvað teningurinn gefur!',
  halsd_kambedla_turn_c: 'Nú kasta ég! Vonandi fæ ég háa tölu!',
  halsd_kambedla_turn_d: 'Áfram í fjallið! Koma svo, teningur!',
  halsd_kambedla_hello_b: 'Gaman að spila með þér, Egill! Byrjum að klifra!',
  halsd_kambedla_hello_c: 'Halló, vinir! Hver skyldi ná gullstjörnunni fyrst?',
  halsd_kambedla_yay_b: 'Frábært! Nú hleyp ég upp fjallið!',
  halsd_kambedla_yay_c: 'Æðislegt! Þetta var gott kast!',
  halsd_kambedla_yay_d: 'Glæsilegt! Sjáðu mig hoppa áfram!',
  halsd_sloedla_turn_b: 'Þá er röðin komin að mér! Koma svo!',
  halsd_sloedla_turn_c: 'Nú kasta ég teningnum! Spennandi!',
  halsd_sloedla_yay_a: 'Jibbí! Þvílíkur kraftur!',
  halsd_sloedla_yay_b: 'Frábært! Nú svíf ég áfram!',
  halsd_sloedla_yay_c: 'Glæsilegt kast! Upp á næstu hæð!',
  halsd_thor_turn_b: 'Þá er komið að mér að kasta!',
  halsd_thor_turn_c: 'Sjáum hvert skrefin leiða mig núna!',
  halsd_egill_won: 'Jibbí! Við náðum gullstjörnunni! Við unnum!',
  halsd_mosi_won_b: 'Glæsilegt, Egill! Við klifruðum alla leið upp á topp!',
  halsd_kambedla_won_b: 'Jibbí! Ég náði gullstjörnunni! Spilum aftur bráðum!',
  halsd_kambedla_won_c: 'Þvílíkt ævintýri í Fjalladalnum! Ég vann!',
  halsd_sloedla_won_b: 'Jibbí! Ég komst fyrst að gullstjörnunni!',
  halsd_sloedla_won_c: 'Frábær leikur! Takk fyrir skemmtilegt kapphlaup!',
  halsd_thor_won_b: 'Ég náði á toppinn! Þetta var yndislegt kapphlaup!',
  halsd_thor_won_c: 'Gullstjarnan skín! Takk fyrir leikinn, litli vinur!',
  halsd_mosi_help_b: 'Ýttu á teninginn til að klifra upp að gullstjörnunni!',
  halsd_mosi_help_c: 'Hálsarnir hjálpa okkur upp, en halarnir eru rennibrautir!',
});

export const VOICE_POOLS = Object.freeze({
  valleyIntro: ['halsd_mosi_valley_intro'],
  mosiHelp: ['halsd_mosi_valley_intro', 'halsd_mosi_help_b', 'halsd_mosi_help_c'],
  nudge: ['hals_mosi_roll', 'halsd_mosi_roll_b', 'halsd_mosi_roll_c'],
  rollSix: ['hals2_mosi_roll6_a', 'hals2_mosi_roll6_b', 'hals2_egill_roll6', 'halsd_egill_roll6_b'],
  rollOne: ['hals2_mosi_roll1_a', 'hals2_mosi_roll1_b', 'halsd_egill_roll1', 'halsd_mosi_roll1_c'],
  neck: ['hals2_mosi_neck_short', 'hals2_egill_neck', 'hals_thor_neck', 'hals2_thor_neck_giant'],
  neckKambedla: ['halsd_kambedla_neck', 'halsd_kambedla_neck_b', 'halsd_kambedla_neck_c', 'hals2_kambedla_yay'],
  neckSloedla: ['halsd_sloedla_neck_a', 'halsd_sloedla_neck_b', 'halsd_sloedla_neck_c'],
  neckThor: ['hals_thor_neck', 'hals2_thor_neck_giant', 'halsd_thor_neck_c'],
  tail: ['hals2_mosi_tail_short', 'hals2_egill_tail', 'hals2_mosi_tail_giant', 'hals2_thor_tail_giant'],
  tailKambedla: ['halsd_kambedla_tail', 'halsd_kambedla_tail_b', 'halsd_kambedla_tail_c'],
  tailSloedla: ['halsd_sloedla_tail_a', 'halsd_sloedla_tail_b', 'halsd_sloedla_tail_c'],
  tailThor: ['hals_thor_tail', 'hals2_thor_tail_giant', 'halsd_thor_tail_c'],
  comfort: ['hals_mosi_after_tail', 'hals2_mosi_comfort_a', 'hals2_mosi_comfort_b', 'halsd_egill_comfort'],
  globlom: ['halsd_mosi_globlom_a', 'halsd_mosi_globlom_b', 'halsd_egill_globlom', 'halsd_egill_globlom_b'],
  froskur: ['halsd_mosi_froskur_a', 'halsd_mosi_froskur_b', 'halsd_egill_froskur', 'halsd_egill_froskur_b'],
  gullegg: ['halsd_mosi_gullegg_a', 'halsd_mosi_gullegg_b', 'halsd_egill_gullegg', 'halsd_mosi_gullegg_c'],
  fidrildi: ['halsd_mosi_fidrildi_a', 'halsd_mosi_fidrildi_b', 'halsd_egill_fidrildi', 'halsd_egill_fidrildi_b'],
  shieldSave: ['halsd_mosi_shield_save_a', 'halsd_mosi_shield_save_b', 'halsd_egill_shield_save', 'halsd_mosi_shield_save_c'],
  shard1: ['halsd_mosi_shard_1', 'halsd_egill_shard_1', 'halsd_mosi_shard_1_b'],
  shard2: ['halsd_mosi_shard_2', 'halsd_egill_shard_2', 'halsd_mosi_shard_2_b'],
  shard3: ['halsd_mosi_shard_3', 'halsd_egill_shard_3', 'halsd_mosi_shard_3_b'],
  fossilNew: ['hals_mosi_new_fossil', 'hals2_mosi_fossil_b', 'halsd_egill_fossil', 'halsd_mosi_fossil_c'],
  fossilKambedla: ['halsd_kambedla_fossil', 'hals2_kambedla_yay', 'halsd_kambedla_yay_c'],
  fossilSloedla: ['halsd_sloedla_fossil', 'halsd_sloedla_yay_a', 'halsd_sloedla_yay_b'],
  fossilThor: ['hals_thor_fossil', 'halsd_kambedla_fossil', 'halsd_sloedla_fossil'],
  raceTie: ['hals2_mosi_race_tie', 'halsd_egill_race_tie', 'halsd_mosi_race_tie_b'],
  raceLead: ['hals2_mosi_race_lead', 'hals_mosi_go', 'halsd_egill_race_lead', 'halsd_mosi_race_lead_b'],
  raceClose: ['hals2_mosi_race_close', 'hals_mosi_near', 'hals2_thor_close', 'halsd_egill_race_close'],
  thorClose: ['hals2_thor_close'],
  turnKambedla: ['hals2_kambedla_turn', 'halsd_kambedla_turn_b', 'halsd_kambedla_turn_c', 'halsd_kambedla_turn_d'],
  kambedlaHello: ['halsd_kambedla_hello', 'halsd_kambedla_hello_b', 'halsd_kambedla_hello_c'],
  kambedlaYay: ['hals2_kambedla_yay', 'halsd_kambedla_yay_b', 'halsd_kambedla_yay_c', 'halsd_kambedla_yay_d'],
  turnSloedla: ['hals2_sloedla_turn', 'halsd_sloedla_turn_b', 'halsd_sloedla_turn_c'],
  sloedlaYay: ['halsd_sloedla_yay_a', 'halsd_sloedla_yay_b', 'halsd_sloedla_yay_c'],
  turnThor: ['hals_thor_my_turn', 'halsd_thor_turn_b', 'halsd_thor_turn_c'],
  wonEgill: ['hals_mosi_won', 'halsd_egill_won', 'halsd_mosi_won_b'],
  wonKambedla: ['hals2_kambedla_won', 'halsd_kambedla_won_b', 'halsd_kambedla_won_c'],
  wonSloedla: ['hals2_sloedla_won', 'halsd_sloedla_won_b', 'halsd_sloedla_won_c'],
  wonThor: ['hals_thor_won', 'halsd_thor_won_b', 'halsd_thor_won_c'],
});

export function speakerOfLine(id) {
  if (!id) return 'mosi';
  if (id.startsWith('hals_fossil_')) return 'narrator';
  if (id.includes('_thor_')) return 'thorsedla';
  if (id.includes('_kambedla_')) return 'kambedla';
  if (id.includes('_sloedla_')) return 'sloedla';
  if (id.includes('_egill_')) return 'egill';
  return 'mosi';
}

/** Non-repeating shuffled variant picker per pool. */
export function createVariantPicker(random = Math.random) {
  const bags = new Map();
  const last = new Map();

  function pick(poolName, available = null) {
    const raw = Array.isArray(poolName) ? poolName : (VOICE_POOLS[poolName] ?? []);
    const items = available ? raw.filter(id => available(id)) : [...raw];
    if (!items.length) return null;
    if (items.length === 1) { last.set(poolName, items[0]); return items[0]; }
    const key = typeof poolName === 'string' ? poolName : raw.join('|');
    let bag = (bags.get(key) ?? []).filter(id => items.includes(id));
    if (!bag.length) {
      bag = [...items];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag[0] === last.get(key) && bag.length > 1) {
        [bag[0], bag[1]] = [bag[1], bag[0]];
      }
    }
    const chosen = bag.shift();
    bags.set(key, bag);
    last.set(key, chosen);
    return chosen;
  }

  return { pick, reset() { bags.clear(); last.clear(); } };
}

/** True spoken duration without trailing silence, read from the `mouth` track in `lines.json`. */
export function spokenSeconds(line) {
  if (!line) return 0;
  const mouth = line.mouth;
  if (!mouth) return line.duration ?? 1.6;
  let last = mouth.length - 1;
  while (last > 0 && mouth[last] === '0') last--;
  return ((last + 1) / mouth.length) * (line.duration ?? 1.6);
}

/**
 * Serialized, non-overlapping voice controller:
 * - Every call to `say()` / `sayPool()` queues cleanly behind whatever line is currently playing
 *   so NO recording ever cuts off or overwrites another recording!
 * - Always waits until the real `<audio>` finishes (`voice.done(sound)`), starting its fallback timer
 *   only AFTER audio actually begins playing (`voice.started(sound)`).
 * - Only `stop()` (Skip / Close / New Game) or `cancelNudge()` (rolling right during an idle nudge) cancels playback.
 */
export function createDalurVoices({
  lines = {},
  onSpeaking = null,
  onBubble = null,
  muted = false,
  random = Math.random,
  voiceImpl = null,
} = {}) {
  const picker = createVariantPicker(random);
  const talk = createTalk({ jaw: 18, nod: 2.2, tilt: 1.6 });

  let activeSpeaker = null;
  let activeToken = null;
  let activeSound = null;
  let activeIsNudge = false;
  let activePlaying = false;
  let activeCancel = null;
  let pendingCount = 0;
  let stopEpoch = 0;
  let queueTail = Promise.resolve();

  const voice = voiceImpl ?? createVoice({
    onSpeaking(on) {
      onSpeaking?.(on);
      if (!on) activeSound = null;
    },
  });
  voice.muted = Boolean(muted);

  let lineTable = lines ?? {};
  const entryOf = id => (lineTable && Object.hasOwn(lineTable, id) ? lineTable[id] : null);
  const hasLine = id => Boolean(entryOf(id)?.src);
  const resolveUrl = src => (src ? new URL(src, REMAKE).href : null);

  function stop() {
    stopEpoch++;
    activeIsNudge = false;
    activePlaying = false;
    const cancel = activeCancel;
    activeCancel = null;
    voice.stop();
    talk.stop();
    activeSpeaker = null;
    activeToken = null;
    activeSound = null;
    onBubble?.(null);
    cancel?.();
  }

  /** Cancels ONLY an idle nudge ("Ýttu á teninginn!") when the player clicks to roll — never cancels story/event speech! */
  function cancelNudge() {
    if (activeIsNudge) stop();
  }

  function playOne(id, { bubble = true, speaker = null, breathMs = 220, isNudge = false } = {}, myStopEpoch) {
    if (myStopEpoch !== stopEpoch || !id) return Promise.resolve();
    const entry = entryOf(id);
    const caption = VOICE_CAPTIONS[id] ?? '';
    const who = speaker ?? speakerOfLine(id);
    const duration = entry?.duration ?? Math.max(1.5, caption.length * 0.068);
    const spokenMs = Math.max(600, Math.round(spokenSeconds(entry ?? { duration }) * 1000));
    const fullDurationMs = Math.max(spokenMs, Math.round(duration * 1000));

    activeSpeaker = who;
    activeIsNudge = Boolean(isNudge);
    activePlaying = true;

    if (bubble && caption) onBubble?.({ id, speaker: who, text: caption });
    activeToken = talk.say({ mouth: entry?.mouth ?? null, duration, text: caption });

    const url = entry?.src ? resolveUrl(entry.src) : null;
    const sound = url && !voice.muted ? voice.play(url) : null;
    activeSound = sound;

    return new Promise(resolve => {
      const queuedAt = performance.now();
      const readMs = Math.min(2600, Math.max(850, Math.round(spokenMs * 0.78)));
      let startedAt = null;
      let finishedAudioAt = null;
      let pollTimer = null;
      let settled = false;

      const finish = () => {
        if (settled) return;
        settled = true;
        clearTimeout(pollTimer);
        if (activeCancel === cancelNow) activeCancel = null;
        if (myStopEpoch === stopEpoch) {
          talk.stop(activeToken);
          activeToken = null;
          activeSound = null;
          activeSpeaker = null;
          activeIsNudge = false;
          activePlaying = false;
          if (bubble) onBubble?.(null);
        }
        resolve();
      };

      const cancelNow = () => {
        if (settled) return;
        settled = true;
        clearTimeout(pollTimer);
        resolve();
      };
      activeCancel = cancelNow;

      const poll = () => {
        if (settled) return;
        if (myStopEpoch !== stopEpoch) {
          cancelNow();
          return;
        }
        const now = performance.now();

        if (!sound) {
          // Muted or caption-only fallback: give child time to read the caption cleanly
          if (now - queuedAt >= readMs + breathMs) { finish(); return; }
          pollTimer = setTimeout(poll, 45);
          return;
        }

        if (startedAt === null && voice.started?.(sound)) {
          startedAt = now;
        }

        if (voice.done(sound)) {
          // If autoplay was blocked or audio failed to start, keep the caption readable for `readMs` instead of flashing away in 220ms!
          if (startedAt === null) {
            if (now - queuedAt >= readMs + breathMs) { finish(); return; }
            pollTimer = setTimeout(poll, 45);
            return;
          }
          if (finishedAudioAt === null) finishedAudioAt = now;
          // Hold a tiny natural breath after the MP3 finishes before the next action starts
          if (now - finishedAudioAt >= breathMs) { finish(); return; }
          pollTimer = setTimeout(poll, 40);
          return;
        }

        // Safety fallback ONLY if audio genuinely stalls:
        // - If audio started playing, allow fullDurationMs + 2500ms before giving up
        // - If audio never started (e.g. hung fetch), fall back cleanly after 3200ms
        if (startedAt !== null && now - startedAt >= fullDurationMs + 2500) {
          voice.stop(sound);
          finish();
          return;
        }
        if (startedAt === null && now - queuedAt >= Math.max(2600, Math.min(4200, fullDurationMs + 1200))) {
          voice.stop(sound);
          finish();
          return;
        }
        pollTimer = setTimeout(poll, 45);
      };
      pollTimer = setTimeout(poll, 45);
    });
  }

  /**
   * Enqueues `id` strictly after any currently speaking line so nothing is ever cut off or overwritten.
   * Returns a Promise resolving once THIS line (and its brief trailing breath) has completely finished.
   */
  function say(id, options = {}) {
    if (!id) return Promise.resolve();
    if (options.isNudge && (activePlaying || pendingCount > 0)) return Promise.resolve();
    const myStopEpoch = stopEpoch;
    pendingCount++;
    const run = queueTail
      .then(() => playOne(id, options, myStopEpoch))
      .finally(() => { pendingCount = Math.max(0, pendingCount - 1); });
    queueTail = run.catch(() => {});
    return run;
  }

  function sayPool(poolName, options = {}) {
    const id = picker.pick(poolName, key => hasLine(key) || Object.hasOwn(VOICE_CAPTIONS, key));
    if (!id) return Promise.resolve();
    return say(id, options);
  }

  function waitUntilQuiet() {
    return queueTail;
  }

  function preload() {
    const srcs = Object.keys(VOICE_CAPTIONS)
      .map(id => entryOf(id)?.src)
      .filter(Boolean)
      .map(resolveUrl);
    return voice.preload?.(srcs, { atOnce: 4 }) ?? Promise.resolve();
  }

  function update(dt) {
    const pose = talk.update(Math.min(0.06, Math.max(0, Number(dt) || 0)));
    if (!pose) return { speaker: null, open: 0, nod: 0, tilt: 0 };
    return {
      speaker: activeSpeaker,
      open: talk.open ?? 0,
      nod: pose.nod ?? 0,
      tilt: pose.tilt ?? 0,
    };
  }

  function dispose() {
    stop();
    voice.dispose?.();
  }

  return {
    say,
    sayPool,
    stop,
    cancelNudge,
    waitUntilQuiet,
    setLines(newLines) { lineTable = newLines ?? {}; },
    unlock() { voice.unlock?.(); },
    preload,
    update,
    dispose,
    pick: poolName => picker.pick(poolName, key => hasLine(key) || Object.hasOwn(VOICE_CAPTIONS, key)),
    get muted() { return voice.muted; },
    set muted(v) { voice.muted = Boolean(v); if (voice.muted) stop(); },
    get speaking() { return activePlaying || pendingCount > 0 || Boolean(activeSound && !voice.done(activeSound)); },
  };
}
