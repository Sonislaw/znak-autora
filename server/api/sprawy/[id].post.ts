import { z } from 'zod'
import { reportActionSchema } from '#shared/deklaracje'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  const id = parseInput(z.uuid(), getRouterParam(event, 'id'))
  const { action, reason, attempt } = await readInput(event, reportActionSchema)
  const { data, error } = await database(event).rpc('act_on_report', {
    p_report: id,
    p_actor: user.id,
    p_attempt: attempt,
    p_action: action,
    p_reason: reason,
    p_is_demo: !registryIsLive(event),
  })
  assertDatabase(error)
  return { status: data }
})
