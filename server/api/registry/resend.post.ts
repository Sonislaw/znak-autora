import { z } from 'zod'

const request = z.strictObject({ requestId: z.uuid() })

export default defineEventHandler(async (event) => {
  const input = await privateInput(event, request, 'resend')
  const delivery = await registryRpc<{
    code: string, email: string, seed: string, verify: string, edit: string
  }>(event, 'za_resend', input)
  const { verify, edit } = publicationLinks(event, delivery.seed)
  if (tokenDigest(verify) !== delivery.verify || tokenDigest(edit) !== delivery.edit) {
    throw createError({ statusCode: 503, statusMessage: 'Original links unavailable' })
  }
  await sendRegistryMail(event, delivery.email, delivery.code, edit, verify, true)
  setResponseStatus(event, 202)
  return { pending: true }
})
