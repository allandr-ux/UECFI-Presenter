import type { BibleBook, BibleChapter, BibleVerse, BibleVersion } from '../../shared/types';

export const CANONICAL_BIBLE_BOOKS: ReadonlyArray<{ code: string; englishName: string }> = [
  { code: 'GEN', englishName: 'Genesis' },
  { code: 'EXO', englishName: 'Exodus' },
  { code: 'LEV', englishName: 'Leviticus' },
  { code: 'NUM', englishName: 'Numbers' },
  { code: 'DEU', englishName: 'Deuteronomy' },
  { code: 'JOS', englishName: 'Joshua' },
  { code: 'JDG', englishName: 'Judges' },
  { code: 'RUT', englishName: 'Ruth' },
  { code: '1SA', englishName: '1 Samuel' },
  { code: '2SA', englishName: '2 Samuel' },
  { code: '1KI', englishName: '1 Kings' },
  { code: '2KI', englishName: '2 Kings' },
  { code: '1CH', englishName: '1 Chronicles' },
  { code: '2CH', englishName: '2 Chronicles' },
  { code: 'EZR', englishName: 'Ezra' },
  { code: 'NEH', englishName: 'Nehemiah' },
  { code: 'EST', englishName: 'Esther' },
  { code: 'JOB', englishName: 'Job' },
  { code: 'PSA', englishName: 'Psalms' },
  { code: 'PRO', englishName: 'Proverbs' },
  { code: 'ECC', englishName: 'Ecclesiastes' },
  { code: 'SNG', englishName: 'Song of Solomon' },
  { code: 'ISA', englishName: 'Isaiah' },
  { code: 'JER', englishName: 'Jeremiah' },
  { code: 'LAM', englishName: 'Lamentations' },
  { code: 'EZK', englishName: 'Ezekiel' },
  { code: 'DAN', englishName: 'Daniel' },
  { code: 'HOS', englishName: 'Hosea' },
  { code: 'JOL', englishName: 'Joel' },
  { code: 'AMO', englishName: 'Amos' },
  { code: 'OBA', englishName: 'Obadiah' },
  { code: 'JON', englishName: 'Jonah' },
  { code: 'MIC', englishName: 'Micah' },
  { code: 'NAM', englishName: 'Nahum' },
  { code: 'HAB', englishName: 'Habakkuk' },
  { code: 'ZEP', englishName: 'Zephaniah' },
  { code: 'HAG', englishName: 'Haggai' },
  { code: 'ZEC', englishName: 'Zechariah' },
  { code: 'MAL', englishName: 'Malachi' },
  { code: 'MAT', englishName: 'Matthew' },
  { code: 'MRK', englishName: 'Mark' },
  { code: 'LUK', englishName: 'Luke' },
  { code: 'JHN', englishName: 'John' },
  { code: 'ACT', englishName: 'Acts' },
  { code: 'ROM', englishName: 'Romans' },
  { code: '1CO', englishName: '1 Corinthians' },
  { code: '2CO', englishName: '2 Corinthians' },
  { code: 'GAL', englishName: 'Galatians' },
  { code: 'EPH', englishName: 'Ephesians' },
  { code: 'PHP', englishName: 'Philippians' },
  { code: 'COL', englishName: 'Colossians' },
  { code: '1TH', englishName: '1 Thessalonians' },
  { code: '2TH', englishName: '2 Thessalonians' },
  { code: '1TI', englishName: '1 Timothy' },
  { code: '2TI', englishName: '2 Timothy' },
  { code: 'TIT', englishName: 'Titus' },
  { code: 'PHM', englishName: 'Philemon' },
  { code: 'HEB', englishName: 'Hebrews' },
  { code: 'JAS', englishName: 'James' },
  { code: '1PE', englishName: '1 Peter' },
  { code: '2PE', englishName: '2 Peter' },
  { code: '1JN', englishName: '1 John' },
  { code: '2JN', englishName: '2 John' },
  { code: '3JN', englishName: '3 John' },
  { code: 'JUD', englishName: 'Jude' },
  { code: 'REV', englishName: 'Revelation' }
];

const BY_CODE = new Map(CANONICAL_BIBLE_BOOKS.map((b, idx) => [b.code, { ...b, index: idx }]));
const BY_ENGLISH = new Map(
  CANONICAL_BIBLE_BOOKS.map((b, idx) => [b.englishName.toLowerCase(), { ...b, index: idx }])
);

function resolveCanonicalByNameOrIndex(name: string, fallbackIdx?: number): { code?: string; englishName?: string } {
  const norm = name.trim().toLowerCase().replace(/^psalm$/, 'psalms').replace(/^song of songs$/, 'song of solomon');
  const byEng = BY_ENGLISH.get(norm);
  if (byEng) return { code: byEng.code, englishName: byEng.englishName };
  if (typeof fallbackIdx === 'number' && CANONICAL_BIBLE_BOOKS[fallbackIdx]) {
    return CANONICAL_BIBLE_BOOKS[fallbackIdx];
  }
  return {};
}

const USFX_SKIP_TAGS = new Set(['id', 'ide', 'rem', 'h', 'toc', 's', 'ms', 'mr', 'sr', 'r', 'd', 'f', 'fe', 'x', 'fig']);

function parseUsfxBook(bookEl: Element): BibleBook | null {
  const code = (bookEl.getAttribute('id') || '').trim().toUpperCase();
  const canonical = BY_CODE.get(code);
  const localizedName =
    bookEl.querySelector(':scope > h')?.textContent?.trim() ||
    bookEl.querySelector(':scope > toc[level="2"]')?.textContent?.trim() ||
    canonical?.englishName ||
    code;
  if (!localizedName) return null;

  const chapters: BibleChapter[] = [];
  let currentChapter: BibleChapter | null = null;
  let currentVerseNum: number | null = null;
  let verseChunks: string[] = [];

  const flushVerse = () => {
    if (currentChapter && currentVerseNum !== null) {
      const text = verseChunks.join('').replace(/\s+/g, ' ').trim();
      if (text) {
        currentChapter.verses.push({ number: currentVerseNum, text });
      }
    }
    currentVerseNum = null;
    verseChunks = [];
  };

  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      if (currentVerseNum !== null) {
        verseChunks.push(node.textContent || '');
      }
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();

    if (tag === 'c') {
      flushVerse();
      const chNum = Number.parseInt(el.getAttribute('id') || '1', 10);
      if (Number.isFinite(chNum) && chNum > 0) {
        currentChapter = { number: chNum, verses: [] };
        chapters.push(currentChapter);
      }
      return;
    }
    if (tag === 'v') {
      flushVerse();
      const vNum = Number.parseInt(el.getAttribute('id') || '1', 10);
      if (Number.isFinite(vNum) && vNum > 0) {
        currentVerseNum = vNum;
        verseChunks = [];
      }
      return;
    }
    if (tag === 've') {
      flushVerse();
      return;
    }
    if (USFX_SKIP_TAGS.has(tag)) return;

    for (let i = 0; i < el.childNodes.length; i += 1) {
      walk(el.childNodes[i]);
    }
    if ((tag === 'p' || tag === 'q' || tag === 'li') && currentVerseNum !== null) {
      verseChunks.push(' ');
    }
  };

  for (let i = 0; i < bookEl.childNodes.length; i += 1) {
    walk(bookEl.childNodes[i]);
  }
  flushVerse();

  const nonEmptyChapters = chapters.filter((c) => c.verses.length > 0);
  if (nonEmptyChapters.length === 0) return null;

  return {
    name: localizedName,
    ...(canonical ? { englishName: canonical.englishName, code: canonical.code } : code ? { code } : {}),
    chapters: nonEmptyChapters
  };
}

/**
 * Parses an XML Bible string (supports EasySlides <bible>, Zefania <XMLBIBLE>, and eBible.org USFX <usfx>).
 */
export function parseBibleXml(xmlText: string, fallbackName = 'Imported Bible'): BibleVersion {
  const parser = new DOMParser();
  const doc = parser.parseFromString(xmlText, 'text/xml');

  const parseError = doc.querySelector('parsererror');
  if (parseError) {
    throw new Error('Invalid XML file. Please select a valid Bible XML file.');
  }

  const root = doc.documentElement;
  const rootTag = root.tagName.toLowerCase();

  // Format 3: USFX (<usfx><book id="MAT"><c id="1" /><v id="1" />...<ve /></book></usfx>)
  if (rootTag === 'usfx') {
    const books: BibleBook[] = [];
    root.querySelectorAll(':scope > book').forEach((bNode) => {
      const parsed = parseUsfxBook(bNode);
      if (parsed) books.push(parsed);
    });
    if (books.length === 0) {
      throw new Error('No Bible books found in USFX XML file.');
    }
    const injectedTitle = root.querySelector(':scope > title')?.textContent?.trim();
    const langName = root.querySelector(':scope > language')?.textContent?.trim();
    const langCode = root.querySelector(':scope > languageCode')?.textContent?.trim();
    const copyright = root.querySelector(':scope > copyright')?.textContent?.trim();
    const cleanFallback = fallbackName.replace(/\.xml$/i, '');
    return {
      id: `bible-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      title: injectedTitle || (langName || langCode ? `${cleanFallback} (${langName || langCode})` : cleanFallback),
      ...(copyright ? { copyright } : {}),
      books
    };
  }

  const infoTitle = root.querySelector('INFORMATION > title')?.textContent?.trim();
  const infoRights = root.querySelector('INFORMATION > rights')?.textContent?.trim();
  const titleEl = root.querySelector(':scope > title') || root.querySelector(':scope > fname');
  const copyrightEl = root.querySelector(':scope > copyright');
  const title =
    infoTitle ||
    titleEl?.textContent?.trim() ||
    root.getAttribute('biblename')?.trim() ||
    fallbackName.replace(/\.xml$/i, '');

  const books: BibleBook[] = [];

  // Format 1: EasySlides / UECFI XML (<b n="Genesis"><c n="1"><v n="1">...</v></c></b>)
  const bNodes = root.querySelectorAll(':scope > b');
  if (bNodes.length > 0) {
    bNodes.forEach((bNode, idx) => {
      const bookName = bNode.getAttribute('n')?.trim() || 'Unknown Book';
      const chapters: BibleChapter[] = [];

      bNode.querySelectorAll(':scope > c').forEach((cNode) => {
        const chapterNum = Number.parseInt(cNode.getAttribute('n') || '1', 10);
        const verses: BibleVerse[] = [];

        cNode.querySelectorAll(':scope > v').forEach((vNode) => {
          const verseNum = Number.parseInt(vNode.getAttribute('n') || '1', 10);
          const text = (vNode.textContent || '').replace(/\s+/g, ' ').trim();
          if (text) {
            verses.push({ number: verseNum, text });
          }
        });

        if (verses.length > 0) {
          chapters.push({ number: chapterNum, verses });
        }
      });

      if (chapters.length > 0) {
        const canonical = resolveCanonicalByNameOrIndex(bookName, bNodes.length === 66 ? idx : undefined);
        books.push({
          name: bookName,
          ...(canonical.englishName ? { englishName: canonical.englishName } : {}),
          ...(canonical.code ? { code: canonical.code } : {}),
          chapters
        });
      }
    });
  } else {
    // Format 2: Zefania XML (<XMLBIBLE>/<BIBLEBOOK bnumber="1" bname="Genesis"><CHAPTER cnumber="1"><VERS vnumber="1">...</VERS></CHAPTER></BIBLEBOOK>)
    const zBooks = root.querySelectorAll('BIBLEBOOK');
    zBooks.forEach((bNode) => {
      const bNumber = Number.parseInt(bNode.getAttribute('bnumber') || '', 10);
      const canonical =
        Number.isFinite(bNumber) && bNumber >= 1 && bNumber <= 66
          ? CANONICAL_BIBLE_BOOKS[bNumber - 1]
          : undefined;
      const bookName =
        bNode.getAttribute('bname')?.trim() ||
        bNode.getAttribute('bsname')?.trim() ||
        canonical?.englishName ||
        `Book ${bNode.getAttribute('bnumber') || ''}`;
      const chapters: BibleChapter[] = [];

      bNode.querySelectorAll('CHAPTER').forEach((cNode) => {
        const chapterNum = Number.parseInt(cNode.getAttribute('cnumber') || '1', 10);
        const verses: BibleVerse[] = [];

        cNode.querySelectorAll('VERS').forEach((vNode) => {
          const verseNum = Number.parseInt(vNode.getAttribute('vnumber') || '1', 10);
          const text = (vNode.textContent || '').replace(/\s+/g, ' ').trim();
          if (text) {
            verses.push({ number: verseNum, text });
          }
        });

        if (verses.length > 0) {
          chapters.push({ number: chapterNum, verses });
        }
      });

      if (chapters.length > 0) {
        books.push({
          name: bookName,
          ...(canonical ? { englishName: canonical.englishName, code: canonical.code } : {}),
          chapters
        });
      }
    });
  }

  if (books.length === 0) {
    throw new Error('No Bible books found in XML file.');
  }

  const copyright = infoRights || copyrightEl?.textContent?.trim();
  return {
    id: `bible-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    copyright: copyright || undefined,
    books
  };
}
