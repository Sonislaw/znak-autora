export interface ServiceAvailability {
  demo: boolean
  examples: boolean
  registry: boolean
  publish: boolean
  signIn: boolean
}

export const unavailableService: ServiceAvailability = {
  demo: false,
  examples: false,
  registry: false,
  publish: false,
  signIn: false,
}

export const availabilityKey = 'dostepnosc-znaku-autora'
