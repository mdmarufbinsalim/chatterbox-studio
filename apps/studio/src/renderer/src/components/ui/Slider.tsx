import { cx, fieldLabel, hint as hintClass } from './classes'

interface Props {
  label: string
  hint?: string
  value: number
  min: number
  max: number
  step: number
  onChange: (v: number) => void
  left?: string
  right?: string
  disabled?: boolean
}

export function Slider({ label, hint, value, min, max, step, onChange, left, right, disabled }: Props) {
  const pct = ((value - min) / (max - min)) * 100
  return (
    <label className={cx('mt-3.5 block', disabled && 'opacity-50')}>
      <div className="flex justify-between">
        <span className={fieldLabel}>{label}</span>
        <span className="text-small text-muted tabular-nums">{value.toFixed(step < 0.1 ? 2 : 1)}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        style={{ ['--pct' as string]: `${pct}%` }}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {(left || right) && (
        <div className="flex justify-between text-fine text-muted">
          <span>{left}</span>
          <span>{right}</span>
        </div>
      )}
      {hint && <div className={hintClass}>{hint}</div>}
    </label>
  )
}
