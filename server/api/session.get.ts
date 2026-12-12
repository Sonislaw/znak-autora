export default defineEventHandler(async (event) => {
  if (getQuery(event).view === 'availability') return await serviceAvailability(event)

  const user = await currentUser(event)
  const moderator = user ? await isModerator(event, user.id).catch(() => false) : false
  return {
    enabled: authenticationEnabled(event),
    registryEnabled: databaseEnabled(event),
    signedIn: Boolean(user),
    email: user?.email ?? null,
    moderator,
  }
})
