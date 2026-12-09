/** Round initial badge with a colour derived from the name. */
export function Avatar({ name }: { name: string }) {
  let hash = 0
  for (const ch of name) hash = (hash * 31 + ch.charCodeAt(0)) % 360
  return (
    <span className="grid size-8 flex-none place-items-center rounded-full font-[650]" style={{ background: `hsl(${hash} 65% 88%)`, color: `hsl(${hash} 45% 32%)` }}>
      {name.trim().charAt(0).toUpperCase() || '?'}
    </span>
  )
}
