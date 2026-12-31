// Roots are matched at a word start or after a common prefix, so ordinary
// surnames that merely contain the same letters stay allowed.
const PREFIX = '(?:за|на|по|про|при|пере|від|вид|від|ви|вы|до|у|о|об|от|не|ни)?';
const ROOTS = ['ху[йїяєюеи]', 'п[иіы]зд', '[єеё]ба[влнтш]', '[єеё]бу[чт]', 'бля', 'муд[аи][кл]', 'п[иіе]д[оа]р', 'г[ао]ндон', 'залуп', 'курв', 'шлюх', 'дроч'];
const rude = new RegExp(`(?<!\\p{L})${PREFIX}(?:${ROOTS.join('|')})`, 'u');
const words = /(?<!\p{L})(?:сук[аиоу]|суч[аи]ра|fuck\p{L}*|shit|bitch\p{L}*|cunt|nigg(?:er|a)|porn\p{L}*)(?!\p{L})/u;

const LATIN: Record<string, string> = { a: 'а', e: 'е', o: 'о', p: 'р', c: 'с', x: 'х', y: 'у', i: 'і', k: 'к', m: 'м', t: 'т', 3: 'з', 0: 'о' };

/** Catches plain swearing, also with separators («х.у.й») or Latin look-alikes. Players report the rest. */
export function isRude(alias: string): boolean {
  const text = alias.normalize('NFC').toLowerCase();
  // Only single letters are glued: «Іван Сук» must not become one word.
  const glued = text.replace(/(?<!\p{L})(\p{L})[ '.’_-]+(?=\p{L}(?!\p{L}))/gu, '$1');
  return [text, glued].some(value => {
    const cyrillic = /\p{Script=Cyrillic}/u.test(value) ? value.replace(/[a-z03]/g, ch => LATIN[ch] ?? ch) : value;
    return [value, cyrillic].some(v => words.test(v) || rude.test(v));
  });
}
