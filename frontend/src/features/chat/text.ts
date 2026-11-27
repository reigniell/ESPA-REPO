/** The model writes Markdown despite being asked for plain text; drop the heading and bold markers it uses. */
export function plainText(text: string): string {
  return text.replace(/^#{1,6}\s+/gm, '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1');
}

/** A run of prose, or a fenced code block with its language (possibly ""). */
export type Segment = { code: false; text: string } | { code: true; text: string; language: string };

/**
 * Splits a message into prose and ``` fenced code blocks. A fence that hasn't closed yet (the reply is still
 * streaming) runs to the end, so code shows as code while it is being written.
 */
export function splitCodeBlocks(text: string): Segment[] {
  const segments: Segment[] = [];
  const addText = (t: string) => {
    const trimmed = t.replace(/^\n+|\n+$/g, '');
    if (trimmed) segments.push({ code: false, text: trimmed });
  };
  let last = 0;
  for (const m of text.matchAll(/```([\w+#.-]*)[^\n]*\n?([\s\S]*?)(?:```|$)/g)) {
    addText(text.slice(last, m.index));
    segments.push({ code: true, language: m[1], text: m[2].replace(/\n$/, '') });
    last = m.index + m[0].length;
  }
  addText(text.slice(last));
  return segments;
}
