import type { Partner } from '#shared/partners'

export default defineEventHandler(event => registryRpc<{ items: Partner[] }>(event, 'za_partners', {}))
