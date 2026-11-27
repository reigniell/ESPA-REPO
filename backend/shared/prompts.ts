import { readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The prompts/ folder at the project root, where the client and panel can read and edit every prompt. */
const DIR = join(import.meta.dirname, '../../prompts');

/** A prompt file without its <!-- notes -->. Read on every call, so an edit applies to the next request without a restart. */
function read(file: string): string {
  return readFileSync(join(DIR, file), 'utf8').replace(/<!--[\s\S]*?-->\n?/g, '').trim();
}

/**
 * prompts/<name>.md with each {{key}} replaced by `values[key]`. Fails loudly, naming the file, when an edit removed a
 * placeholder ESPA needs or added one it doesn't know, instead of sending the model a broken prompt.
 */
export function fillPrompt(name: string, values: Record<string, string>): string {
  const text = read(`${name}.md`);
  for (const key of Object.keys(values)) {
    if (!text.includes(`{{${key}}}`)) throw new Error(`prompts/${name}.md must contain {{${key}}}`);
  }
  return text.replace(/\{\{(\w+)\}\}/g, (placeholder, key: string) => {
    if (!(key in values)) throw new Error(`prompts/${name}.md has an unknown placeholder ${placeholder}`);
    return values[key];
  });
}

/** The text under "## <heading>" in prompts/<name>.md, up to the next "## " heading. */
export function promptSection(name: string, heading: string): string {
  const section = read(`${name}.md`).split(/^## /m).find((s) => s.split('\n')[0].trim() === heading);
  if (!section) throw new Error(`prompts/${name}.md has no "## ${heading}" section`);
  return section.slice(section.indexOf('\n') + 1).trim();
}
