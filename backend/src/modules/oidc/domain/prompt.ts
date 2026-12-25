export const SUPPORTED_PROMPTS = ['none', 'login', 'select_account'] as const;

export type Prompt = (typeof SUPPORTED_PROMPTS)[number];

export function parsePrompts(raw: string | undefined): Prompt[] | null {
  const values = new Set((raw ?? '').split(' ').filter(Boolean));
  const prompts = SUPPORTED_PROMPTS.filter((prompt) => values.has(prompt));
  if (prompts.length !== values.size) {
    return null;
  }
  return prompts.includes('none') && prompts.length > 1 ? null : prompts;
}
