import { Check, Mic, Pencil, Play, Plus, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import type { Voice } from '../../../shared/types'
import { forgetAudio } from '../lib/audio'
import { errorMessage, formatTime, timeAgo } from '../lib/format'
import { Avatar, btn, card, cx, EmptyState, iconBtn, input, PageHead, truncate } from '../components/ui'
import { AddVoiceDialog } from '../components/voices/AddVoiceDialog'
import { useStudio } from '../store'

export function VoicesPage() {
  const { voices, play, refreshVoices, toast } = useStudio()
  const [adding, setAdding] = useState(false)
  const [editing, setEditing] = useState<string | null>(null)
  const [name, setName] = useState('')

  async function remove(v: Voice) {
    if (!window.confirm(`Delete the voice "${v.name}"? Generated audio stays in History.`)) return
    try {
      await window.studio.call('voices.delete', { id: v.id })
      forgetAudio('voices', v.id)
      await refreshVoices()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  async function rename(v: Voice) {
    try {
      await window.studio.call('voices.update', { id: v.id, name })
      setEditing(null)
      await refreshVoices()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="max-w-275 px-4 pt-5 pb-10 sm:px-8 sm:pt-7">
      <PageHead title="Voices" subtitle="Clone a voice from a 10 to 20 second clip of clean speech.">
        <button className={btn()} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add voice
        </button>
      </PageHead>

      {voices.length === 0 ? (
        <EmptyState
          icon={<Mic size={26} />}
          title="No voices yet"
          text="Upload a recording or record yourself. You can always use the default voice."
        >
          <button className={btn('secondary')} onClick={() => setAdding(true)}>
            <Plus size={16} /> Add your first voice
          </button>
        </EmptyState>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3.5">
          {voices.map((v) => (
            <div key={v.id} className={cx(card, 'flex flex-col gap-2.5 p-4')}>
              <div className="flex items-center gap-2.5">
                <Avatar name={v.name} />
                {editing === v.id ? (
                  <form
                    className="flex flex-1 gap-1"
                    onSubmit={(e) => {
                      e.preventDefault()
                      rename(v)
                    }}
                  >
                    <input className={input} value={name} autoFocus maxLength={60} onChange={(e) => setName(e.target.value)} />
                    <button className={iconBtn()} type="submit" title="Save">
                      <Check size={16} />
                    </button>
                    <button className={iconBtn()} type="button" title="Cancel" onClick={() => setEditing(null)}>
                      <X size={16} />
                    </button>
                  </form>
                ) : (
                  <div className="min-w-0">
                    <div className={cx(truncate, 'font-[550]')}>{v.name}</div>
                    <div className="text-small text-muted">
                      {formatTime(v.duration)} reference · added {timeAgo(v.created)}
                    </div>
                  </div>
                )}
              </div>
              {v.description && <p className="text-small text-muted">{v.description}</p>}
              <div className="mt-auto flex items-center gap-1">
                <button
                  className={btn('secondary', 'sm')}
                  onClick={() => play({ kind: 'voices', id: v.id, title: v.name, subtitle: 'Reference clip' })}
                >
                  <Play size={14} /> Preview
                </button>
                <div className="flex-1" />
                <button
                  className={iconBtn()}
                  title="Rename"
                  onClick={() => {
                    setEditing(v.id)
                    setName(v.name)
                  }}
                >
                  <Pencil size={15} />
                </button>
                <button className={iconBtn({ danger: true })} title="Delete" onClick={() => remove(v)}>
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {adding && <AddVoiceDialog onClose={() => setAdding(false)} />}
    </div>
  )
}
