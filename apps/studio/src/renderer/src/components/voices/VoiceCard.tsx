import { Check, Pencil, Play, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import type { Voice } from '../../../../shared/types'
import { forgetAudio } from '../../lib/audio'
import { errorMessage, formatTime, timeAgo } from '../../lib/format'
import { useStudio } from '../../store'
import { Avatar, btn, card, cx, iconBtn, input, truncate } from '../ui'

/** One of the user's own cloned voices: preview, rename and delete. */
export function VoiceCard({ voice }: { voice: Voice }) {
  const { play, refreshVoices, toast } = useStudio()
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(voice.name)

  async function remove() {
    if (!window.confirm(`Delete the voice "${voice.name}"? Generated audio stays in History.`)) return
    try {
      await window.studio.call('voices.delete', { id: voice.id })
      forgetAudio('voices', voice.id)
      await refreshVoices()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  async function rename() {
    try {
      await window.studio.call('voices.update', { id: voice.id, name })
      setEditing(false)
      await refreshVoices()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className={cx(card, 'flex flex-col gap-2.5 p-4')}>
      <div className="flex items-center gap-2.5">
        <Avatar name={voice.name} />
        {editing ? (
          <form
            className="flex flex-1 gap-1"
            onSubmit={(e) => {
              e.preventDefault()
              rename()
            }}
          >
            <input className={input} value={name} autoFocus maxLength={60} onChange={(e) => setName(e.target.value)} />
            <button className={iconBtn()} type="submit" title="Save">
              <Check size={16} />
            </button>
            <button className={iconBtn()} type="button" title="Cancel" onClick={() => setEditing(false)}>
              <X size={16} />
            </button>
          </form>
        ) : (
          <div className="min-w-0">
            <div className={cx(truncate, 'font-[550]')}>{voice.name}</div>
            <div className="text-small text-muted">
              {formatTime(voice.duration)} reference · added {timeAgo(voice.created)}
            </div>
          </div>
        )}
      </div>
      {voice.description && <p className="text-small text-muted">{voice.description}</p>}
      <div className="mt-auto flex items-center gap-1">
        <button
          className={btn('secondary', 'sm')}
          onClick={() => play({ kind: 'voices', id: voice.id, title: voice.name, subtitle: 'Reference clip' })}
        >
          <Play size={14} /> Preview
        </button>
        <div className="flex-1" />
        <button
          className={iconBtn()}
          title="Rename"
          onClick={() => {
            setName(voice.name)
            setEditing(true)
          }}
        >
          <Pencil size={15} />
        </button>
        <button className={iconBtn({ danger: true })} title="Delete" onClick={remove}>
          <Trash2 size={15} />
        </button>
      </div>
    </div>
  )
}
