import { emailSchema } from '#shared/deklaracje'

export default defineEventHandler(async (event) => {
  const { email } = await readInput(event, emailSchema)
  const { error } = await sessionClient(event).auth.signInWithOtp({ email })
  if (error) {
    const limited = error.status === 429
    throw createError({
      statusCode: limited ? 429 : 502,
      message: limited ? 'Odczekaj chwilę przed wysłaniem kolejnego kodu.' : 'Nie udało się wysłać kodu. Sprawdź adres i spróbuj ponownie.',
    })
  }
  return { sent: true }
})
