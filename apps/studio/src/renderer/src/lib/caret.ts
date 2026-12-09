// Pixel position of a character offset inside a <textarea>, measured with an invisible mirror
// element that copies the textarea's box and font. Used to open the slash menu at the caret.

const MIRRORED = [
  'box-sizing',
  'width',
  'border-top-width',
  'border-right-width',
  'border-bottom-width',
  'border-left-width',
  'border-style',
  'padding-top',
  'padding-right',
  'padding-bottom',
  'padding-left',
  'font-family',
  'font-size',
  'font-style',
  'font-variant',
  'font-weight',
  'font-stretch',
  'line-height',
  'letter-spacing',
  'word-spacing',
  'tab-size',
  'text-indent',
  'text-transform'
]

export interface CaretPoint {
  /** Offsets from the textarea's top-left border corner, ignoring scroll. */
  top: number
  left: number
  lineHeight: number
}

export function caretPoint(el: HTMLTextAreaElement, offset: number): CaretPoint {
  const computed = getComputedStyle(el)
  const mirror = document.createElement('div')
  for (const prop of MIRRORED) mirror.style.setProperty(prop, computed.getPropertyValue(prop))
  Object.assign(mirror.style, {
    position: 'absolute',
    visibility: 'hidden',
    top: '0',
    left: '-9999px',
    whiteSpace: 'pre-wrap',
    overflowWrap: 'break-word',
    overflow: 'hidden'
  })
  mirror.textContent = el.value.slice(0, offset)
  const marker = document.createElement('span')
  marker.textContent = el.value.slice(offset) || '.'
  mirror.appendChild(marker)
  document.body.appendChild(mirror)
  const point = {
    top: marker.offsetTop + parseFloat(computed.borderTopWidth),
    left: marker.offsetLeft + parseFloat(computed.borderLeftWidth),
    lineHeight: parseFloat(computed.lineHeight) || parseFloat(computed.fontSize) * 1.4
  }
  mirror.remove()
  return point
}
