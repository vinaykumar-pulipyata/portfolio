import type { AssetEntry } from '../config/assets'

export interface AssetProgress {
  loaded: number
  total: number // 0 when the server sent no Content-Length
}

export interface LoadHandlers {
  onProgress: (id: string, p: AssetProgress) => void
  onDone: (id: string) => void
  onError: (id: string, err: unknown) => void
}

/** Fetch one asset, streaming so we can report real byte progress. */
async function loadOne(asset: AssetEntry, h: LoadHandlers, signal: AbortSignal) {
  try {
    const res = await fetch(asset.url, { signal })
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`)
    const total = Number(res.headers.get('content-length')) || 0
    const reader = res.body?.getReader()
    const chunks: Uint8Array[] = []
    let loaded = 0
    if (reader) {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        chunks.push(value)
        loaded += value.length
        h.onProgress(asset.id, { loaded, total })
      }
    } else {
      loaded = (await res.arrayBuffer()).byteLength
      h.onProgress(asset.id, { loaded, total: loaded })
    }
    h.onDone(asset.id)
  } catch (err) {
    if (!signal.aborted) h.onError(asset.id, err)
  }
}

/** Load all assets in parallel. Returns a function that cancels in-flight loads. */
export function loadAssets(assets: AssetEntry[], handlers: LoadHandlers): () => void {
  const ctrl = new AbortController()
  assets.forEach((a) => void loadOne(a, handlers, ctrl.signal))
  return () => ctrl.abort()
}