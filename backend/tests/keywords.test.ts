import { extractKeywords } from '../src/utils/keywords';

describe('extractKeywords', () => {
  it('returns an empty array for empty or non-string input', () => {
    expect(extractKeywords('')).toEqual([]);
    expect(extractKeywords('   ')).toEqual([]);
    expect(extractKeywords(undefined as unknown as string)).toEqual([]);
  });

  it('extracts technical keywords from a job description', () => {
    const text =
      'Nous cherchons un développeur React confirmé avec une bonne maîtrise ' +
      'de TypeScript et Docker. Expérience en CI/CD appréciée.';
    const keywords = extractKeywords(text);
    const joined = keywords.join(' ');
    expect(joined).toContain('typescript');
    expect(joined).toContain('docker');
    expect(joined).toContain('ci/cd');
  });

  it('returns only lowercase keywords', () => {
    const keywords = extractKeywords('Kubernetes ET Terraform sur AWS');
    for (const kw of keywords) {
      expect(kw).toBe(kw.toLowerCase());
    }
  });

  it('never returns more than the requested limit', () => {
    const text = 'python java rust golang kotlin swift scala elixir haskell ocaml';
    expect(extractKeywords(text, 3).length).toBeLessThanOrEqual(3);
  });

  it('ignores stop-words', () => {
    const keywords = extractKeywords('le la les des un une et ou');
    expect(keywords).toEqual([]);
  });
});
