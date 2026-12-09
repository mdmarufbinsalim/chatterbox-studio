import { useRef, useState, type KeyboardEvent } from 'react'
import { caretPoint } from '../../lib/caret'
import { matchTags, slashQueryAt, type SlashQuery } from '../../lib/slash'
import { SlashMenu, type SlashItem } from './SlashMenu'

const MENU_WIDTH = 256

interface Props {
  value: string
  onChange: (text: string) => void
  onSubmit: () => void
  maxLength: number
  /** Expression tags such as "[laugh]". */
  tags: string[]
  /** False on models that read tags aloud instead of performing them. */
  tagsEnabled: boolean
  onEnableTags: () => void
}

/** The script textarea, with a Notion-style "/" menu for inserting expression tags. */
export function ScriptEditor({ value, onChange, onSubmit, maxLength, tags, tagsEnabled, onEnableTags }: Props) {
  const ref = useRef<HTMLTextAreaElement>(null)
  const [slash, setSlash] = useState<SlashQuery | null>(null)
  const [active, setActive] = useState(0)
  const [pos, setPos] = useState({ top: 0, left: 0 })
  // Esc closes the menu for this particular "/" until the caret leaves it.
  const [dismissed, setDismissed] = useState<number | null>(null)

  const matches = slash ? matchTags(tags, slash.query) : []
  const items: SlashItem[] = tagsEnabled
    ? matches.map((t) => ({ key: t, label: t.slice(1, -1) }))
    : [{ key: 'enable', label: 'Switch to Turbo to use expressions' }]

  function refresh(el: HTMLTextAreaElement) {
    const found = slashQueryAt(el.value, el.selectionStart)
    if (!found || el.selectionStart !== el.selectionEnd || found.start === dismissed) {
      setSlash(null)
      if (found?.start !== dismissed) setDismissed(null)
      return
    }
    // Close once nothing matches and the user has clearly moved on (typed a space).
    if (tagsEnabled && found.query.endsWith(' ') && matchTags(tags, found.query).length === 0) {
      setSlash(null)
      return
    }
    if (slash?.start !== found.start || slash.query !== found.query) setActive(0)
    const p = caretPoint(el, found.start)
    setPos({
      top: p.top + p.lineHeight - el.scrollTop + 4,
      left: Math.max(8, Math.min(p.left - 6, el.clientWidth - MENU_WIDTH - 8))
    })
    setSlash(found)
  }

  function pick(index: number) {
    const el = ref.current
    if (!el || !slash) return
    if (!tagsEnabled) {
      onEnableTags()
      setSlash(null)
      return
    }
    const tag = matches[index]
    if (!tag) return
    const caret = el.selectionStart
    const before = value.slice(0, slash.start)
    const after = value.slice(caret)
    const spaceAfter = after.startsWith(' ') ? '' : ' '
    const next = `${before}${tag}${spaceAfter}${after}`
    if (next.length > maxLength) return
    onChange(next)
    setSlash(null)
    const cursor = before.length + tag.length + 1
    requestAnimationFrame(() => {
      el.focus()
      el.setSelectionRange(cursor, cursor)
    })
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault()
      onSubmit()
      return
    }
    if (!slash) return
    const count = items.length
    if (e.key === 'ArrowDown' && count) {
      e.preventDefault()
      setActive((i) => (i + 1) % count)
    } else if (e.key === 'ArrowUp' && count) {
      e.preventDefault()
      setActive((i) => (i - 1 + count) % count)
    } else if ((e.key === 'Enter' || e.key === 'Tab') && count) {
      e.preventDefault()
      pick(Math.min(active, count - 1))
    } else if (e.key === 'Escape') {
      e.preventDefault()
      setDismissed(slash.start)
      setSlash(null)
    }
  }

  return (
    <div className="relative flex min-h-75 flex-1 flex-col">
      <textarea
        ref={ref}
        className="min-h-75 flex-1 resize-none bg-transparent px-5.5 py-5 text-base leading-[1.65] outline-none placeholder:text-muted/80"
        value={value}
        maxLength={maxLength}
        placeholder={
          'Start typing here…\n\nType / to add an expression. Try: "Wait, you did what? [gasp] No way. [laugh] Okay, tell me everything."'
        }
        aria-autocomplete="list"
        aria-expanded={!!slash}
        onChange={(e) => {
          onChange(e.target.value)
          refresh(e.target)
        }}
        onSelect={(e) => refresh(e.currentTarget)}
        onScroll={(e) => slash && refresh(e.currentTarget)}
        onBlur={() => setSlash(null)}
        onKeyDown={onKeyDown}
      />
      {slash && (
        <SlashMenu
          items={items}
          active={Math.min(active, Math.max(0, items.length - 1))}
          title={tagsEnabled ? 'Expressions' : 'Expressions need Turbo'}
          empty={`No expression matches “${slash.query.trim()}”`}
          top={pos.top}
          left={pos.left}
          onHover={setActive}
          onPick={pick}
        />
      )}
    </div>
  )
}
