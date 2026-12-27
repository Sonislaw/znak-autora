declare module '*.wasm?module' {
  const wasm: WebAssembly.Module
  export default wasm
}

declare module '#social-art' {
  export interface CardFont {
    units: number
    glyphs: Record<string, [number, string]>
  }
  const art: { logo: string, serif: CardFont, sans: CardFont }
  export default art
}
