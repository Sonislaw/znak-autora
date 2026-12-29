import { matchesDescription } from '#shared/description'
import { z } from 'zod'
import { adminFilters } from '#shared/admin'
import { partnerLink } from '#shared/partners'
import { categories } from '#shared/registry'

const code = z.string().regex(codePattern)
const page = z.number().int().min(1).max(1000000).default(1)
const target = { code, revision: z.number().int().positive() }
const fields = declarationSchema.omit({ email: true, consent: true, termsAccepted: true, termsVersion: true }).refine(matchesDescription)
const partnerTarget = { id: z.uuid(), revision: target.revision }
const partnerForm = z.strictObject({
  name: z.string().trim().min(1).max(160).regex(/^[^\r\n]+$/),
  link: z.string().max(2048).transform(partnerLink).pipe(z.string()).default(''),
  description: z.string().trim().max(200).default(''),
  city: z.string().trim().max(100).default(''),
  visible: z.boolean().default(true),
})
const actions = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('adminPartnerList') }),
  z.strictObject({ action: z.literal('adminPartnerCreate'), form: partnerForm }),
  z.strictObject({ action: z.literal('adminPartnerEdit'), ...partnerTarget, form: partnerForm }),
  z.strictObject({ action: z.literal('adminPartnerVisibility'), ...partnerTarget, visible: z.boolean() }),
  z.strictObject({ action: z.literal('adminPartnerDelete'), ...partnerTarget, confirmation: z.string().min(1).max(160) }),
  z.strictObject({ action: z.literal('adminLogin'), email: emailSchema.transform(email => email.toLowerCase()) }),
  z.strictObject({ action: z.literal('adminVerify'), otp: z.string().trim().toUpperCase().regex(/^[A-F0-9]{8}$/) }),
  z.strictObject({ action: z.literal('adminLogout') }),
  z.strictObject({ action: z.literal('adminResume') }),
  z.strictObject({
    action: z.literal('adminList'), page, filter: z.enum(adminFilters).default('all'),
    query: z.string().trim().max(180).default(''), category: z.union([z.enum(categories), z.literal('')]).default(''),
  }),
  z.strictObject({ action: z.literal('adminDetails'), code, page }),
  z.strictObject({ action: z.literal('adminEdit'), ...target, form: fields }),
  z.strictObject({ action: z.literal('adminHide'), ...target }),
  z.strictObject({ action: z.literal('adminRestore'), ...target }),
  z.strictObject({ action: z.literal('adminDelete'), ...target, confirmation: code }),
  z.strictObject({ action: z.literal('adminReview'), code, reportId: z.uuid(), reviewed: z.boolean(), page }),
])

function answerDigest(challenge: string, otp: string) {
  return tokenDigest('za/admin/v1/' + challenge + '/' + otp)
}

export default defineEventHandler(async (event) => {
  const input = await privateInput(event, actions, 'mail', declarationBodyLimit)
  const site = new URL(useRuntimeConfig(event).public.siteUrl)
  if (getHeader(event, 'origin') !== site.origin) {
    throw createError({ statusCode: 403, statusMessage: 'Invalid origin' })
  }
  const secure = site.protocol === 'https:'
  const options = { path: '/', httpOnly: true, secure, sameSite: 'strict' } as const
  const loginCookie = secure ? '__Host-za-login' : 'za-login'
  const sessionCookie = secure ? '__Host-za-admin' : 'za-admin'
  const credential = (name: string) => {
    const value = getCookie(event, name)
    return value && /^[a-f0-9]{64}$/.test(value) ? value : undefined
  }
  const challenge = credential(loginCookie)
  const session = credential(sessionCookie)
  const { action } = input
  const unauthorized = () => createError({ statusCode: 401, statusMessage: 'Authentication required' })

  if (action === 'adminLogin') {
    const nonce = newToken()
    const otp = newToken().slice(0, 8).toUpperCase()
    const result = await registryRpc<{ send: boolean, email?: string }>(event, 'za_admin_auth', {
      action, email: input.email, challenge: tokenDigest(nonce), answer: answerDigest(nonce, otp),
    })
    if (result.send && result.email) {
      const { admin } = useAppConfig().pl
      await deliverRegistryMail(event, {
        email: result.email, subject: admin.mailSubject, reference: tokenDigest('admin/' + nonce),
        text: [admin.mailIntro, otp, admin.mailSafety].join('\n\n'),
        html: '<div lang="pl" style="color:#064738;font:16px/1.6 Arial,sans-serif"><p>' + admin.mailIntro
          + '</p><strong style="font:700 28px monospace;letter-spacing:3px">' + otp + '</strong><p>'
          + admin.mailSafety + '</p></div>',
      })
    }
    // A throttled request must not overwrite a working challenge in this browser.
    if (result.send || !challenge) setCookie(event, loginCookie, nonce, { ...options, maxAge: 600 })
    return { accepted: true }
  }
  if (action === 'adminVerify') {
    if (!challenge) throw unauthorized()
    const fresh = newToken()
    const { verified } = await registryRpc<{ verified: boolean }>(event, 'za_admin_auth', {
      action, challenge: tokenDigest(challenge), answer: answerDigest(challenge, input.otp), session: tokenDigest(fresh),
    })
    if (!verified) throw unauthorized()
    deleteCookie(event, loginCookie, options)
    setCookie(event, sessionCookie, fresh, { ...options, maxAge: 7200 })
    return { verified: true }
  }
  if (action === 'adminLogout') {
    if (session || challenge) {
      await registryRpc(event, 'za_admin_auth', {
        action, session: session && tokenDigest(session), challenge: challenge && tokenDigest(challenge),
      })
    }
    deleteCookie(event, sessionCookie, options)
    deleteCookie(event, loginCookie, options)
    return { signedOut: true }
  }
  if (action === 'adminResume') {
    if (!session) return { challenge: Boolean(challenge) }
    return registryRpc(event, 'za_admin', { action: 'adminList', session: tokenDigest(session) })
  }
  if (!session) throw unauthorized()
  const rpc = action.startsWith('adminPartner') ? 'za_admin_partners' : 'za_admin'
  return registryRpc(event, rpc, { ...input, session: tokenDigest(session) })
})
