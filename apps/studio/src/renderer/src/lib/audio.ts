// Audio files are read through the main process and turned into blob: URLs (cached per file).

const cache = new Map<string, Promise<string>>()

export function audioUrl(kind: 'voices' | 'history', id: string): Promise<string> {
  const key = `${kind}/${id}`
  let url = cache.get(key)
  if (!url) {
    url = window.studio.readAudio(kind, id).then((bytes) => {
      return URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'audio/wav' }))
    })
    url.catch(() => cache.delete(key))
    cache.set(key, url)
  }
  return url
}

export function forgetAudio(kind: 'voices' | 'history', id: string): void {
  const key = `${kind}/${id}`
  cache.get(key)?.then((u) => URL.revokeObjectURL(u))
  cache.delete(key)
}
