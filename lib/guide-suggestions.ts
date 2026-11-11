export type GuideSuggestion = { summary: string; key_facts: { label: string; value: string; evidence: string }[] };

export function parseGuideSuggestion(value: unknown, steps: string): GuideSuggestion {
  const v = value as Partial<GuideSuggestion> | null;
  if (!v || typeof v.summary !== 'string' || !v.summary.trim() || v.summary.length > 500 || !Array.isArray(v.key_facts) || v.key_facts.length > 6) {
    throw new Error('Groq returned an invalid suggestion. Please try again.');
  }
  const normalize = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  const source = normalize(steps);
  const key_facts = v.key_facts.map((fact) => {
    if (!fact || typeof fact.label !== 'string' || typeof fact.value !== 'string' || typeof fact.evidence !== 'string'
      || !fact.label.trim() || fact.label.length > 60 || /[:\r\n]/.test(fact.label)
      || !fact.value.trim() || fact.value.length > 240 || /[\r\n]/.test(fact.value)
      || fact.evidence.trim().length < 3 || !source.includes(normalize(fact.evidence))) {
      throw new Error('Groq returned facts without matching evidence in your steps. Please try again.');
    }
    return { label: fact.label.trim(), value: fact.value.trim(), evidence: fact.evidence.trim() };
  });
  return { summary: v.summary.trim(), key_facts };
}
