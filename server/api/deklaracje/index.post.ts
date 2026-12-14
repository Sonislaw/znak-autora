import { formIssueSchema, issueSchema } from '#shared/deklaracje'
import { evaluateScope, processGroups, publicScope } from '#shared/formularz'
import { newWorkKinds } from '#shared/profiles'
import { confirmationText, evaluateProcess, legacyStatement, normalizeSearch, RULES_VERSION, scopeText, statement } from '#shared/zasady'
import copy from '#shared/teksty-pl.json' with { type: 'json' }
import type { DeclarationRow } from '../../utils/registry'

export default defineEventHandler(async (event) => {
  const user = await requireUser(event)
  if (!registryIsLive(event)) {
    throw createError({ statusCode: 503, message: copy.availability.demoNotice })
  }
  const body = await readJson(event)
  const input = body && typeof body === 'object' && 'form' in body
    ? parseInput(formIssueSchema, body)
    : parseInput(issueSchema, body)
  const modern = 'form' in input ? evaluateScope(processGroups(input.form), input.answers) : undefined
  const decision = 'form' in input ? modern?.decision : evaluateProcess(input.answers)
  if (decision?.type !== 'pass') {
    throw createError({
      statusCode: 422,
      message: decision?.detail ?? 'Uzupełnij odpowiedzi o procesie powstawania pracy.',
      ...(modern?.attention ? { data: { group: modern.attention.group.id } } : {}),
    })
  }

  const { attempt, replaces } = input
  const modernWork = 'form' in input ? publicScope(input.form, modern!) : undefined
  const work = 'work' in input ? input.work : modernWork!
  const subject = modernWork?.snapshot.subject
  const searchableScope = subject ? [subject.label, subject.outside, work.scope, work.exclude] : [scopeText(work)]
  const statementVersion = 'form' in input ? 'profiled' : input.statementVersion

  // Validate the configured canonical address before assigning a public number.
  declarationUrl(event, 'ZA-0000-0000')
  // Requests already prepared by older clients keep their original snapshot and retry key.
  const fingerprintFields = [RULES_VERSION, work, decision.tasks, replaces ?? null, false]
  if (statementVersion !== undefined) fingerprintFields.push(String(statementVersion))
  const fingerprint = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(
    JSON.stringify(fingerprintFields),
  )))
  const registry = database(event)
  if (!newWorkKinds.includes(work.kind)) {
    const ownedEntries = () => registry.from('declarations').select('number').eq('owner_id', user.id).eq('is_demo', false)
    const retry = await ownedEntries().eq('attempt', attempt).eq('fingerprint', fingerprint).maybeSingle()
    assertDatabase(retry.error)
    if (!retry.data) {
      const previous = replaces ? await ownedEntries().eq('number', replaces).eq('kind', work.kind).maybeSingle() : undefined
      assertDatabase(previous?.error ?? null)
      if (!previous?.data) throw createError({ statusCode: 422, message: copy.validation.kindUnavailable })
    }
  }
  const { data, error } = await registry.rpc('publish_declaration', {
    p_owner: user.id,
    p_attempt: attempt,
    p_fingerprint: fingerprint,
    p_work: work,
    p_tasks: decision.tasks,
    p_signature: decision.label,
    p_statement: statementVersion === undefined ? legacyStatement(work, decision.tasks) : statement(work, decision.tasks),
    p_confirmation: confirmationText,
    p_rules_version: RULES_VERSION,
    p_search_text: normalizeSearch([work.name, work.title, work.kind, work.version, ...searchableScope, decision.label]
      .filter(Boolean).join(' ')),
    p_is_demo: false,
    p_replaces: replaces ?? null,
  })
  assertDatabase(error)
  return { entry: publicDeclaration(event, declarationFromRpc(data as DeclarationRow | DeclarationRow[] | null)) }
})
