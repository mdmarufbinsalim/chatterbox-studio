/** Join class names, skipping falsy ones. */
export const cx = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'selected'
type ButtonSize = 'sm' | 'md' | 'lg'

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary: 'bg-accent text-accent-fg enabled:hover:opacity-88',
  secondary: 'border-line-strong bg-surface enabled:hover:bg-surface-2',
  ghost: 'bg-transparent text-muted hover:bg-surface-2 hover:text-fg',
  /** A toggle button in its "on" state. */
  selected: 'border-brand bg-brand-soft text-fg'
}

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: 'h-7.5 px-2.5 text-ui',
  md: 'h-9 px-3.5',
  lg: 'h-10.5 px-5'
}

export function btn(variant: ButtonVariant = 'primary', size: ButtonSize = 'md', extra?: string): string {
  return cx(
    'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[9px] border border-transparent font-[550]',
    'transition-[background-color,opacity] duration-100 disabled:opacity-45',
    BUTTON_VARIANTS[variant],
    BUTTON_SIZES[size],
    extra
  )
}

/** Square icon-only button. `danger` turns red on hover; `bordered` matches input height. */
export function iconBtn(opts: { danger?: boolean; bordered?: boolean } = {}): string {
  return cx(
    'inline-grid flex-none place-items-center rounded-lg border text-muted enabled:hover:bg-surface-2',
    opts.danger ? 'enabled:hover:text-danger' : 'enabled:hover:text-fg',
    opts.bordered ? 'size-9 border-line-strong' : 'size-8 border-transparent'
  )
}

export const linkBtn = 'inline-flex items-center gap-1.5 text-small text-muted hover:text-fg'

export const input = cx(
  'h-9 w-full rounded-[9px] border border-line-strong bg-surface px-2.75 outline-none',
  'focus:border-brand focus:ring-3 focus:ring-brand-soft'
)

export const fieldLabel = 'text-ui font-[550]'
export const field = 'mt-3.5 flex flex-col gap-1.5'
export const hint = 'mt-1.5 text-xs leading-[1.45] text-muted'
export const panelTitle = 'mb-2.5 text-xs font-semibold uppercase tracking-[0.04em] text-muted'
export const card = 'rounded-xl border border-line bg-surface shadow-card dark:shadow-none'
export const truncate = 'overflow-hidden text-ellipsis whitespace-nowrap'

/** Round play button used by the player bar and history rows. */
export function playBtn(small = false): string {
  return cx(
    'grid flex-none place-items-center rounded-full bg-accent text-accent-fg disabled:opacity-40',
    small ? 'size-8' : 'size-10'
  )
}


/** Centered full-height layout for the engine start, crash and setup screens. */
export const gateLayout =
  'flex h-full min-h-120 flex-col items-center justify-center gap-2.5 p-10 text-center [&_p]:max-w-130'
