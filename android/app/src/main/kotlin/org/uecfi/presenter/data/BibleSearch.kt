package org.uecfi.presenter.data

import java.text.Normalizer
import kotlin.math.abs
import kotlin.math.min
import org.uecfi.presenter.model.BibleBookModel
import org.uecfi.presenter.model.BibleVersionModel

enum class BibleTestament {
  OLD,
  NEW,
}

data class RankedBibleBook(
  val book: BibleBookModel,
  val idx: Int,
  val score: Double,
)

/**
 * Port of Desktop `src/utils/bookSearch.ts` so book-name filtering on Android matches
 * the Desktop Bible tab (English names, abbreviations, multilingual aliases,
 * Unicode/accent folding, Roman numerals, subsequence matching, and typo tolerance).
 */
object BibleBookSearch {
  // Indices 0..38 are Old Testament (GEN..MAL); 39..65 are New Testament (MAT..REV).
  private val CANONICAL_CODES: List<String> = listOf(
    "GEN", "EXO", "LEV", "NUM", "DEU", "JOS", "JDG", "RUT", "1SA", "2SA",
    "1KI", "2KI", "1CH", "2CH", "EZR", "NEH", "EST", "JOB", "PSA", "PRO",
    "ECC", "SNG", "ISA", "JER", "LAM", "EZK", "DAN", "HOS", "JOL", "AMO",
    "OBA", "JON", "MIC", "NAM", "HAB", "ZEP", "HAG", "ZEC", "MAL",
    "MAT", "MRK", "LUK", "JHN", "ACT", "ROM", "1CO", "2CO", "GAL", "EPH",
    "PHP", "COL", "1TH", "2TH", "1TI", "2TI", "TIT", "PHM", "HEB", "JAS",
    "1PE", "2PE", "1JN", "2JN", "3JN", "JUD", "REV",
  )
  private val CODE_TO_INDEX: Map<String, Int> =
    CANONICAL_CODES.withIndex().associate { (idx, code) -> code to idx }

  private val CANONICAL_ALIASES: List<List<String>> = listOf(
    listOf("genesis", "gen", "ge", "gn", "kejadian"),
    listOf("exodus", "exod", "ex", "exodo", "keluaran"),
    listOf("leviticus", "lev", "le", "lv", "levitico", "imamat"),
    listOf("numbers", "num", "nu", "nm", "bilang", "numero", "numeros", "mga numero", "bilangan"),
    listOf("deuteronomy", "deut", "dt", "deuteronomio", "ulangan"),
    listOf("joshua", "josh", "jos", "josue", "yosua"),
    listOf("judges", "judg", "jdg", "hukom", "mga hukom", "jueces", "hakim hakim", "ukom"),
    listOf("ruth", "ru", "rut"),
    listOf("1 samuel", "1sam", "1sa", "1s"),
    listOf("2 samuel", "2sam", "2sa", "2s"),
    listOf("1 kings", "1kgs", "1ki", "1k", "1 hari", "1 reyes", "1 raja raja", "1 ar ari"),
    listOf("2 kings", "2kgs", "2ki", "2k", "2 hari", "2 reyes", "2 raja raja", "2 ar ari"),
    listOf("1 chronicles", "1chr", "1ch", "1 cronica", "1 cronicas", "1 tawarikh"),
    listOf("2 chronicles", "2chr", "2ch", "2 cronica", "2 cronicas", "2 tawarikh"),
    listOf("ezra", "ezr", "esdras"),
    listOf("nehemiah", "neh", "ne", "nehemias"),
    listOf("esther", "est", "ester"),
    listOf("job", "jb", "ayub"),
    listOf("psalms", "psalm", "ps", "psa", "awit", "salmo", "salmos", "dalit", "mazmur"),
    listOf("proverbs", "prov", "pr", "kawikaan", "kasebian", "proverbios", "panultihon", "amsal", "pagsasao"),
    listOf("ecclesiastes", "eccl", "ecc", "ec", "mangangaral", "eclesiastes", "magwawali", "pengkhotbah"),
    listOf("song of solomon", "song", "sos", "canticle", "awit ng mga awit", "cantares", "awit ni salomon", "kidung agung"),
    listOf("isaiah", "isa", "is", "isaias", "yesaya"),
    listOf("jeremiah", "jer", "je", "jeremias", "yeremia"),
    listOf("lamentations", "lam", "la", "panaghoy", "lamentaciones", "pagbangotan", "ratapan"),
    listOf("ezekiel", "ezek", "eze", "ezk", "ezequiel", "yehezkiel"),
    listOf("daniel", "dan", "da", "dn"),
    listOf("hosea", "hos", "ho", "oseas"),
    listOf("joel", "jl", "yoel"),
    listOf("amos", "am"),
    listOf("obadiah", "obad", "ob", "abdias", "obaja"),
    listOf("jonah", "jon", "jnh", "jonas", "yunus"),
    listOf("micah", "mic", "mi", "miqueas", "mikha"),
    listOf("nahum", "nah", "na"),
    listOf("habakkuk", "hab", "hb", "habacuc", "habakuk"),
    listOf("zephaniah", "zeph", "zep", "sofonia", "sofonias", "zefanya"),
    listOf("haggai", "hag", "hg", "hageo", "hagai"),
    listOf("zechariah", "zech", "zec", "zacarias", "zakharia"),
    listOf("malachi", "mal", "ml", "malaquias", "maleakhi"),
    listOf("matthew", "matt", "mt", "mateo", "mateu", "matius"),
    listOf("mark", "mk", "mr", "marcos", "markus"),
    listOf("luke", "lk", "lu", "lucas", "lukas"),
    listOf("john", "jn", "jhn", "juan", "yohanes"),
    listOf("acts", "ac", "gawa", "ding dapat", "hechos", "mga buhat", "binuhatan", "aramid", "kisah para rasul"),
    listOf("romans", "rom", "ro", "rm", "roma", "romanos"),
    listOf("1 corinthians", "1cor", "1co", "1 corinto", "1 corintios", "1 korintus"),
    listOf("2 corinthians", "2cor", "2co", "2 corinto", "2 corintios", "2 korintus"),
    listOf("galatians", "gal", "ga", "galacia", "galatas", "galatia"),
    listOf("ephesians", "eph", "efeso", "efesios", "efesus"),
    listOf("philippians", "phil", "php", "filipos", "filipenses", "filipi"),
    listOf("colossians", "col", "colosas", "colosenses", "kolose"),
    listOf("1 thessalonians", "1thess", "1th", "1 tesalonica", "1 tesalonicenses", "1 tesalonika"),
    listOf("2 thessalonians", "2thess", "2th", "2 tesalonica", "2 tesalonicenses", "2 tesalonika"),
    listOf("1 timothy", "1tim", "1ti", "1 timoteo", "1 timotius"),
    listOf("2 timothy", "2tim", "2ti", "2 timoteo", "2 timotius"),
    listOf("titus", "tit", "tito"),
    listOf("philemon", "phlm", "phm", "filemon"),
    listOf("hebrews", "heb", "hebreo", "hebreos", "ibrani"),
    listOf("james", "jas", "jm", "santiago", "yakobus"),
    listOf("1 peter", "1pet", "1pe", "1p", "1 pedro", "1 petrus"),
    listOf("2 peter", "2pet", "2pe", "2p", "2 pedro", "2 petrus"),
    listOf("1 john", "1jn", "1jhn", "1jo", "1 juan", "1 yohanes"),
    listOf("2 john", "2jn", "2jhn", "2jo", "2 juan", "2 yohanes"),
    listOf("3 john", "3jn", "3jhn", "3jo", "3 juan", "3 yohanes"),
    listOf("jude", "jud", "judas", "yudas"),
    listOf("revelation", "rev", "re", "apocalypse", "apocalipsis", "pahayag", "kapahayagan", "bugna", "paltiing", "wahyu"),
  )

  private val COMBINING_MARKS = Regex("\\p{Mn}+")
  private val NON_ALNUM_SPACE = Regex("[^\\p{L}\\p{N}\\s]")
  private val MULTI_SPACE = Regex("\\s+")
  private val LEADING_THREE = Regex("^(?:iii|3rd|third)\\s+")
  private val LEADING_TWO = Regex("^(?:ii|2nd|second)\\s+")
  private val LEADING_ONE = Regex("^(?:i|1st|first)\\s+")

  private val ALIAS_TO_INDEX: Map<String, Int> by lazy {
    buildMap {
      CANONICAL_ALIASES.forEachIndexed { idx, aliases ->
        aliases.forEach { alias ->
          putIfAbsent(normalize(alias), idx)
        }
      }
    }
  }

  private fun normalize(str: String): String {
    val folded = Normalizer.normalize(str, Normalizer.Form.NFD)
      .replace(COMBINING_MARKS, "")
      .lowercase()
      .replace(NON_ALNUM_SPACE, " ")
      .replace(MULTI_SPACE, " ")
      .trim()
    return folded
      .replace(LEADING_THREE, "3 ")
      .replace(LEADING_TWO, "2 ")
      .replace(LEADING_ONE, "1 ")
  }

  private fun compact(str: String): String =
    normalize(str).replace(" ", "")

  /**
   * Resolves whether a book belongs to the Old Testament (indices 0..38) or New Testament (39..65),
   * using canonical USFM code first, then English/localized alias lookup, then 66-book position.
   */
  fun resolveTestament(book: BibleBookModel, idx: Int, totalBooks: Int): BibleTestament? {
    val codeIdx = book.code?.trim()?.uppercase()?.let { CODE_TO_INDEX[it] }
    val canonicalIdx = codeIdx
      ?: book.englishName?.let { ALIAS_TO_INDEX[normalize(it)] }
      ?: ALIAS_TO_INDEX[normalize(book.name)]
      ?: if (totalBooks == 66 && idx in 0..65) idx else null
    return when {
      canonicalIdx == null -> null
      canonicalIdx < 39 -> BibleTestament.OLD
      else -> BibleTestament.NEW
    }
  }

  private fun subsequenceScore(needle: String, haystack: String): Double {
    if (needle.isEmpty()) return 0.0
    var nIdx = 0
    var consecutive = 0
    var bonus = 0.0
    for (hIdx in haystack.indices) {
      if (nIdx >= needle.length) break
      if (haystack[hIdx] == needle[nIdx]) {
        consecutive++
        bonus += consecutive * 2
        if (hIdx == 0) bonus += 6
        nIdx++
      } else {
        consecutive = 0
      }
    }
    return if (nIdx == needle.length) {
      30.0 + bonus - (haystack.length - needle.length) * 0.2
    } else {
      0.0
    }
  }

  private fun levenshtein(a: String, b: String): Int {
    if (abs(a.length - b.length) > 3) return 99
    val dp = Array(a.length + 1) { IntArray(b.length + 1) }
    for (i in 0..a.length) dp[i][0] = i
    for (j in 0..b.length) dp[0][j] = j
    for (i in 1..a.length) {
      for (j in 1..b.length) {
        val cost = if (a[i - 1] == b[j - 1]) 0 else 1
        dp[i][j] = min(min(dp[i - 1][j] + 1, dp[i][j - 1] + 1), dp[i - 1][j - 1] + cost)
      }
    }
    return dp[a.length][b.length]
  }

  private fun scoreTarget(qNorm: String, qCompact: String, target: String): Double {
    val tNorm = normalize(target)
    val tCompact = compact(target)
    if (tCompact.isEmpty()) return 0.0

    if (tNorm == qNorm || tCompact == qCompact) return 1000.0
    if (tNorm.startsWith(qNorm) || tCompact.startsWith(qCompact)) return (850 - tCompact.length).toDouble()

    val words = tNorm.split(' ')
    if (words.any { it.startsWith(qNorm) }) return 700.0

    if (tNorm.contains(qNorm) || tCompact.contains(qCompact)) {
      return (600 - tCompact.indexOf(qCompact) * 2).toDouble()
    }

    val sub = subsequenceScore(qCompact, tCompact)
    if (sub > 0.0) return 300.0 + sub

    if (qCompact.length >= 3) {
      val sliceEnd = min(tCompact.length, qCompact.length + 2)
      val dist = levenshtein(qCompact, tCompact.substring(0, sliceEnd))
      if (dist <= 2) return (220 - dist * 40).toDouble()
    }
    return 0.0
  }

  fun smartSearchBooks(
    books: List<BibleBookModel>,
    query: String,
    secondaryBible: BibleVersionModel? = null,
  ): List<RankedBibleBook> {
    val qNorm = normalize(query)
    val qCompact = compact(query)
    if (qCompact.isEmpty()) {
      return books.mapIndexed { idx, book -> RankedBibleBook(book, idx, 1.0) }
    }

    val ranked = mutableListOf<RankedBibleBook>()
    val hasCanonical66 = books.size == 66

    books.forEachIndexed { idx, book ->
      var best = scoreTarget(qNorm, qCompact, book.name)

      if (!book.englishName.isNullOrBlank()) {
        val engScore = scoreTarget(qNorm, qCompact, book.englishName)
        if (engScore > best) {
          best = engScore - 1.0
        }
      }
      if (!book.code.isNullOrBlank()) {
        val codeScore = scoreTarget(qNorm, qCompact, book.code)
        if (codeScore > best) {
          best = codeScore - 3.0
        }
      }

      val secBook = secondaryBible?.books?.getOrNull(idx)
      if (secBook != null) {
        val secScore = scoreTarget(qNorm, qCompact, secBook.name)
        if (secScore > best) {
          best = secScore - 2.0
        }
      }

      val canonicalIdx = book.code?.trim()?.uppercase()?.let { CODE_TO_INDEX[it] }
        ?: if (hasCanonical66) idx else -1
      if (canonicalIdx in CANONICAL_ALIASES.indices) {
        for (alias in CANONICAL_ALIASES[canonicalIdx]) {
          val aliasScore = scoreTarget(qNorm, qCompact, alias)
          if (aliasScore > best) {
            best = aliasScore - 5.0
          }
        }
      }

      if (best > 0.0) {
        ranked.add(RankedBibleBook(book, idx, best))
      }
    }

    ranked.sortWith(compareByDescending<RankedBibleBook> { it.score }.thenBy { it.idx })
    return ranked
  }
}
