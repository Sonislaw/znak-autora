export default defineEventHandler(async (event) => {
  const { error } = await sessionClient(event).auth.signOut({ scope: 'local' })
  if (error) throw createError({ statusCode: 502, message: 'Nie udało się zakończyć sesji. Spróbuj ponownie.' })
  return { signedIn: false }
})
