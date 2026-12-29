import type { Declaration } from './registry'

export const adminFilters = ['all', 'published', 'pending', 'hidden', 'reported'] as const
export type AdminFilter = typeof adminFilters[number]

export interface AdminRow extends Pick<Declaration, 'code' | 'title' | 'author' | 'category'> {
  status: 'pending' | 'published' | 'hidden'
  submitted_at: string
  published_at: string | null
  open_reports: number
  mark_views: number
}

export interface AdminListing {
  expiresAt: string
  items: AdminRow[]
  counts: Record<AdminFilter, number>
  total: number
}

export type AdminFields = Pick<Declaration, 'author' | 'title' | 'category' | 'link' | 'description' | 'descriptionDoc' | 'method'>

export interface AdminEntry extends AdminRow, AdminFields {
  revision: number
  email: string
  hidden_at: string | null
  reportCount: number
  reports: {
    id: string
    received_at: string
    name: string
    email: string
    details: string
    reviewed_at: string | null
  }[]
}
