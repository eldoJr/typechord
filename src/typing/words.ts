const WORDS = `
about above after again air all along also always animal answer any around ask away back
because before begin below between big black blue book both bring build call carry change
child city clear close cold color come could country cross day dark deep door down dream
drink early earth easy eight end enough every eye face fall family far fast feel few field
find fire first five flower follow food found four friend from front full game gentle give
glass good great green ground grow hand happy hard head hear heart help high home hope
horse house idea inside island join keep kind know land large last late laugh learn leave
left light line little live long look love made make many maybe melody moon more morning
mountain music near never night noise note nothing ocean often old open order other over
paper people piano place plant play point quick quiet rain read ready river road rock room
round run same sea second see send shape short should show side silver simple sing sleep
small smile snow some song soon sound space speak spring star start still stone story
strong summer sun sweet table tell thing think three through time today together tree
turn under until voice walk warm watch water wave week while white whole wind window
winter wonder word work world write year yellow young
`
  .trim()
  .split(/\s+/)

/** Random words, never the same word twice in a row. */
export function generateWords(count: number): string[] {
  const out: string[] = []
  let previous = ''
  while (out.length < count) {
    const word = WORDS[Math.floor(Math.random() * WORDS.length)]
    if (word === previous) continue
    out.push(word)
    previous = word
  }
  return out
}

/** Repeats a list until it has at least `count` words. */
export function repeatTo(words: string[], count: number): string[] {
  const out: string[] = []
  while (out.length < count) out.push(...words)
  return out
}

/** Cleans pasted text into typeable lowercase words (plain ASCII, no accents). */
export function parseText(raw: string): string[] {
  return raw
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\x20-\x7E\s]/g, '')
    .toLowerCase()
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2000)
}
