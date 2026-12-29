import { matchesDescription } from '#shared/description'
import { z } from 'zod'

const submission = declarationSchema.extend({ requestId: z.uuid() }).refine(matchesDescription)

export default defineEventHandler(async (event) => {
  const form = await privateInput(event, submission, 'mail', declarationBodyLimit)
  const seed = newToken()
  const { verify, edit } = publicationLinks(event, seed)
  const result = await registryRpc<{ code: string, send: boolean }>(event, 'za_submit', {
    form, seed, verify: tokenDigest(verify), edit: tokenDigest(edit),
  })
  if (result.send) await sendRegistryMail(event, form.email, result.code, edit, verify)
  setResponseStatus(event, 202)
  return { pending: true }
})
