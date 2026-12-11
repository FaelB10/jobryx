/**
 * Lightweight keyword extraction — a RAKE-style algorithm
 * (Rapid Automatic Keyword Extraction).
 *
 * No trained model, no external API: candidate phrases are built by splitting
 * text on stop-words and punctuation, then ranked by word degree / frequency.
 * Runs in well under 5 s per offer and uses a negligible memory footprint.
 */

// French + English stop-words. Kept inline so the feature has zero dependency.
const STOP_WORDS = new Set([
  // FR
  'le', 'la', 'les', 'un', 'une', 'des', 'du', 'de', 'et', 'ou', 'à', 'au', 'aux',
  'en', 'dans', 'sur', 'sous', 'pour', 'par', 'avec', 'sans', 'ce', 'cet', 'cette',
  'ces', 'son', 'sa', 'ses', 'nos', 'notre', 'votre', 'vos', 'nous', 'vous', 'ils',
  'elle', 'elles', 'est', 'sont', 'être', 'avoir', 'fait', 'faire', 'que', 'qui',
  'quoi', 'dont', 'plus', 'moins', 'très', 'bien', 'aussi', 'comme', 'mais', 'donc',
  'si', 'ne', 'pas', 'leur', 'leurs', 'vers', 'chez', 'entre', 'cherchons',
  'recherche', 'recherchons', 'poste', 'mission', 'expérience', 'an', 'ans',
  // EN
  'the', 'a', 'an', 'and', 'or', 'of', 'to', 'in', 'on', 'for', 'with', 'without',
  'is', 'are', 'be', 'as', 'at', 'by', 'from', 'this', 'that', 'these', 'those',
  'we', 'you', 'they', 'it', 'will', 'our', 'your', 'looking', 'experience',
]);

const MIN_WORD_LENGTH = 2;
const MAX_PHRASE_WORDS = 2;

/** A word is kept as a candidate token if it is long enough and not a stop-word. */
function isContentWord(word: string): boolean {
  return word.length >= MIN_WORD_LENGTH && !STOP_WORDS.has(word);
}

/**
 * Extracts the most salient keywords from a free-text description.
 * Returns at most `limit` lowercase keywords, ranked by RAKE score.
 */
export function extractKeywords(text: string, limit = 8): string[] {
  if (typeof text !== 'string' || text.trim() === '') return [];

  const normalized = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#./-]+/gu, ' ');

  // Build candidate phrases: runs of content words split on stop-words.
  const phrases: string[][] = [];
  let current: string[] = [];
  for (const raw of normalized.split(/\s+/)) {
    // Trim sentence punctuation from the edges, but keep + and # (c++, c#).
    const token = raw.replace(/^[.\-/]+|[.\-/]+$/g, '');
    if (token && isContentWord(token)) {
      current.push(token);
      if (current.length === MAX_PHRASE_WORDS) {
        phrases.push(current);
        current = [];
      }
    } else if (current.length > 0) {
      phrases.push(current);
      current = [];
    }
  }
  if (current.length > 0) phrases.push(current);

  // Word frequency and degree (co-occurrence within phrases).
  const freq = new Map<string, number>();
  const degree = new Map<string, number>();
  for (const phrase of phrases) {
    for (const word of phrase) {
      freq.set(word, (freq.get(word) ?? 0) + 1);
      degree.set(word, (degree.get(word) ?? 0) + phrase.length);
    }
  }

  // Phrase score = sum of (degree / frequency) for each word.
  const wordScore = (w: string): number => (degree.get(w) ?? 0) / (freq.get(w) ?? 1);

  const scored = new Map<string, number>();
  for (const phrase of phrases) {
    const key = phrase.join(' ');
    const score = phrase.reduce((sum, w) => sum + wordScore(w), 0);
    if (!scored.has(key) || score > scored.get(key)!) scored.set(key, score);
  }

  return [...scored.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([phrase]) => phrase);
}
