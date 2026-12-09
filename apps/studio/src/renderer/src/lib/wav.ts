// Converts any audio the browser can decode (mp3, wav, flac, ogg, m4a, webm recordings)
// into a mono 16-bit WAV, so the engine only ever has to read WAV files.

export async function toWav(input: Blob): Promise<{ wav: ArrayBuffer; seconds: number }> {
  const ctx = new AudioContext()
  try {
    const decoded = await ctx.decodeAudioData(await input.arrayBuffer())
    const { numberOfChannels: channels, length, sampleRate } = decoded
    const mono = new Float32Array(length)
    for (let c = 0; c < channels; c++) {
      const data = decoded.getChannelData(c)
      for (let i = 0; i < length; i++) mono[i] += data[i] / channels
    }
    return { wav: encodeWav(mono, sampleRate), seconds: length / sampleRate }
  } finally {
    void ctx.close()
  }
}

function encodeWav(samples: Float32Array, sampleRate: number): ArrayBuffer {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const text = (offset: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(offset + i, s.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true) // PCM chunk size
  view.setUint16(20, 1, true) // PCM
  view.setUint16(22, 1, true) // mono
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true) // byte rate
  view.setUint16(32, 2, true) // block align
  view.setUint16(34, 16, true) // bits per sample
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return buffer
}
