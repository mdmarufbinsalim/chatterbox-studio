import { Mic, Plus } from 'lucide-react'
import { useState } from 'react'
import { btn, EmptyState, PageHead } from '../components/ui'
import { AddVoiceDialog } from '../components/voices/AddVoiceDialog'
import { BuiltinVoiceCard } from '../components/voices/BuiltinVoiceCard'
import { VoiceCard } from '../components/voices/VoiceCard'
import { useStudio } from '../store'

const grid = 'grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-3.5'
const sectionTitle = 'mb-3 mt-8 text-xs font-semibold uppercase tracking-[0.04em] text-muted first:mt-0'

export function VoicesPage() {
  const { voices } = useStudio()
  const [adding, setAdding] = useState(false)
  const mine = voices.filter((v) => !v.builtin)
  const builtin = voices.filter((v) => v.builtin)

  return (
    <div className="max-w-275 px-4 pt-5 pb-10 sm:px-8 sm:pt-7">
      <PageHead title="Voices" subtitle="Clone a voice from a 10 to 20 second clip of clean speech.">
        <button className={btn()} onClick={() => setAdding(true)}>
          <Plus size={16} /> Add voice
        </button>
      </PageHead>

      <h2 className={sectionTitle}>Your voices</h2>
      {mine.length === 0 ? (
        <EmptyState
          icon={<Mic size={26} />}
          title="No voices yet"
          text="Upload a recording or record yourself, or use one of the built-in voices below."
        >
          <button className={btn('secondary')} onClick={() => setAdding(true)}>
            <Plus size={16} /> Add your first voice
          </button>
        </EmptyState>
      ) : (
        <div className={grid}>
          {mine.map((v) => (
            <VoiceCard key={v.id} voice={v} />
          ))}
        </div>
      )}

      {builtin.length > 0 && (
        <>
          <h2 className={sectionTitle}>Built-in voices</h2>
          <div className={grid}>
            {builtin.map((v) => (
              <BuiltinVoiceCard key={v.id} voice={v} />
            ))}
          </div>
        </>
      )}

      {adding && <AddVoiceDialog onClose={() => setAdding(false)} />}
    </div>
  )
}
