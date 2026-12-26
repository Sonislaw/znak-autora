import { z } from 'zod'

const report = z.strictObject({
  requestId: z.uuid(),
  code: z.string().trim().toUpperCase().regex(codePattern),
  name: z.string().trim().max(150).default(''),
  email: z.union([z.literal(''), emailSchema]).default(''),
  details: z.string().trim().min(5).max(3000),
  goodFaith: z.literal(true),
  website: z.literal('').optional(),
})

export default defineEventHandler(async (event) => {
  const { requestId, code, name, email, details, goodFaith } = await privateInput(event, report, 'report')
  const result = await registryRpc<{ id: string, notify: boolean }>(event, 'za_report', {
    requestId, code, name, email, details, goodFaith,
  })
  // The private database record is the receipt. Notification failure must
  // never turn a stored report into a second submission.
  if (result.notify) {
    const delivery = notifyRegistryOperator(event, code, result.id).catch(() => {
      console.error('Report notification unavailable')
    })
    const ctx = event.context.cloudflare?.context
    if (ctx?.waitUntil) ctx.waitUntil(delivery)
    else await delivery
  }
  setResponseStatus(event, 201)
  return { id: result.id }
})
