import { initWasm, Resvg } from '@resvg/resvg-wasm'
import wasm from '@resvg/resvg-wasm/index_bg.wasm?module'

let ready: Promise<void> | undefined

export async function renderPng(source: string, zoom = 1) {
  await (ready ??= initWasm(wasm))
  const renderer = new Resvg(source, { fitTo: { mode: 'zoom', value: zoom } })
  try {
    const image = renderer.render()
    try {
      return image.asPng()
    } finally {
      image.free()
    }
  } finally {
    renderer.free()
  }
}
