export function errorMessage(error: unknown, fallback: string) {
  const result = error as { data?: { message?: string, statusMessage?: string } } | undefined
  return result?.data?.message || result?.data?.statusMessage || fallback
}

export function saveUnconfirmed(error: unknown) {
  const { status, statusCode } = (error ?? {}) as { status?: number, statusCode?: number }
  const code = statusCode ?? status
  return code === undefined || code >= 500
}
