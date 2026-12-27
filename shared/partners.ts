import { isValidWorkLink } from './registry'

export interface Partner {
  name: string
  link: string
  description: string
  city: string
}

export interface PartnerForm extends Partner {
  visible: boolean
}

export interface AdminPartner extends PartnerForm {
  id: string
  revision: number
  created_at: string
}

export type PartnerAction =
  | { action: 'adminPartnerList' }
  | { action: 'adminPartnerCreate', form: PartnerForm }
  | (Pick<AdminPartner, 'id' | 'revision'> & (
    { action: 'adminPartnerEdit', form: PartnerForm }
    | { action: 'adminPartnerVisibility', visible: boolean }
    | { action: 'adminPartnerDelete', confirmation: string }
  ))

export function partnerLink(raw: string) {
  const value = raw.trim()
  if (!value) return ''
  const address = /^https?:\/\//i.test(value) ? value : 'https://' + value
  if (!isValidWorkLink(address)) return null
  const url = new URL(address)
  return url.hostname.includes('.') && !url.hostname.endsWith('.') ? url.href : null
}
