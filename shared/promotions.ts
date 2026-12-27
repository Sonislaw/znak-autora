export const socialGraphics = [
  { format: 'square', width: 1080, height: 1080 },
  { format: 'story', width: 1080, height: 1920 },
  { format: 'landscape', width: 1200, height: 630 },
] as const

export const banners = [
  { format: 'banner', width: 728, height: 90 },
  { format: 'banner', width: 300, height: 250 },
  { format: 'banner', width: 468, height: 60 },
] as const

export type Promotion = typeof socialGraphics[number] | typeof banners[number]

export function promotionPath(asset: Promotion, preview = false) {
  const name = asset.format + '-' + asset.width + 'x' + asset.height
  return '/promotions/' + name + (preview && asset.format !== 'banner' ? '-preview.webp' : '.png')
}
