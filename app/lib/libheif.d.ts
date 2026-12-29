declare module 'libheif-js/libheif-wasm/libheif-bundle.mjs' {
  interface HeifImage {
    get_width(): number
    get_height(): number
    is_primary(): boolean
    display(target: ImageData, done: (image: ImageData | null) => void): void
    free(): void
  }

  export default function init(): Promise<{
    HeifDecoder: new () => { decode(bytes: Uint8Array): HeifImage[] }
  }>
}
