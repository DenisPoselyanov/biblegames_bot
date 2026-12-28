/**
 * Lessons of the new places. Every verse is quoted word for word (Огієнко);
 * the retellings in «Знайди помилку» follow the verse named in the explanation.
 */
import type { LessonBlock, LessonDetail } from '../../../contracts/api/learning';
import { ENTRIES, previewLesson } from '../catalogue/catalogue';

type Draft = [blockType: string, payload: Record<string, unknown>];

const TRANSLATION = 'Огієнко';

export function lessonOf(title: string, blocks: LessonBlock[]): LessonDetail {
  return { ...previewLesson(title, []).lesson, title, blocks: blocks.map((b, position) => ({ ...b, position })) };
}

const made = (id: string, drafts: Draft[]): LessonBlock[] =>
  drafts.map(([blockType, payload], i) => ({ id: `${id}-${i}`, position: i, blockType, schemaVersion: 1, payload }));

/** One verse a day: read it, put it back together, take it into the day. */
function day(id: string, title: string, reference: string, parts: string[], prompt: string) {
  return {
    title,
    blocks: made(`daily-${id}`, [
      ['heading', { text: title }],
      ['scripture', { reference, translation: TRANSLATION, text: parts.join(' ') }],
      ['verse_builder', { reference, translation: TRANSLATION, parts }],
      ['reflection', { prompt }],
    ]),
  };
}

export const DAYS = [
  day('jonah-1-9', 'Кого ти боїшся?', 'Йона 1:9',
    ['І сказав він до них:', 'Я єврей,', 'і боюся я Господа, Небесного Бога,', 'що вчинив море та суходіл.'],
    'Йона тікає від Того, Кого сам називає Творцем моря. Де твої слова й твої кроки сьогодні розходяться?'),
  day('jonah-2-3', 'Молитва з глибини', 'Йона 2:2',
    ['та й казав:', 'Я кликав з нещастя свого до Господа,', 'і відповідь дав Він мені,', 'із нутра шеолу кричав я, і почув Ти мій голос!'],
    'Із якого місця тобі зараз найважче молитися?'),
  day('jonah-3-10', 'Бог, який жалує', 'Йона 3:10',
    ['І побачив Бог їхні вчинки,', 'що звернули зо своєї злої дороги,', 'і пожалував Бог щодо того лиха,', 'про яке говорив, що їм учинить, і не вчинив.'],
    'Кому тобі важко бажати милості?'),
  day('jonah-4-11', 'Запитання без відповіді', 'Йона 4:11',
    ['А Я не змилувався б над Ніневією, цим великим містом,', 'що в ньому більше дванадцяти десятисячок люда,', 'які не вміють розрізняти правиці своєї від своєї лівиці,', 'та численна худоба?'],
    'Книга закінчується запитанням Бога. Що ти на нього відповідаєш?'),
];

/** The same verse all day, the next one tomorrow. */
export function todaysDay(date = new Date()) {
  const days = Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86_400_000);
  return DAYS[days % DAYS.length];
}

const gallery = (type: string): LessonBlock => {
  const entry = ENTRIES.find((e) => e.blockType === type)!;
  return { id: `games-${entry.key}`, position: 0, blockType: type, schemaVersion: 1, payload: entry.payload };
};

const pairs = (prompt: string, list: Array<[string, string]>): Draft =>
  ['memory_pairs', { prompt, pairs: list.map(([left, right]) => ({ left, right })) }];

const verse = (reference: string, parts: string[]): Draft =>
  ['verse_builder', { reference, translation: TRANSLATION, parts }];

export const GAMES = [
  {
    key: 'memory',
    title: 'Пари пам’яті',
    about: 'Відкривай картки й шукай, що з чим пов’язане.',
    icon: 'brain',
    blocks: [
      gallery('memory_pairs'),
      ...made('games-memory', [
        pairs('Буря на морі: хто що зробив', [
          ['Господь', 'Кинув сильного вітра на море'],
          ['Йона', 'Зійшов до споду корабля й заснув'],
          ['Керівник корабля', 'Розбудив сонного'],
          ['Моряки', 'Кинули жеребки'],
        ]),
        pairs('Чим Бог діяв у книзі Йони', [
          ['Велика риба', 'Проковтнула пророка'],
          ['Червяк', 'Підточив куща'],
          ['Гарячий вітер', 'Прийшов зі сходу'],
          ['Рициновий кущ', 'Дав тінь'],
        ]),
      ]),
    ],
  },
  {
    key: 'verse',
    title: 'Склади вірш',
    about: 'Збери вірш із частин у правильному порядку.',
    icon: 'book-open',
    blocks: [
      gallery('verse_builder'),
      ...made('games-verse', [
        verse('Йона 1:2', ['Устань, іди до Ніневії,', 'великого міста,', 'і проповідуй проти нього,', 'бо їхнє зло прийшло перед лице Моє.']),
        verse('Йона 3:5', ['І ніневітяни ввірували в Бога,', 'і оголосили піст,', 'і позодягали верети,', 'від найбільшого з них аж до найменшого.']),
      ]),
    ],
  },
  {
    key: 'error',
    title: 'Знайди помилку',
    about: 'У переказі одна неправда. Торкнися її.',
    icon: 'search',
    blocks: [
      gallery('spot_error'),
      ...made('games-error', [
        ['spot_error', {
          prompt: 'У переказі одна помилка. Торкнися її',
          segments: ['Риба проковтнула Йону.', 'Він пробув у ній сім днів та сім ночей.', 'З її утроби Йона молився.', 'Господь звелів рибі, і вона викинула його на суходіл.'],
          wrongIndex: 1,
          correction: 'Йона був у рибі три дні та три ночі.',
          explanation: 'Так сказано в Йони 1:17.',
        }],
        ['spot_error', {
          prompt: 'У переказі одна помилка. Торкнися її',
          segments: ['Ніневітяни ввірували в Бога.', 'Вони оголосили піст.', 'Цар залишився сидіти на своєму троні.', 'Бог побачив їхні вчинки й не вчинив того лиха.'],
          wrongIndex: 2,
          correction: 'Цар устав зо свого трону й сів на попелі.',
          explanation: 'Так сказано в Йони 3:6.',
        }],
      ]),
    ],
  },
] as const;
