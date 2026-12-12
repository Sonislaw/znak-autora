import { codeSchema } from '#shared/deklaracje'

export default defineEventHandler(async (event) => {
  const { email, code } = await readInput(event, codeSchema)
  const { error } = await sessionClient(event).auth.verifyOtp({ email, token: code, type: 'email' })
  if (error) {
    throw createError({
      statusCode: error.status === 429 ? 429 : 400,
      message: 'Kod jest nieprawidłowy lub wygasł. Sprawdź wiadomość albo poproś o nowy kod.',
    })
  }
  return { signedIn: true }
})
