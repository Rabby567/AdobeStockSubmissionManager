export const MAX_KEYWORDS = 49;

export function parseKeywords(keywords: string): string[] {
  return (keywords || "")
    .split(",")
    .map((k) => k.trim().replace(/\s+/g, " "))
    .filter(Boolean);
}

export function joinKeywords(list: string[]): string {
  return list.join(", ");
}

export type AddKeywordsResult = {
  list: string[];
  added: string[];
  duplicates: string[];
  overflow: string[];
};

/**
 * Adds one keyword, or several when the input contains commas
 * (e.g. pasting "flyer, poster, banner").
 * Duplicates (case-insensitive) and anything beyond 49 are refused
 * and reported back so the UI can explain what happened.
 */
export function addKeywords(
  current: string[],
  input: string
): AddKeywordsResult {
  const candidates = parseKeywords(input);
  const list = [...current];
  const seen = new Set(list.map((k) => k.toLowerCase()));
  const added: string[] = [];
  const duplicates: string[] = [];
  const overflow: string[] = [];

  for (const candidate of candidates) {
    const key = candidate.toLowerCase();
    if (seen.has(key)) {
      duplicates.push(candidate);
    } else if (list.length >= MAX_KEYWORDS) {
      overflow.push(candidate);
    } else {
      list.push(candidate);
      seen.add(key);
      added.push(candidate);
    }
  }

  return { list, added, duplicates, overflow };
}

export function expectedFirstKeywords(templateType: string): string[] {
  const type = (templateType || "").toLowerCase();
  return ["ai", "generative", "template", type || "ait"];
}

export function firstKeywordsMatch(
  list: string[],
  templateType: string
): boolean {
  const expected = expectedFirstKeywords(templateType);
  return expected.every(
    (keyword, i) => (list[i] || "").toLowerCase() === keyword
  );
}
