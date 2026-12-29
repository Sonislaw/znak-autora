import { declarationMark } from '../../../lib/mark-image'
import { socialImage } from '../../../lib/social-image'

export default defineEventHandler(async (event) => {
  assertMethod(event, 'GET', true)
  const entry = await findDeclaration(event)
  const { siteUrl } = useRuntimeConfig(event).public
  const mark = await declarationMark(entry.code, siteUrl)
  const image = await socialImage(entry.title, entry.author, mark)
  setHeader(event, 'Content-Type', 'image/png')
  setHeader(event, 'Content-Length', image.byteLength)
  setHeader(event, 'Cache-Control', 'no-cache')
  return image
})
