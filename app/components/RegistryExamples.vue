<script setup lang="ts">
import type { examples } from '#shared/registry'

const props = defineProps<{ items: typeof examples }>()
const { pl } = useAppConfig()
const listing = pl.listing
const multiple = computed(() => props.items.length > 1)
const track = useTemplateRef('track')
const first = ref(0)
const visible = ref(3)
let stride = 0
let observer: ResizeObserver | undefined

function updatePosition() {
  if (!track.value || !stride) return
  const index = Math.round(track.value.scrollLeft / stride)
  first.value = Math.max(0, Math.min(index, props.items.length - visible.value))
}

function measure() {
  const element = track.value
  if (!element) return
  const [a, b] = element.querySelectorAll('article')
  if (!a || !b) return
  // Use the rendered card spacing so buttons and native swipes share the same stops.
  stride = b.getBoundingClientRect().left - a.getBoundingClientRect().left
  if (!stride) return
  visible.value = Math.round(element.clientWidth / stride)
  updatePosition()
}

function move(direction: number) {
  const target = first.value + direction * visible.value
  track.value?.scrollTo({ left: target * stride })
}

onMounted(() => {
  if (!track.value || !multiple.value) return
  measure()
  observer = new ResizeObserver(measure)
  observer.observe(track.value)
})
onBeforeUnmount(() => observer?.disconnect())
</script>

<template>
  <section class="examples" aria-labelledby="example-title" @keydown.left.prevent="move(-1)" @keydown.right.prevent="move(1)">
    <div class="example-heading">
      <h2 id="example-title">{{ multiple ? listing.examplesTitle : listing.exampleTitle }}</h2>
      <p>{{ multiple ? listing.examplesLead : listing.exampleLead }}</p>
    </div>
    <div
      id="example-track" ref="track" class="example-grid" :class="{ 'example-slider': multiple }"
      :tabindex="multiple ? 0 : undefined" role="group" aria-labelledby="example-title" @scroll.passive="updatePosition"
    >
      <article v-for="example in items" :key="example.category">
        <div class="example-label">
          <span>{{ listing.example }}</span>
          <strong class="example-category">{{ pl.fields[example.category] }}</strong>
        </div>
        <h3>{{ example.title }}</h3>
        <p class="fine">{{ example.author }}</p>
        <p class="example-story">{{ example.description }}</p>
        <p class="example-method">{{ pl.methods[example.method].title }}</p>
      </article>
    </div>
    <div v-if="multiple" class="example-controls">
      <button
        type="button" aria-controls="example-track" :aria-label="listing.previousExamples"
        :disabled="first === 0" @click="move(-1)"
      >
        <UIcon name="i-lucide-arrow-left" />
      </button>
      <span aria-live="polite" aria-atomic="true">
        {{ first + 1 }}<template v-if="visible > 1">–{{ first + visible }}</template> {{ listing.of }} {{ items.length }}
      </span>
      <button
        type="button" aria-controls="example-track" :aria-label="listing.nextExamples"
        :disabled="first + visible >= items.length" @click="move(1)"
      >
        <UIcon name="i-lucide-arrow-right" />
      </button>
    </div>
  </section>
</template>
