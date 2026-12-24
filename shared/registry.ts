export const categories = ['literatura', 'fotografia', 'grafika', 'sztuki-wizualne', 'muzyka', 'film', 'inne'] as const
export const methods = ['human', 'assisted', 'collaboration'] as const
export const pageSize = 12

export type Category = typeof categories[number]
export type Method = typeof methods[number]

export interface Declaration {
  author: string
  title: string
  category: Category
  description: string
  link: string
  method: Method
  code: string
  published_at: string
}

export interface RegistryResults {
  items: Declaration[]
  total: number
}

export function formattedDate(iso: string) {
  return new Intl.DateTimeFormat('pl-PL', { dateStyle: 'long', timeZone: 'Europe/Warsaw' }).format(new Date(iso))
}
