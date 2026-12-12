import { availabilityKey, unavailableService } from '#shared/dostepnosc'
import type { ServiceAvailability } from '#shared/dostepnosc'
import copy from '#shared/teksty-pl.json' with { type: 'json' }

export function useDostepnosc() {
  const { data } = useNuxtData<ServiceAvailability>(availabilityKey)
  const availability = computed(() => data.value ?? unavailableService)
  const createLabel = computed(() => availability.value.publish ? copy.availability.liveCta : copy.availability.demoCta)
  return { availability, createLabel, retryAvailability: () => refreshNuxtData(availabilityKey) }
}
