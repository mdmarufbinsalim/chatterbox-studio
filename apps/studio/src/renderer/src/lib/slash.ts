// Slash-command parsing for the script editor: "/" at the start of a word opens the expression menu.

export interface SlashQuery {
  /** Offset of the "/" in the text. */
  start: number
  /** What was typed after the "/", lower-cased. */
  query: string
}

// "/" at the start of the text or after whitespace, then letters with at most one inner space
// ("clear throat"). Anything else (a URL, "and/or", "/ " ...) is not a command.
const SLASH_RE = /(?:^|\s)\/([a-z]*(?: [a-z]*)?)$/i

export function slashQueryAt(text: string, caret: number): SlashQuery | null {
  const before = text.slice(Math.max(0, caret - 40), caret)
  const m = SLASH_RE.exec(before)
  if (!m || m[1].startsWith(' ')) return null
  return { start: caret - m[1].length - 1, query: m[1].toLowerCase() }
}

/** Tags ("[laugh]") matching the query: names that start with it first, then names that contain it. */
export function matchTags(tags: string[], query: string): string[] {
  const q = query.trim()
  if (!q) return tags
  const name = (t: string) => t.slice(1, -1).toLowerCase()
  const starts = tags.filter((t) => name(t).startsWith(q))
  const contains = tags.filter((t) => !name(t).startsWith(q) && name(t).includes(q))
  return [...starts, ...contains]
}
