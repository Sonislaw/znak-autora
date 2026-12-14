import catalog from './profiles.pl.json' with { type: 'json' }
import type { TaskId, Work } from './zasady'

export const FORM_SCHEMA_VERSION = 2 as const
export const PROFILE_VERSION = '1.0' as const

export type ProfileId = keyof typeof catalog

interface BaseField {
  id: string
  label: string
  when?: { field: string, value: string }
  required?: boolean
  range?: boolean
}

export type DetailField = BaseField & (
  | { type: 'select', options: { id: string, label: string }[] }
  | { type: 'text' | 'isbn' | 'publicUrl', limit: number, hint: string }
)

export interface ProfilePart {
  id: string
  label: string
}

export interface ProfileCheck {
  id: string
  label: string
  parts: string[] | '*'
  variants?: { parts: string[], label: string }[]
}

export interface WorkProfile {
  kind: Work['kind']
  examples: string
  title: string
  titleHint: string
  version: string
  versionHint: string
  fields: DetailField[]
  parts: ProfilePart[]
  checks: ProfileCheck[]
  tasks: TaskId[]
  scopeHelp: string
  processHelp: string
  example: {
    name: string
    title: string
    version: string
    details: Record<string, string>
    included: string[]
    excluded: string[]
  }
}

export const profiles = catalog as Record<ProfileId, WorkProfile>
export const profileIds = Object.keys(profiles) as [ProfileId, ...ProfileId[]]
export const profileByKind = new Map(profileIds.map(id => [profiles[id].kind, id]))
export const newProfileIds: readonly ProfileId[] = ['code', 'text', 'book', 'illustration', 'photo', 'graphic']
export const newWorkKinds = newProfileIds.map(id => profiles[id].kind)

export function isVisibleField(field: DetailField, values: Record<string, string>) {
  return !field.when || values[field.when.field] === field.when.value
}
