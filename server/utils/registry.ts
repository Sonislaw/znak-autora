import type { H3Event } from 'h3'
import type { Declaration, DeclarationStatus } from '#shared/deklaracje'
import { publicScopeSchema } from '#shared/formularz'
import type { TaskId, Work } from '#shared/zasady'

export interface DeclarationRow {
  number: string
  creator_name: string
  title: string
  kind: Work['kind']
  work_version: string
  extent: Work['extent']
  scope: string
  excluded: string
  tasks: TaskId[]
  signature: string
  statement: string
  confirmation: string
  rules_version: string
  issued_at: string
  status: DeclarationStatus
  is_demo: boolean
  scope_snapshot?: unknown
}

export const registryColumns = 'number, creator_name, title, kind, work_version, extent, scope, excluded, tasks, signature, statement, confirmation, rules_version, issued_at, status, is_demo, scope_snapshot'

export function declarationFromRpc(value: DeclarationRow | DeclarationRow[] | null) {
  const row = Array.isArray(value) ? value[0] : value
  if (!row?.number) throw createError({ statusCode: 502, message: 'Rejestr nie zwrócił deklaracji. Spróbuj ponownie.' })
  return row
}

const publicOrigin = 'https://znakautora.pl'

export function declarationUrl(event: H3Event, number: string) {
  const live = registryIsLive(event)
  let origin = getRequestURL(event).origin
  if (live) {
    const { siteUrl } = serviceSettings(event)
    let url: URL
    try {
      url = new URL(siteUrl)
    } catch {
      throw createError({ statusCode: 503, message: 'Rejestr wymaga adresu publicznego w domenie znakautora.pl.' })
    }
    if (url.origin !== publicOrigin || url.username || url.password) {
      throw createError({ statusCode: 503, message: 'Rejestr wymaga adresu HTTPS w domenie znakautora.pl.' })
    }
    origin = url.origin
  }
  return new URL(`/d/${number}`, origin).href
}

export function publicDeclaration(event: H3Event, row: DeclarationRow, replacement: string | null = null): Declaration {
  const snapshot = row.scope_snapshot == null ? undefined : publicScopeSchema.safeParse(row.scope_snapshot)
  if (snapshot && !snapshot.success) {
    throw createError({ statusCode: 502, message: 'Rejestr nie zwrócił pełnego zakresu deklaracji. Spróbuj ponownie.' })
  }
  return {
    name: row.creator_name,
    title: row.title,
    kind: row.kind,
    version: row.work_version,
    extent: row.extent,
    scope: row.scope,
    exclude: row.excluded,
    number: row.number,
    tasks: row.tasks,
    signature: row.signature,
    statement: row.statement,
    confirmation: row.confirmation,
    rulesVersion: row.rules_version,
    issuedAt: row.issued_at,
    status: row.status,
    replacement,
    demo: row.is_demo,
    ...(snapshot ? { snapshot: snapshot.data } : {}),
    url: new URL(`/d/${row.number}`, row.is_demo ? getRequestURL(event).origin : publicOrigin).href,
  }
}

export function hex(bytes: ArrayBuffer) {
  return Array.from(new Uint8Array(bytes), value => value.toString(16).padStart(2, '0')).join('')
}
