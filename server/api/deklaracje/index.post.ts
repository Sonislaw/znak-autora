import { issueSchema } from '#shared/deklaracje'
import { confirmationText, evaluateProcess, legacyStatement, normalizeSearch, RULES_VERSION, scopeText, statement } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import type { DeclarationRow } from '../../utils/registry'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  if (!registryIsLive(event)) {
    throw createError({ statusCode: 503, message: copy.availability.demoNotice })
  }
  const { work, answers, attempt, replaces, statementVersion } = await readInput(event, issueSchema)
  const decision = evaluateProcess(answers)
  if (decision?.type !== 'pass') {
    throw createError({
      statusCode: 422,
      message: decision?.detail ?? 'Uzupełnij odpowiedzi o procesie powstawania pracy.',
    })
  }

  // Validate the configured canonical address before assigning a public number.
  declarationUrl(event, 'ZA-0000-0000')
  // Requests already prepared by older clients keep their original snapshot and retry key.
  const fingerprintFields = [RULES_VERSION, work, decision.tasks, replaces ?? null, false]
  if (statementVersion !== undefined) fingerprintFields.push(String(statementVersion))
  const fingerprint = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(
    JSON.stringify(fingerprintFields),
  )))
  const { data, error } = await database(event).rpc('publish_declaration', {
    p_owner: user.id,
    p_attempt: attempt,
    p_fingerprint: fingerprint,
    p_work: work,
    p_tasks: decision.tasks,
    p_signature: decision.label,
    p_statement: statementVersion === undefined ? legacyStatement(work, decision.tasks) : statement(work, decision.tasks),
    p_confirmation: confirmationText,
    p_rules_version: RULES_VERSION,
    p_search_text: normalizeSearch([work.name, work.title, work.kind, work.version, scopeText(work), decision.label].join(' ')),
    p_is_demo: false,
    p_replaces: replaces ?? null,
  })
  assertDatabase(error)
  return { entry: publicDeclaration(event, declarationFromRpc(data as DeclarationRow | DeclarationRow[] | null)) }
})
