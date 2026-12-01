import type { BibleBook, BibleVersion } from '../../shared/types';
import { CANONICAL_BIBLE_BOOKS } from './bibleXmlParser';

/**
 * Canonical 66-book aliases (English, common abbreviations, Philippine languages, Spanish, Indonesian)
 * indexed 0..65 so searching in English or local languages finds the right book in any Bible.
 */
const CANONICAL_ALIASES: string[][] = [
  ['genesis', 'gen', 'ge', 'gn', 'kejadian'],
  ['exodus', 'exod', 'ex', 'exodo', 'keluaran'],
  ['leviticus', 'lev', 'le', 'lv', 'levitico', 'imamat'],
  ['numbers', 'num', 'nu', 'nm', 'bilang', 'numero', 'numeros', 'mga numero', 'bilangan'],
  ['deuteronomy', 'deut', 'dt', 'deuteronomio', 'ulangan'],
  ['joshua', 'josh', 'jos', 'josue', 'yosua'],
  ['judges', 'judg', 'jdg', 'hukom', 'mga hukom', 'jueces', 'hakim hakim', 'ukom'],
  ['ruth', 'ru', 'rut'],
  ['1 samuel', '1sam', '1sa', '1s'],
  ['2 samuel', '2sam', '2sa', '2s'],
  ['1 kings', '1kgs', '1ki', '1k', '1 hari', '1 reyes', '1 raja raja', '1 ar ari'],
  ['2 kings', '2kgs', '2ki', '2k', '2 hari', '2 reyes', '2 raja raja', '2 ar ari'],
  ['1 chronicles', '1chr', '1ch', '1 cronica', '1 cronicas', '1 tawarikh'],
  ['2 chronicles', '2chr', '2ch', '2 cronica', '2 cronicas', '2 tawarikh'],
  ['ezra', 'ezr', 'esdras'],
  ['nehemiah', 'neh', 'ne', 'nehemias'],
  ['esther', 'est', 'ester'],
  ['job', 'jb', 'ayub'],
  ['psalms', 'psalm', 'ps', 'psa', 'awit', 'salmo', 'salmos', 'dalit', 'mazmur'],
  ['proverbs', 'prov', 'pr', 'kawikaan', 'kasebian', 'proverbios', 'panultihon', 'amsal', 'pagsasao'],
  ['ecclesiastes', 'eccl', 'ecc', 'ec', 'mangangaral', 'eclesiastes', 'magwawali', 'pengkhotbah'],
  ['song of solomon', 'song', 'sos', 'canticle', 'awit ng mga awit', 'cantares', 'awit ni salomon', 'kidung agung'],
  ['isaiah', 'isa', 'is', 'isaias', 'yesaya'],
  ['jeremiah', 'jer', 'je', 'jeremias', 'yeremia'],
  ['lamentations', 'lam', 'la', 'panaghoy', 'lamentaciones', 'pagbangotan', 'ratapan'],
  ['ezekiel', 'ezek', 'eze', 'ezk', 'ezequiel', 'yehezkiel'],
  ['daniel', 'dan', 'da', 'dn'],
  ['hosea', 'hos', 'ho', 'oseas'],
  ['joel', 'jl', 'yoel'],
  ['amos', 'am'],
  ['obadiah', 'obad', 'ob', 'abdias', 'obaja'],
  ['jonah', 'jon', 'jnh', 'jonas', 'yunus'],
  ['micah', 'mic', 'mi', 'miqueas', 'mikha'],
  ['nahum', 'nah', 'na'],
  ['habakkuk', 'hab', 'hb', 'habacuc', 'habakuk'],
  ['zephaniah', 'zeph', 'zep', 'sofonia', 'sofonias', 'zefanya'],
  ['haggai', 'hag', 'hg', 'hageo', 'hagai'],
  ['zechariah', 'zech', 'zec', 'zacarias', 'zakharia'],
  ['malachi', 'mal', 'ml', 'malaquias', 'maleakhi'],
  ['matthew', 'matt', 'mt', 'mateo', 'mateu', 'matius'],
  ['mark', 'mk', 'mr', 'marcos', 'markus'],
  ['luke', 'lk', 'lu', 'lucas', 'lukas'],
  ['john', 'jn', 'jhn', 'juan', 'yohanes'],
  ['acts', 'ac', 'gawa', 'ding dapat', 'hechos', 'mga buhat', 'binuhatan', 'aramid', 'kisah para rasul'],
  ['romans', 'rom', 'ro', 'rm', 'roma', 'romanos'],
  ['1 corinthians', '1cor', '1co', '1 corinto', '1 corintios', '1 korintus'],
  ['2 corinthians', '2cor', '2co', '2 corinto', '2 corintios', '2 korintus'],
  ['galatians', 'gal', 'ga', 'galacia', 'galatas', 'galatia'],
  ['ephesians', 'eph', 'efeso', 'efesios', 'efesus'],
  ['philippians', 'phil', 'php', 'filipos', 'filipenses', 'filipi'],
  ['colossians', 'col', 'colosas', 'colosenses', 'kolose'],
  ['1 thessalonians', '1thess', '1th', '1 tesalonica', '1 tesalonicenses', '1 tesalonika'],
  ['2 thessalonians', '2thess', '2th', '2 tesalonica', '2 tesalonicenses', '2 tesalonika'],
  ['1 timothy', '1tim', '1ti', '1 timoteo', '1 timotius'],
  ['2 timothy', '2tim', '2ti', '2 timoteo', '2 timotius'],
  ['titus', 'tit', 'tito'],
  ['philemon', 'phlm', 'phm', 'filemon'],
  ['hebrews', 'heb', 'hebreo', 'hebreos', 'ibrani'],
  ['james', 'jas', 'jm', 'santiago', 'yakobus'],
  ['1 peter', '1pet', '1pe', '1p', '1 pedro', '1 petrus'],
  ['2 peter', '2pet', '2pe', '2p', '2 pedro', '2 petrus'],
  ['1 john', '1jn', '1jhn', '1jo', '1 juan', '1 yohanes'],
  ['2 john', '2jn', '2jhn', '2jo', '2 juan', '2 yohanes'],
  ['3 john', '3jn', '3jhn', '3jo', '3 juan', '3 yohanes'],
  ['jude', 'jud', 'judas', 'yudas'],
  ['revelation', 'rev', 're', 'apocalypse', 'apocalipsis', 'pahayag', 'kapahayagan', 'bugna', 'paltiing', 'wahyu']
];

/**
 * Normalizes a book name or query by folding diacritics, preserving Unicode letters/numbers,
 * and unifying leading Roman numerals and English ordinals (e.g. "II Corinto" -> "2 corinto").
 */
function normalize(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:iii|3rd|third)\s+/, '3 ')
    .replace(/^(?:ii|2nd|second)\s+/, '2 ')
    .replace(/^(?:i|1st|first)\s+/, '1 ');
}

function compact(str: string): string {
  return normalize(str).replace(/\s+/g, '');
}

/**
 * Checks if `needle` is an ordered subsequence of `haystack` (e.g. "jn" in "john").
 */
function subsequenceScore(needle: string, haystack: string): number {
  if (!needle) return 0;
  let nIdx = 0;
  let consecutive = 0;
  let bonus = 0;
  for (let hIdx = 0; hIdx < haystack.length && nIdx < needle.length; hIdx++) {
    if (haystack[hIdx] === needle[nIdx]) {
      consecutive++;
      bonus += consecutive * 2;
      if (hIdx === 0) bonus += 6;
      nIdx++;
    } else {
      consecutive = 0;
    }
  }
  return nIdx === needle.length ? 30 + bonus - (haystack.length - needle.length) * 0.2 : 0;
}

function levenshtein(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 3) return 99;
  const dp = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) dp[i][0] = i;
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[a.length][b.length];
}

function scoreTarget(qNorm: string, qCompact: string, target: string): number {
  const tNorm = normalize(target);
  const tCompact = compact(target);
  if (!tCompact) return 0;

  if (tNorm === qNorm || tCompact === qCompact) return 1000;
  if (tNorm.startsWith(qNorm) || tCompact.startsWith(qCompact)) return 850 - tCompact.length;

  // Word-prefix match (e.g. "cor" matches "1 Corinthians")
  const words = tNorm.split(' ');
  if (words.some((w) => w.startsWith(qNorm))) return 700;

  if (tNorm.includes(qNorm) || tCompact.includes(qCompact)) return 600 - tCompact.indexOf(qCompact) * 2;

  // Subsequence abbreviation match (e.g. "1co", "jn", "gn", "ps", "rev")
  const sub = subsequenceScore(qCompact, tCompact);
  if (sub > 0) return 300 + sub;

  // Typo tolerance via Levenshtein distance
  if (qCompact.length >= 3) {
    const dist = levenshtein(qCompact, tCompact.slice(0, Math.min(tCompact.length, qCompact.length + 2)));
    if (dist <= 2) return 220 - dist * 40;
  }

  return 0;
}

export interface RankedBook {
  book: BibleBook;
  idx: number;
  score: number;
}

const CODE_TO_CANONICAL_IDX = new Map(CANONICAL_BIBLE_BOOKS.map((b, i) => [b.code, i]));

/**
 * Matches a book across Bibles by canonical USFM code first, then englishName, then localized name.
 * Falls back to array index only when both Bibles contain all 66 canonical books.
 */
export function findMatchingBook(
  targetBook: BibleBook | undefined,
  targetBookIdx: number,
  sourceBooksCount: number,
  candidateBooks: BibleBook[]
): BibleBook | undefined {
  if (!targetBook || candidateBooks.length === 0) return undefined;
  if (targetBook.code) {
    const byCode = candidateBooks.find((b) => b.code && b.code === targetBook.code);
    if (byCode) return byCode;
  }
  const targetEng = targetBook.englishName?.toLowerCase();
  if (targetEng) {
    const byEng = candidateBooks.find(
      (b) =>
        (b.englishName && b.englishName.toLowerCase() === targetEng) ||
        b.name.toLowerCase() === targetEng
    );
    if (byEng) return byEng;
  }
  const targetName = targetBook.name.toLowerCase();
  const byName = candidateBooks.find(
    (b) =>
      b.name.toLowerCase() === targetName ||
      (b.englishName && b.englishName.toLowerCase() === targetName)
  );
  if (byName) return byName;
  if (sourceBooksCount === 66 && candidateBooks.length === 66) {
    return candidateBooks[targetBookIdx];
  }
  return undefined;
}

/**
 * Ranks Bible books using prefix, word, abbreviation/subsequence, typo tolerance,
 * all loaded XML Bible translations, and canonical multilingual aliases.
 */
export function smartSearchBooks(
  books: BibleBook[],
  query: string,
  allBibles: BibleVersion[] = []
): RankedBook[] {
  const qNorm = normalize(query);
  const qCompact = compact(query);

  if (!qCompact) {
    return books.map((book, idx) => ({ book, idx, score: 1 }));
  }

  const ranked: RankedBook[] = [];
  const hasCanonical66 = books.length === 66;

  books.forEach((book, idx) => {
    let best = scoreTarget(qNorm, qCompact, book.name);

    if (book.englishName) {
      const engScore = scoreTarget(qNorm, qCompact, book.englishName);
      if (engScore > best) {
        best = engScore - 1;
      }
    }
    if (book.code) {
      const codeScore = scoreTarget(qNorm, qCompact, book.code);
      if (codeScore > best) {
        best = codeScore - 3;
      }
    }

    // Also match against the corresponding book name in every loaded XML Bible
    for (const otherBible of allBibles) {
      const otherBook = findMatchingBook(book, idx, books.length, otherBible.books);
      if (otherBook) {
        const otherScore = scoreTarget(qNorm, qCompact, otherBook.name);
        if (otherScore > best) {
          best = otherScore - 2; // Slight tie-breaker preference for primary Bible name
        }
      }
    }

    const canonicalIdx =
      book.code && CODE_TO_CANONICAL_IDX.has(book.code)
        ? CODE_TO_CANONICAL_IDX.get(book.code)!
        : hasCanonical66
          ? idx
          : -1;
    if (canonicalIdx >= 0 && CANONICAL_ALIASES[canonicalIdx]) {
      for (const alias of CANONICAL_ALIASES[canonicalIdx]) {
        const aliasScore = scoreTarget(qNorm, qCompact, alias);
        if (aliasScore > best) {
          best = aliasScore - 5; // Slightly prefer direct book-name match on ties
        }
      }
    }

    if (best > 0) {
      ranked.push({ book, idx, score: best });
    }
  });

  ranked.sort((a, b) => b.score - a.score || a.idx - b.idx);
  return ranked;
}
