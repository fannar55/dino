// The lines this checkout ships whose request the owner rejected on a yes/no page (remake/assets/audio/heard/), waiting for a new
// take: "<set>/<id>" -> why it waits and where the new take is made. tests/heard.test.mjs lets these, and only these, ship a
// rejected request, and fails on an entry that is no longer rejected (its new take is in): then take it out of here.
export const WAITING = {
  'book/book_myndband_bekkjarmynd_4': '„mega“ is said „meiga“ (his word of 2026-12-22): four new takes wait for his pick by ear',
  'book/book_myndband_bekkjarmynd_14': '„leggist“ was said wrongly, as „lekkist“ (his word of 2026-12-22): four new takes, and one with other words, wait for his pick by ear',
  'book/book_myndband_bekkjarmynd_33': 'sent back on 2026-12-22: five new takes wait for his pick by ear',
  'book/book_myndband_bekkjarmynd_37': '„Hausinn á Mosa“ was said wrongly, „Mosa“ as „Mósa“ (his word of 2026-12-23): four new takes wait for his pick by ear',
};
