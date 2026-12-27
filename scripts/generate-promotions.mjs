import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { banners, promotionPath, socialGraphics } from '../shared/promotions.ts'
import { campaignCopy as copy } from './social-art.mjs'

// Render the site's own wordmark, illustration and variable fonts in pixels.
// No CDN, installed system fonts or running application are needed.
async function dataUrl(file, type) {
  return 'data:' + type + ';base64,' + (await readFile(file)).toString('base64')
}

async function font(name, style) {
  const sources = []
  for (const subset of ['latin', 'latin-ext']) {
    const file = 'node_modules/@fontsource-variable/' + name + '/files/' + name + '-' + subset + '-wght-' + style + '.woff2'
    const range = subset === 'latin' ? 'U+0000-00FF' : 'U+0100-024F'
    const src = await dataUrl(file, 'font/woff2')
    sources.push('@font-face{font-family:' + name + ';font-style:' + style + ';font-weight:100 900;src:url(' + src + ');unicode-range:' + range + '}')
  }
  return sources.join('')
}

const fonts = (await Promise.all([
  font('cormorant-garamond', 'normal'), font('cormorant-garamond', 'italic'), font('manrope', 'normal'),
])).join('')
const green = await dataUrl('public/images/author-mark-green.svg', 'image/svg+xml')
const white = await dataUrl('public/images/author-mark-white.svg', 'image/svg+xml')
const illustration = await dataUrl('public/images/author-at-work.webp', 'image/webp')
const art = '<img class="art" src="' + illustration + '">'
const brand = (dark = false) => '<div class="brand"><img src="' + (dark ? white : green) + '">' + copy.brand + '</div>'
const heading = '<h1>' + copy.heading + ' <em>' + copy.emphasis + '</em></h1>'
const address = '<div class="domain">znakautora.pl</div>'
const rule = '<div class="rule"><i></i></div>'

const base = `
  *{box-sizing:border-box}
  body{margin:0;color:#064738;background:#f5eedb;font-family:cormorant-garamond}
  main{position:relative;width:100vw;height:100vh;overflow:hidden}
  img{display:block}
  h1{margin:0;font-weight:625;font-size:inherit;line-height:.98;letter-spacing:-.043em}
  em{display:block;font-weight:545}
  .brand,.domain,.rule{display:flex;align-items:center;justify-content:center}
  .brand{gap:.42em;line-height:1;font-weight:710;letter-spacing:-.034em;white-space:nowrap}
  .brand img{width:1.75em}
  .domain{font-family:manrope;font-weight:680;letter-spacing:.035em}
  .rule{gap:16px}
  .rule:before,.rule:after{content:"";height:1.6px;width:62px;background:#a66b27}
  .rule i{width:11px;height:11px;transform:rotate(45deg);background:#a66b27}
  .framed:after{position:absolute;content:"";inset:var(--inset);border:1.5px solid #b9965f}
`

function composition({ format, width, height }) {
  if (format === 'landscape') {
    return {
      markup: '<main class="framed"><section>' + brand() + heading + address + '</section>' + art + '</main>',
      css: `
        main{--inset:22px;display:flex;align-items:center;padding:0 70px}
        section{position:relative;z-index:1}
        .brand{font-size:45px;justify-content:start}
        h1{margin:61px 0 56px;font-size:82px;white-space:nowrap}
        .domain{font-size:27px;justify-content:start;gap:21px}
        .domain:before{content:"";height:2px;width:52px;background:#a66b27}
        .art{position:absolute;right:47px;width:604px;top:97px}
      `,
    }
  }
  if (format !== 'banner') {
    const story = format === 'story'
    return {
      markup: '<main class="framed">' + brand() + rule + heading + art + address + '</main>',
      css: `
        main{--inset:32px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}
        .brand{font-size:${story ? 72 : 54}px}
        .rule{margin:${story ? '65px 0 48px' : '32px 0 22px'}}
        h1{font-size:${story ? 143 : 122}px}
        .art{width:${story ? 897 : 661}px;margin:${story ? '93px 0 80px' : '29px 0 27px'}}
        .domain{font-size:${story ? 48 : 36}px;gap:28px}
        .domain:before,.domain:after{content:"";height:1.5px;width:82px;background:#a66b27}
      `,
    }
  }
  if (height === 250) {
    return {
      markup: '<main class="framed">' + brand() + heading + art + address + '</main>',
      css: `
        main{--inset:5px;text-align:center;display:flex;align-items:center;justify-content:center;flex-direction:column}
        .brand{font-size:18px}
        h1{font-size:32px;margin-top:8px}
        .art{width:139px;margin:6px 0}
        .domain{font-size:13px;color:#764819}
      `,
    }
  }
  const small = width === 468
  return {
    markup: '<main>' + brand(true) + heading + address + '</main>',
    css: `
      main{display:flex;align-items:center;justify-content:space-between;color:#fbf7eb;background:#064738;padding:0 ${small ? 13 : 25}px}
      .brand{font-size:${small ? 17 : 26}px}
      h1{padding-left:${small ? 15 : 30}px;border-left:1px solid #b49b60;font-size:${small ? 22 : 34}px}
      .domain{font-size:${small ? 12 : 17}px;letter-spacing:0;border-bottom:1px solid #dcba74;padding-bottom:3px}
    `,
  }
}

await mkdir('public/promotions', { recursive: true })
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 })
  for (const asset of [...socialGraphics, ...banners]) {
    const { width, height } = asset
    const { css, markup } = composition(asset)
    await page.setViewportSize({ width, height })
    await page.setContent('<!doctype html><html lang="pl"><meta charset="utf-8"><style>' + fonts + base + css + '</style>' + markup + '</html>')
    await page.evaluate(async () => {
      await document.fonts.ready
      await Promise.all([...document.images].map(image => image.decode()))
      const frame = document.querySelector('main')
      if (frame.scrollWidth > frame.clientWidth || frame.scrollHeight > frame.clientHeight) throw Error('Overflow')
    })
    const png = await page.screenshot({ path: 'public' + promotionPath(asset), type: 'png' })
    if (asset.format === 'banner') continue
    const preview = await page.evaluate(async source => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + source
      await image.decode()
      const canvas = document.createElement('canvas')
      const scale = Math.min(780 / image.width, 900 / image.height)
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      const context = canvas.getContext('2d')
      context.imageSmoothingQuality = 'high'
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      return canvas.toDataURL('image/webp', .92).split(',')[1]
    }, png.toString('base64'))
    await writeFile('public' + promotionPath(asset, true), Buffer.from(preview, 'base64'))
  }
} finally {
  await browser.close()
}
