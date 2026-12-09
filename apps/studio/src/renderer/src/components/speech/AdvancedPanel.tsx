import { Dices, Download, RotateCcw, X } from 'lucide-react'
import type { ModelId } from '../../../../shared/types'
import { errorMessage, formatGB } from '../../lib/format'
import type { SetSpeechSetting, SpeechSettings } from '../../lib/speechSettings'
import { useStudio } from '../../store'
import {
  btn,
  field,
  fieldLabel,
  hint,
  iconBtn,
  input,
  linkBtn,
  panelTitle,
  Progress,
  Segment,
  Segmented,
  Slider
} from '../ui'
import { VoicePicker } from './VoicePicker'

interface Props {
  settings: SpeechSettings
  set: SetSpeechSetting
  onReset: () => void
  onClose: () => void
}

/** Voice, model and generation controls behind the Speech page's "Advanced" button. */
export function AdvancedPanel({ settings, set, onReset, onClose }: Props) {
  const { voices, models, refreshModels, toast } = useStudio()
  const isTurbo = settings.model === 'turbo'
  const standardModel = models.find((m) => m.id === 'standard')
  const standardBlocked = !isTurbo && standardModel && !standardModel.installed

  async function downloadStandard() {
    try {
      await window.studio.call('models.download', { model: 'standard' })
      await refreshModels()
    } catch (e) {
      toast(errorMessage(e), 'error')
    }
  }

  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex items-center justify-between">
        <h3>Advanced</h3>
        <button className={iconBtn()} onClick={onClose} aria-label="Close advanced settings">
          <X size={17} />
        </button>
      </div>

        <div className="border-b border-line pb-4 last:border-b-0">
          <div className={panelTitle}>Voice</div>
          <VoicePicker voices={voices} value={settings.voice_id} onChange={(v) => set('voice_id', v)} />
        </div>

        <div className="border-b border-line pb-4 last:border-b-0">
          <div className={panelTitle}>Model</div>
          <Segmented>
            {(['turbo', 'standard'] as ModelId[]).map((m) => (
              <Segment key={m} active={settings.model === m} onClick={() => set('model', m)}>
                {m === 'turbo' ? 'Turbo' : 'Standard'}
              </Segment>
            ))}
          </Segmented>
          <p className={hint}>
            {isTurbo
              ? 'Faster (about 1.5 s of compute per second of audio) and understands expression tags.'
              : 'Slower (about 3.4 s per second of audio). Adds exaggeration and pace controls. No tags.'}
          </p>
          {standardBlocked && standardModel && (
            <div className="mt-2.5 flex flex-col gap-1.5">
              {standardModel.status === 'downloading' ? (
                <>
                  <Progress percent={(standardModel.bytes_done / standardModel.bytes_total) * 100} />
                  <span className="text-small text-muted">
                    Downloading {formatGB(standardModel.bytes_done)} of {formatGB(standardModel.bytes_total)}
                  </span>
                </>
              ) : (
                <button className={btn('secondary', 'md', 'w-full')} onClick={downloadStandard}>
                  <Download size={15} /> Download Standard ({formatGB(standardModel.bytes_total)})
                </button>
              )}
            </div>
          )}
        </div>

        <div className="border-b border-line pb-4 last:border-b-0">
          <div className="flex items-baseline justify-between">
            <span className={panelTitle}>Settings</span>
            <button className={linkBtn} onClick={() => onReset()}>
              <RotateCcw size={13} /> Reset
            </button>
          </div>

          {!isTurbo && (
            <>
              <Slider
                label="Exaggeration"
                value={settings.exaggeration}
                min={0.25}
                max={2}
                step={0.05}
                left="Calm"
                right="Dramatic"
                onChange={(v) => set('exaggeration', v)}
              />
              <Slider
                label="Pace / guidance"
                value={settings.cfg}
                min={0.2}
                max={1}
                step={0.05}
                left="Faster, looser"
                right="Slower, closer"
                onChange={(v) => set('cfg', v)}
              />
            </>
          )}
          <Slider
            label="Variability"
            value={settings.temperature}
            min={0.05}
            max={2}
            step={0.05}
            left="Consistent"
            right="Varied"
            onChange={(v) => set('temperature', v)}
          />
          {isTurbo && (
            <Slider
              label="Top-p"
              value={settings.top_p}
              min={0.5}
              max={1}
              step={0.01}
              left="Safer"
              right="Wider"
              onChange={(v) => set('top_p', v)}
            />
          )}

          <div className={field}>
            <span className={fieldLabel}>Seed</span>
            <div className="flex gap-2">
              <input
                className={input}
                type="number"
                min={0}
                value={settings.seed || ''}
                placeholder="Random"
                onChange={(e) => set('seed', Math.max(0, Math.floor(Number(e.target.value) || 0)))}
              />
              <button
                className={iconBtn({ bordered: true })}
                title="Pick a seed"
                onClick={() => set('seed', Math.floor(Math.random() * 1_000_000) + 1)}
              >
                <Dices size={16} />
              </button>
            </div>
            <div className={hint}>Use the same seed to get the same take again.</div>
          </div>
        </div>
    </div>
  )
}
