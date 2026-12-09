import { Upload } from 'lucide-react'
import { useRef, useState } from 'react'
import { cx } from '../ui'

export function DropZone({ onFile }: { onFile: (f: File) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false)
  return (
    <div
      className={cx(
        'mt-3.5 flex cursor-pointer flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-dashed px-4 py-7 text-center text-muted hover:border-brand hover:bg-brand-soft [&_strong]:text-fg',
        over ? 'border-brand bg-brand-soft' : 'border-line-strong'
      )}
      onClick={() => input.current?.click()}
      onDragOver={(e) => {
        e.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault()
        setOver(false)
        const f = e.dataTransfer.files[0]
        if (f) onFile(f)
      }}
    >
      <Upload size={22} />
      <div>
        <strong>Drop an audio file</strong> or click to browse
      </div>
      <div className="text-small text-muted">WAV, MP3, FLAC, OGG or M4A · 10 to 20 seconds of one person speaking</div>
      <input
        ref={input}
        type="file"
        accept="audio/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) onFile(f)
          e.target.value = ''
        }}
      />
    </div>
  )
}
