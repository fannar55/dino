// Spoken in both the chapter and the book. tests/friends.test.mjs checks the
// captions against the voice sources, which are kept out of the web build.
const CAPTIONS = {
  fq_egill_wait: 'Mosi, varstu búinn að bíða lengi eftir mér?',
  fq_mosi_wait: 'Sérðu stóra tréð? Ég sá alveg yfir það þegar ég kom hingað.',
  fq_mosi_festival: 'Stærsta veisla skógarins! Við syngjum og dönsum þegar stjörnurnar kvikna.',
  fq_egill_alone: 'Varstu þá alveg einn?',
  fq_mosi_alone: 'Nei, snigillinn beið með mér! Kannski hittum við hann á leiðinni.',
  fq_egill_snail: 'Mosi! Er þetta snigillinn sem beið með þér?',
  fq_mosi_snail: 'Já! Hann lagði af stað í gær.',
  fq_egill_song: 'Má ég búa til lag á bakinu á þér?',
  fq_kambedla_song: 'Já! Veldu þrjá tóna. Ég skal muna þá.',
  fq_egill_tickle: 'Kitlar þig þegar ég spila?',
  fq_kambedla_tickle: 'Bara á einni plötu. Hí hí! Þú fannst hana!',
  fq_egill_party: 'Spilarðu þá í veislunni?',
  fq_kambedla_party: 'Já! Þegar ég kem upp á fjallið skaltu hlusta vel.',
  fq_egill_mysong: 'Þetta er lagið mitt!',
  fq_kambedla_remember: 'Ég sagði þér að ég myndi muna það.',
  fq_egill_frog: 'Má froskurinn líka koma með?',
  fq_uggedla_frog: 'Já! Hann er reyndar búinn að velja sér sæti.',
  fq_egill_fish: 'Af hverju sleppirðu litlu fiskunum?',
  fq_uggedla_fish: 'Svo þeir geti orðið stórir. Sjáðu hvað þessi er snöggur!',
  fq_egill_whereseat: 'Hvar ætlar hann að sitja?',
  fq_uggedla_seat: 'Uss… ekki segja Mosa. Hann kemst að því bráðum!',
  fq_egill_seat: 'Þarna er sætið hans!',
  fq_mosi_seat: 'Hvaða sæti?',
  fq_mosi_nose: 'Á nefinu á mér?!',
  fq_egill_blink: 'Hvernig segi ég hæ á ljósflugumáli?',
  fq_thorsedla_blink: 'Blikkaðu tvisvar. Svona!',
  fq_egill_slow: 'Geturðu farið hægt fyrst?',
  fq_thorsedla_slow: 'Auðvitað. Við byrjum í sömu hæð og laufblaðið þarna.',
  fq_egill_wing: 'Hvernig beygirðu í loftinu?',
  fq_flugedla_wing: 'Ég halla mér svona. Sérðu?',
  fq_egill_wind: 'Hvar er vindurinn þegar það er logn?',
  fq_flugedla_wind: 'Ég veit það ekki. En þú varst með svolítið af honum í kinnunum!',
  fq_egill_try: 'Má ég líka prófa?',
  fq_flugedla_try: 'Já! Hallaðu þér eins og ég.',
  fq_flugedla_name: 'Hvað eigum við að kalla litla vin okkar?',
  fq_egill_name_pila: 'Ég ætla að kalla þig Pílu!',
  fq_egill_name_fifa: 'Þú skalt heita Fífa!',
  fq_egill_name_neisti: 'Neisti! Það passar við þig.',
  fq_egill_hi_pila: 'Hæ, Píla! Mundirðu eftir mér?',
  fq_egill_hi_fifa: 'Hæ, Fífa! Mundirðu eftir mér?',
  fq_egill_hi_neisti: 'Hæ, Neisti! Mundirðu eftir mér?',
  fq_egill_quiet: 'Eigum við að syngja svo lágt að enginn heyri?',
  fq_sloedla_quiet: 'Kannski… Heyrirðu í mér núna?',
  fq_egill_frogs: 'Heldurðu að froskarnir muni lagið?',
  fq_sloedla_frogs: 'Þeir kunna að minnsta kosti fyrsta kvakkið.',
  fq_egill_hum: 'Má ég raula með þér?',
  fq_sloedla_hum: 'Já. Þá þori ég kannski aðeins hærra.',
  fq_sloedla_scare: 'Verður þú aldrei hræddur, Egill?',
  fq_egill_sometimes: 'Jú, stundum.',
  fq_sloedla_sometimes: 'Ég líka. Eigum við að byrja alveg pínulágt?',
  fq_egill_up: 'Ég var pínu hræddur þarna uppi.',
  fq_sloedla_up: 'En þú flaugst samt! Þá ætla ég að prófa að syngja.',
  fq_egill_mosi: 'Mosi hjálpar mér.',
  fq_sloedla_mosi: 'Mosi, viltu þá vera hérna hjá okkur báðum?',
  fq_egill_whisper: 'Kanntu að hvísla?',
  fq_egill_toes: 'Ég fann þetta í tánum!',
  fq_egill_ours: 'Heyrðirðu lagið okkar alveg hingað upp?',
  fq_egill_know: 'Þú kannt það!',
  fq_egill_softer: 'Geturðu hvíslað enn lægra?',
  fq_egill_puff: 'Nú heyrði bara fífan í þér.',
  fq_mosi_back: 'Egill! Þú komst aftur!',
  fq_egill_back: 'Ég sagði þér það!',
  fq_mosi_thinking: 'Veistu hvað? Ég var einmitt að hugsa um þig.',
  fq_mosi_visit: 'Hvern langar þig að hitta?',
  fq_mosi_again: 'Eigum við að kasta teningunum aftur, Egill?',
  fq_kambedla_again: 'Egill! Manstu að segja eitt?',
  fq_uggedla_again: 'Eigum við að veiða saman aftur?',
  fq_thorsedla_again: 'Hálsinn á mér hefur lengst síðan síðast!',
  fq_flugedla_again: 'Ég man eftir þér, Egill! En hvar voru pörin?',
  fq_sloedla_again: 'Ég hef verið að raula lagið okkar, Egill!',
  k1_egill_what: 'Hvað er stjörnuhátíð?',
  k2_egill_high: 'Er það hátt?',
  k2_thorsedla_high: 'Mjög hátt. En ég held á þér.',
  k1_egill_giggle: 'Hí hí!',
  k5_egill_hum: 'Mmm, mmm…',
};

export const BIRD_NAMES = { pila: 'Píla', fifa: 'Fífa', neisti: 'Neisti' };
export const FRIEND_NAMES = {
  mosi: 'Mosi', kambedla: 'Kambeðla', uggedla: 'Uggeðla', thorsedla: 'Þórseðla',
  flugedla: 'Flugeðla', sloedla: 'Slóeðla', gramedla: 'Grameðla', egill: 'Egill',
};
export function friendEntry(id) {
  if (!Object.hasOwn(CAPTIONS, id)) throw new Error('Unknown friend line ' + id);
  return { audio: id, text: CAPTIONS[id], speaker: id.split('_')[1] };
}

// The third subject follows the first. In the book all three can be heard again.
function question(id, icon, label, ask, answer, after) {
  return { id, icon, label, ask, answer, after };
}
export const QUESTIONS = {
  mosi: [
    question('mosi_wait', 'leaf', 'Biðin', 'fq_egill_wait', 'fq_mosi_wait'),
    question('mosi_festival', 'star', 'Hátíðin', 'k1_egill_what', 'fq_mosi_festival'),
    question('mosi_alone', 'shell', 'Varstu einn?', 'fq_egill_alone', 'fq_mosi_alone'),
  ],
  kambedla: [
    question('kambedla_song', 'note', 'Lagið mitt', 'fq_egill_song', 'fq_kambedla_song'),
    question('kambedla_tickle', 'feather', 'Kitlar þetta?', 'fq_egill_tickle', 'fq_kambedla_tickle'),
    question('kambedla_party', 'star', 'Í veislunni?', 'fq_egill_party', 'fq_kambedla_party'),
  ],
  uggedla: [
    question('uggedla_frog', 'frog', 'Froskurinn', 'fq_egill_frog', 'fq_uggedla_frog'),
    question('uggedla_fish', 'fish', 'Litlu fiskarnir', 'fq_egill_fish', 'fq_uggedla_fish'),
    question('uggedla_seat', 'eye', 'Hvar situr hann?', 'fq_egill_whereseat', 'fq_uggedla_seat'),
  ],
  thorsedla: [
    question('thorsedla_high', 'mountain', 'Er það hátt?', 'k2_egill_high', 'k2_thorsedla_high'),
    question('thorsedla_blink', 'fly', 'Ljósflugan', 'fq_egill_blink', 'fq_thorsedla_blink'),
    question('thorsedla_slow', 'leaf', 'Hægt fyrst?', 'fq_egill_slow', 'fq_thorsedla_slow'),
  ],
  flugedla: [
    question('flugedla_wing', 'wing', 'Vængirnir', 'fq_egill_wing', 'fq_flugedla_wing'),
    question('flugedla_wind', 'air', 'Vindurinn', 'fq_egill_wind', 'fq_flugedla_wind'),
    question('flugedla_try', 'eye', 'Má ég prófa?', 'fq_egill_try', 'fq_flugedla_try'),
  ],
  sloedla: [
    question('sloedla_quiet', 'heart', 'Bara við tvö?', 'fq_egill_quiet', 'fq_sloedla_quiet'),
    question('sloedla_frogs', 'frog', 'Froskarnir', 'fq_egill_frogs', 'fq_sloedla_frogs'),
    question('sloedla_hum', 'note', 'Raula saman?', 'fq_egill_hum', 'fq_sloedla_hum'),
  ],
  gramedla: [
    question('gramedla_whisper', 'feather', 'Hvísla', 'fq_egill_whisper', null, 'fq_egill_toes'),
    question('gramedla_song', 'note', 'Lagið okkar', 'fq_egill_ours', null, 'fq_egill_know'),
    question('gramedla_softer', 'bubbles', 'Enn lægra?', 'fq_egill_softer', null, 'fq_egill_puff'),
  ],
};

export const ANSWERS = [
  question('sometimes', 'heart', 'Jú, stundum', 'fq_egill_sometimes', 'fq_sloedla_sometimes'),
  question('up', 'mountain', 'Þarna uppi', 'fq_egill_up', 'fq_sloedla_up'),
  question('mosi', 'leaf', 'Mosi hjálpar', 'fq_egill_mosi', 'fq_sloedla_mosi'),
];
export const NAMES = Object.entries(BIRD_NAMES).map(([id, name], i) =>
  question(id, ['wing', 'flower', 'star'][i], name, 'fq_egill_name_' + id));
