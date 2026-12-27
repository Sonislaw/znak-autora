<script setup lang="ts">
import { partnerLink } from '#shared/partners'
import type { AdminPartner, PartnerAction, PartnerForm } from '#shared/partners'
import { formattedDate } from '#shared/registry'

const props = defineProps<{ items: AdminPartner[], busy: boolean }>()
const emit = defineEmits<{ change: [change: PartnerAction] }>()
const { pl } = useAppConfig()
const t = pl.partners.admin
const editing = shallowRef<AdminPartner>()
const draft = ref<PartnerForm>()
const removing = ref('')
const confirmation = ref('')
const invalidLink = computed(() => draft.value && partnerLink(draft.value.link) === null)

function reset() {
  draft.value = undefined
  editing.value = undefined
  removing.value = confirmation.value = ''
}

// Keep edits intact on a validation error. Only a successful response replaces the list.
watch(() => props.items, reset)

function edit(item?: AdminPartner) {
  reset()
  editing.value = item
  draft.value = {
    name: item?.name ?? '', link: item?.link ?? '', description: item?.description ?? '',
    city: item?.city ?? '', visible: item?.visible ?? true,
  }
  window.scrollTo(0, 0)
}

function save() {
  const form = draft.value
  if (!form?.name.trim() || invalidLink.value || props.busy) return
  const item = editing.value
  if (!item) emit('change', { action: 'adminPartnerCreate', form })
  else emit('change', { action: 'adminPartnerEdit', id: item.id, revision: item.revision, form })
}

function remove(item: AdminPartner) {
  if (props.busy || item.id !== removing.value || confirmation.value !== item.name) return
  emit('change', { action: 'adminPartnerDelete', id: item.id, revision: item.revision, confirmation: confirmation.value })
}
</script>

<template>
  <section class="admin-partners">
    <div class="heading">
      <h1>{{ draft ? (editing ? t.edit : t.add) : pl.partners.title }}</h1>
      <button v-if="!draft" type="button" class="button" :disabled="busy || !!removing" @click="edit()">
        <UIcon name="i-lucide-plus" /> {{ t.add }}
      </button>
    </div>
    <form v-if="draft" class="editor" method="post" @submit.prevent="save">
      <fieldset :disabled="busy">
        <div class="field">
          <label for="partner-name">{{ t.name }}</label>
          <input id="partner-name" v-model="draft.name" maxlength="160" required autocomplete="off">
        </div>
        <div class="field">
          <label for="partner-link">{{ t.link }} <span>({{ pl.form.optional }})</span></label>
          <input id="partner-link" v-model.trim="draft.link" inputmode="url" autocomplete="off" placeholder="https://" maxlength="2048" :aria-invalid="invalidLink">
          <small v-if="invalidLink" class="error">{{ pl.form.invalidLink }}</small>
        </div>
        <div class="field">
          <label for="partner-description">{{ t.description }} <span>({{ pl.form.optional }})</span></label>
          <textarea id="partner-description" v-model="draft.description" rows="3" maxlength="200" aria-describedby="partner-counter" />
          <small id="partner-counter">{{ draft.description.length }} / 200 {{ pl.form.characters }}</small>
        </div>
        <div class="field">
          <label for="partner-city">{{ t.city }} <span>({{ pl.form.optional }})</span></label>
          <input id="partner-city" v-model="draft.city" maxlength="100" autocomplete="off">
        </div>
        <label class="publish"><input v-model="draft.visible" type="checkbox"> {{ t.publish }}</label>
        <div class="controls">
          <button type="submit" class="button" :disabled="!draft.name.trim() || invalidLink">{{ editing ? pl.owner.save : t.add }}</button>
          <button type="button" class="text-link" @click="reset">{{ pl.owner.cancel }}</button>
        </div>
      </fieldset>
    </form>
    <template v-else>
      <p class="fine">{{ t.order }}</p>
      <div class="tools">
        <a class="text-link" href="/partnerzy" target="_blank" rel="noopener">{{ t.view }} <UIcon name="i-lucide-arrow-up-right" /></a>
        <button type="button" class="text-link" :disabled="busy" @click="emit('change', { action: 'adminPartnerList' })">
          <UIcon name="i-lucide-refresh-cw" /> {{ t.reload }}
        </button>
      </div>
      <p v-if="!items.length" class="blank">{{ t.empty }}</p>
      <article v-for="partner in items" :key="partner.id" class="partner-row">
        <div>
          <h2>{{ partner.name }}</h2>
          <a v-if="partner.link" class="text-link website" :href="partner.link" rel="noopener noreferrer" target="_blank">
            {{ partner.link }} <UIcon name="i-lucide-arrow-up-right" />
          </a>
          <p v-if="partner.description" class="description">{{ partner.description }}</p>
          <p v-if="partner.city" class="location"><UIcon name="i-lucide-map-pin" /> {{ partner.city }}</p>
        </div>
        <div class="meta">
          <span class="badge" :class="{ concealed: !partner.visible }">{{ partner.visible ? t.visible : t.hidden }}</span>
          <small>{{ t.date }} · {{ formattedDate(partner.created_at) }}</small>
        </div>
        <div v-if="removing !== partner.id" class="controls">
          <button type="button" class="button secondary compact" :disabled="busy || !!removing" @click="edit(partner)">
            <UIcon name="i-lucide-pencil" /> {{ t.edit }}
          </button>
          <button type="button" class="text-link" :disabled="busy || !!removing"
            @click="emit('change', { action: 'adminPartnerVisibility', id: partner.id, revision: partner.revision, visible: !partner.visible })">
            <UIcon :name="partner.visible ? 'i-lucide-eye-off' : 'i-lucide-eye'" /> {{ partner.visible ? t.hide : t.show }}
          </button>
          <button type="button" class="text-link remove" :disabled="busy || !!removing" @click="removing = partner.id; confirmation = ''">{{ t.remove }}</button>
        </div>
        <form v-else class="removal-form" method="post" @submit.prevent="remove(partner)">
          <div class="field">
            <label for="partner-confirm">{{ t.confirmation }} <strong>{{ partner.name }}</strong></label>
            <input id="partner-confirm" v-model="confirmation" maxlength="160" autocomplete="off" :disabled="busy" required>
          </div>
          <div class="controls">
            <button type="submit" class="button compact delete" :disabled="busy || confirmation !== partner.name">{{ pl.owner.deleteNow }}</button>
            <button type="button" class="text-link" :disabled="busy" @click="reset">{{ pl.owner.cancel }}</button>
          </div>
        </form>
      </article>
    </template>
  </section>
</template>

<style scoped>
.heading, .controls, .tools, .publish {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem 1.5rem;
}

.heading, .tools {
  justify-content: space-between;
}

.tools {
  margin-block: 1.4rem;
  font-size: .94rem;
}

.fine {
  margin-top: .8rem;
}

.editor, .blank, .partner-row {
  border-radius: 1rem;
  border: 1px solid var(--line);
  padding: clamp(1.2rem, 3vw, 2rem);
  background: var(--light);
}

.editor {
  max-width: 46rem;
  margin-top: 2rem;
}

.editor fieldset {
  min-width: 0;
  padding: 0;
  border: 0;
}

.field :is(input, textarea) {
  background: #fffdf6;
}

.publish {
  margin-block: 1.6rem;
  flex-wrap: nowrap;
  gap: .75rem;
  cursor: pointer;
}

.publish input {
  flex: none;
  width: 1.25rem;
  height: 1.25rem;
  accent-color: var(--pine);
}

.blank {
  text-align: center;
}

.partner-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 1.25rem 2rem;
  margin-top: 1rem;
}

.partner-row h2 {
  font-size: clamp(1.9rem, 3.2vw, 2.5rem);
}

.website, .location {
  font-size: .94rem;
}

.website {
  display: inline-block;
  margin-top: .5rem;
}

.description, .location {
  margin-top: .8rem;
}

.description, .field strong {
  white-space: pre-wrap;
}

.meta {
  display: grid;
  align-content: start;
  justify-items: end;
  gap: .6rem;
}

.badge {
  padding: .2rem .75rem;
  background: #e4ecdb;
  color: var(--pine);
  font-size: .875rem;
  font-weight: 700;
  border-radius: 2rem;
}

.concealed {
  background: #efe5dc;
  color: #763c25;
}

.partner-row > .controls, .removal-form {
  grid-column: 1 / -1;
  padding-top: 1.25rem;
  border-top: 1px solid var(--line);
}

.removal-form > .controls {
  margin-top: 1.2rem;
}

.remove {
  color: #883828;
  margin-left: auto;
}

.delete {
  border-color: #883828;
  background: #883828;
}

@media (width <= 44rem) {
  .partner-row {
    grid-template-columns: minmax(0, 1fr);
  }

  .meta {
    justify-items: start;
  }

  .remove {
    margin-left: 0;
  }
}
</style>
