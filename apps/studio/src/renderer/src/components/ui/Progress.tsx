import { cx } from './classes'

export function Progress({
  percent,
  slim,
  indeterminate
}: {
  percent: number
  slim?: boolean
  indeterminate?: boolean
}) {
  return (
    <div className={cx('overflow-hidden rounded-lg bg-surface-2', slim ? 'mt-2 h-1' : 'h-2')}>
      <div
        className={cx(
          'h-full rounded-[inherit] bg-brand transition-[width] duration-400',
          indeterminate && 'animate-slide'
        )}
        style={{ width: indeterminate ? '30%' : `${Math.min(100, Math.max(0, percent))}%` }}
      />
    </div>
  )
}
