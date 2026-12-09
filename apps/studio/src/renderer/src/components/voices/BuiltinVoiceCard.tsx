import { ExternalLink, Play } from 'lucide-react'
import type { Voice } from '../../../../shared/types'
import { formatTime } from '../../lib/format'
import { useStudio } from '../../store'
import { Avatar, btn, card, cx, truncate } from '../ui'

/** A voice shipped with the app: preview it, and see where it came from and its license. */
export function BuiltinVoiceCard({ voice }: { voice: Voice }) {
  const { play } = useStudio()
  return (
    <div className={cx(card, 'flex flex-col gap-2.5 p-4')}>
      <div className="flex items-center gap-2.5">
        <Avatar name={voice.name} />
        <div className="min-w-0">
          <div className={cx(truncate, 'font-[550]')}>{voice.name}</div>
          <div className="text-small text-muted">
            {[voice.gender && voice.gender[0].toUpperCase() + voice.gender.slice(1), voice.accent]
              .filter(Boolean)
              .join(' · ')}{' '}
            · {formatTime(voice.duration)}
          </div>
        </div>
      </div>
      {voice.license && <p className="text-fine leading-[1.45] text-muted">License: {voice.license}</p>}
      <div className="mt-auto flex items-center gap-1">
        <button
          className={btn('secondary', 'sm')}
          onClick={() => play({ kind: 'voices', id: voice.id, title: voice.name, subtitle: 'Built-in voice' })}
        >
          <Play size={14} /> Preview
        </button>
        <div className="flex-1" />
        {voice.source && (
          <a
            className="inline-flex items-center gap-1 text-small text-muted hover:text-fg"
            href={voice.source}
            target="_blank"
            rel="noreferrer"
            title={voice.source}
          >
            Source <ExternalLink size={12} />
          </a>
        )}
      </div>
    </div>
  )
}
