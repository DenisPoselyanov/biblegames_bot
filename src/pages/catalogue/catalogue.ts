/**
 * Data half of the component catalogue: one entry per sample block of the
 * component gallery, plus the «Мій урок» selection kept on this device.
 */
import gallery from '../../../data/lessons/components-gallery.json';
import type { LessonDetail, LessonSessionView } from '../../../contracts/api/learning';

export type CategoryKey = 'content' | 'exercise' | 'interaction' | 'reflection';

export const CATEGORIES: Array<{ key: CategoryKey; label: string }> = [
  { key: 'content', label: 'Зміст' },
  { key: 'exercise', label: 'Вправи' },
  { key: 'interaction', label: 'Взаємодія' },
  { key: 'reflection', label: 'Роздуми' },
];

const META: Record<string, [name: string, about: string, category: CategoryKey]> = {
  heading: ['Заголовок', 'Відкриває нову частину уроку', 'content'],
  text: ['Оповідь', 'Звичайний абзац історії', 'content'],
  image: ['Ілюстрація', 'Картинка з описом, може рухатися', 'content'],
  glossary: ['Словник', 'Пояснення одного слова', 'content'],
  character_card: ['Портрет героя', 'Хто це і що про нього відомо', 'content'],
  scripture: ['Уривок Писання', 'Вірш із посиланням і перекладом', 'content'],
  'scripture-2': ['Читання з питанням', 'Переказ і запрошення прочитати уривок', 'content'],
  explanation: ['Інсайт', 'Коротка думка після уривка', 'content'],
  question: ['Вибір відповіді', 'Запитання з однією правильною відповіддю', 'exercise'],
  'question-2': ['Запитання без оцінки', 'Обери те, що відгукнулося', 'reflection'],
  true_false: ['Правда чи міф', 'Кілька тверджень поспіль', 'exercise'],
  order_events: ['Хронологія', 'Розставити події по порядку', 'exercise'],
  fill_blank: ['Пропущене слово', 'Дописати вірш', 'exercise'],
  match_pairs: ['Відповідності', 'Зіставити пари', 'exercise'],
  reveal: ['Картка з відкриттям', 'Спершу здогадка, потім відповідь', 'interaction'],
  scenario: ['Життєва ситуація', 'Вибір без правильної відповіді', 'interaction'],
  memory_verse: ['Вірш напам’ять', 'Слова поступово ховаються', 'interaction'],
  memory_pairs: ['Гра пам’яті', 'Знайти пари серед закритих карток', 'interaction'],
  verse_builder: ['Складання вірша', 'Зібрати вірш із частин', 'exercise'],
  spot_error: ['Пошук помилки', 'Де переказ розходиться з Біблією', 'exercise'],
  dialogue: ['Голоси', 'Пряма мова з Писання, як у чаті', 'content'],
  map: ['Біблійна карта', 'Справжня географія, шляхи крок за кроком', 'content'],
  'map-2': ['Ассирія: вигнання', 'Кого куди переселили', 'content'],
  'map-3': ['Ассирія: похід на Юду', 'Лахіш і Єрусалим', 'content'],
  'map-4': ['Ісус у Галілеї', 'Назарет, Наїн і північ', 'content'],
  'map-5': ['Навколо озера', 'Міста на Галілейському морі', 'content'],
  'map-6': ['Від Віфлеєма до Єрусалима', 'Народження, хрещення, остання дорога', 'content'],
  'map-7': ['Початки: Буття 1–11', 'Річки, Арарат і перші міста', 'content'],
  'map-8': ['Патріархи: Аврам', 'Від Ура до Єгипту', 'content'],
  'map-9': ['Патріархи: Яків', 'Утеча й повернення', 'content'],
  'map-10': ['Патріархи: Йосип', 'Брати й караван', 'content'],
  'map-11': ['Вихід: Єгипет і Мадіям', 'Рабство й утеча Мойсея', 'content'],
  'map-12': ['Вихід: через море', 'Вихід із міста й перехід', 'content'],
  'map-13': ['Вихід: до гори Синай', 'Вода, манна, гора', 'content'],
  'map-14': ['Вихід: до Моаву', 'Сорок років і гора Нево', 'content'],
  'map-15': ['Ханаан: через Йордан', 'Єрихон і перші міста', 'content'],
  'map-16': ['Ханаан: південний похід', 'П\'ять царів', 'content'],
  'map-17': ['Ханаан: битва на півночі', 'Води Мерому', 'content'],
  'map-18': ['Землі колін', 'Хто де отримав наділ', 'content'],
  'map-19': ['Міста-сховища', 'Шість міст по обидва боки Йордану', 'content'],
  'map-20': ['Судді: Девора й Барак', 'Гора, потік і колісниці', 'content'],
  'map-21': ['Судді: Гедеон', 'Триста воїнів і погоня', 'content'],
  'map-22': ['Судді: Їфтах', 'Вигнанець стає вождем', 'content'],
  'map-23': ['Судді: Самсон', 'Міста філістимлян', 'content'],
  'map-24': ['Рут: дорога додому', 'Моав і повернення', 'content'],
  'map-25': ['Царство: Саул', 'Перший цар', 'content'],
  'map-26': ['Царство: Давид і Голіаф', 'Двобій у долині', 'content'],
  'map-27': ['Царство: Давид у втечі', 'Печери й пустеля', 'content'],
  'map-28': ['Царство: Давид-цар', 'Столиця й ковчег', 'content'],
  'map-29': ['Царство: Соломон', 'Мудрість, кедри, храм', 'content'],
  'map-30': ['Царство: далекі гості', 'Цариця й кораблі по золото', 'content'],
  'map-31': ['Два царства: поділ', 'Ізраїль і Юда', 'content'],
  'map-32': ['Два царства: Ілля', 'Потік, вдова й вогонь', 'content'],
  'map-33': ['Два царства: тихий голос', 'Ілля йде до Божої гори', 'content'],
  'map-34': ['Два царства: колісниця', 'Плащ переходить до Єлисея', 'content'],
  'map-35': ['Два царства: Єлисей', 'Нааман і чуже військо', 'content'],
  'map-36': ['Два царства: Амос', 'Пастух іде на північ', 'content'],
  'map-37': ['Вавилон: нова сила', 'Йосія, фараон і Навуходоносор', 'content'],
  'map-38': ['Вавилон: у полон', 'Даниїл, Єзекіїль і лист', 'content'],
  'map-39': ['Вавилон: падіння Єрусалима', 'Облога, втеча, вогонь', 'content'],
  'map-40': ['Вавилон: хто лишився', 'Утеча в Єгипет', 'content'],
  'map-41': ['Персія: дорога додому', 'Повернення з Вавилону', 'content'],
  'map-42': ['Персія: другий храм', 'Кедри, перешкоди, пророки', 'content'],
  'map-43': ['Персія: загублений указ', 'Хто дозволив будувати', 'content'],
  'map-44': ['Персія: Естер', 'Цариця в Сузах', 'content'],
  'map-45': ['Персія: Ездра', 'Піст біля річки', 'content'],
  'map-46': ['Персія: Неемія', 'Від царя до зруйнованих мурів', 'content'],
  'map-47': ['Персія: мури Єрусалима', 'П’ятдесят два дні', 'content'],
  'map-48': ['Греки: Александр', 'Видіння Даниїла й великий похід', 'content'],
  'map-49': ['Греки: північ і південь', 'Юдея між двома царями', 'content'],
  'map-50': ['Рим: одна імперія', 'Світ, у який прийшов Ісус', 'content'],
  'map-51': ['Рим: край Ірода', 'Хто чим правив', 'content'],
  'map-52': ['Павло: дорога в Дамаск', 'Як Савл став свідком Ісуса', 'content'],
  'map-53': ['Павло: перша подорож', 'Кіпр і міста за горами', 'content'],
  'map-54': ['Павло: друга подорож', 'Через море до нових міст', 'content'],
  'map-55': ['Павло: третя подорож', 'Ефес і прощання в Мілеті', 'content'],
  'map-56': ['Павло: дорога до Рима', 'Буря, острів і столиця', 'content'],
  'map-57': ['Церква: день П’ятдесятниці', 'Звідки були ті, хто слухав', 'content'],
  'map-58': ['Церква: Пилип', 'Самарія й безлюдна дорога', 'content'],
  'map-59': ['Церква: Петро й Корнилій', 'Добра Новина для всіх народів', 'content'],
  'map-60': ['Сім церков: перші листи', 'Від Патмосу на північ', 'content'],
  'map-61': ['Сім церков: останні листи', 'Повне коло міст', 'content'],
  map_task: ['Знайди на карті', 'Торкнутися потрібного міста', 'exercise'],
  'map_task-2': ['Проклади шлях', 'Міста по порядку подорожі', 'exercise'],
  'map_task-3': ['Що тут сталося', 'Позначене місце й запитання', 'exercise'],
  timeline: ['Стрічка подій', 'Події по порядку, деталі за дотиком', 'interaction'],
  comparison: ['Два уривки', 'Порівняти й побачити спільне', 'content'],
  branch: ['Вибір із наслідками', 'Один вибір веде до наступного', 'interaction'],
  summary: ['Підсумок', 'Головна думка уроку', 'reflection'],
  reflection: ['Роздум', 'Запитання до себе', 'reflection'],
  next_step: ['Наступний крок', 'Що читати далі', 'reflection'],
};

export interface CatalogueEntry {
  key: string;
  blockType: string;
  payload: Record<string, unknown>;
  name: string;
  about: string;
  category: CategoryKey;
}

const seen = new Map<string, number>();

export const ENTRIES: CatalogueEntry[] = gallery.lessons[0].blocks.map((block) => {
  const count = (seen.get(block.blockType) ?? 0) + 1;
  seen.set(block.blockType, count);
  const key = count === 1 ? block.blockType : `${block.blockType}-${count}`;
  const [name, about, category] = META[key] ?? [key, '', 'content'];
  return { key, blockType: block.blockType, payload: block.payload as Record<string, unknown>, name, about, category };
});

export function filterEntries(query: string, category: CategoryKey | 'all'): CatalogueEntry[] {
  const needle = query.trim().toLocaleLowerCase('uk');
  return ENTRIES.filter(
    (entry) =>
      (category === 'all' || entry.category === category) &&
      (!needle || `${entry.name} ${entry.about}`.toLocaleLowerCase('uk').includes(needle)),
  );
}

const STORAGE_KEY = 'bg.lessonCatalogue.myLesson';

export function loadSelection(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return [...new Set(saved)].filter((key): key is string => ENTRIES.some((e) => e.key === key));
  } catch {
    return [];
  }
}

export function saveSelection(keys: string[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
  } catch {
    // Private mode or a full store: the selection lasts until the page closes.
  }
}

export function moveKey(keys: string[], key: string, by: -1 | 1): string[] {
  const from = keys.indexOf(key);
  const to = from + by;
  if (from < 0 || to < 0 || to >= keys.length) return keys;
  const next = [...keys];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}

/** A lesson the player can walk locally: the chosen blocks in the chosen order. */
export function previewLesson(title: string, keys: string[]): { lesson: LessonDetail; session: LessonSessionView } {
  const at = new Date(0).toISOString();
  const blocks = keys.flatMap((key) => ENTRIES.filter((e) => e.key === key));
  return {
    lesson: {
      id: 'catalogue-preview',
      planId: 'catalogue-preview',
      moduleId: 'catalogue-preview',
      objectiveId: 'catalogue-preview',
      title,
      description: null,
      status: 'draft',
      position: 0,
      blocks: blocks.map((e, position) => ({
        id: `catalogue-${e.key}`,
        position,
        blockType: e.blockType,
        schemaVersion: 1,
        payload: e.payload,
      })),
    },
    session: {
      id: 'catalogue-preview',
      lessonId: 'catalogue-preview',
      status: 'in_progress',
      contentRevision: 'preview',
      checkpointBlockId: null,
      startedAt: at,
      lastActivityAt: at,
      completedAt: null,
    },
  };
}
