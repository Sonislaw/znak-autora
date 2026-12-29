import { matchesDescription } from '#shared/description'
import { z } from 'zod'
import type { EditableDeclaration } from '#shared/registry'

const token = z.string().regex(/^[a-f0-9]{64}$/)
const code = z.string().trim().toUpperCase().regex(codePattern)
const actions = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('confirm'), purpose: z.literal('activate'), token }),
  z.strictObject({ action: z.literal('open'), token }),
  z.strictObject({ action: z.literal('save'), token, form: declarationSchema.omit({ email: true }).refine(matchesDescription) }),
  z.strictObject({ action: z.literal('delete'), token, code }),
])

export default defineEventHandler(async (event) => {
  const input = await privateInput(event, actions, 'mail', declarationBodyLimit)
  const digest = tokenDigest(input.token)
  if (input.action === 'confirm') {
    return registryRpc<{ code: string }>(event, 'za_confirm', { digest, purpose: input.purpose })
  }
  if (input.action === 'open') {
    const entry = await registryRpc<EditableDeclaration & { hidden?: boolean }>(event, 'za_open', { digest })
    return { entry }
  }
  if (input.action === 'delete') {
    return registryRpc<{ deleted: boolean }>(event, 'za_delete', { digest, code: input.code })
  }
  return registryRpc<{ code: string, hidden?: boolean }>(event, 'za_save', { digest, form: input.form })
})
