import { reasonSchema } from '#shared/deklaracje'
import type { DeclarationRow } from '../../../utils/registry'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const number = readNumber(event)
  const { reason } = await readInput(event, reasonSchema)
  const { data, error } = await database(event).rpc('withdraw_declaration', {
    p_number: number,
    p_owner: user.id,
    p_reason: reason,
    p_is_demo: !registryIsLive(event),
  })
  assertDatabase(error)
  return { entry: publicDeclaration(event, declarationFromRpc(data as DeclarationRow | DeclarationRow[] | null)) }
})
