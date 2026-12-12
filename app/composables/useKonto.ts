export interface AccountSession {
  signedIn: boolean
  enabled: boolean
  registryEnabled: boolean
  email: string | null
  moderator: boolean
}

export function useKonto() {
  return useFetch<AccountSession>('/api/session', { key: 'konto-znak-autora' })
}
