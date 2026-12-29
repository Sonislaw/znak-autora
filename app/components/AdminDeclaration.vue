<script setup lang="ts">
import type { AdminEntry, AdminFields } from '#shared/admin'
import { categories, formattedDate, isValidWorkLink, methods, pageSize } from '#shared/registry'

const props = defineProps<{ entry: AdminEntry, busy: boolean, reportPage: number }>()
const emit = defineEmits<{
  change: [change: { action: string, [key: string]: unknown }]
  page: [page: number]
}>()
const { pl } = useAppConfig()
const t = pl.admin
const editing = ref(false)
const removing = ref(false)
const confirmation = ref('')
const draft = ref<AdminFields>()
const reportPages = computed(() => Math.ceil(props.entry.reportCount / pageSize))
const linkValid = computed(() => !draft.value || isValidWorkLink(draft.value.link))

function edit() {
  const { title, author, category, method, description, descriptionDoc, link } = props.entry
  draft.value = { title, author, category, method, description, descriptionDoc, link }
  editing.value = true
}

function save() {
  if (linkValid.value && draft.value && !props.busy) emit('change', { action: 'adminEdit', form: draft.value })
}

function remove() {
  if (removing.value && confirmation.value === props.entry.code && !props.busy) {
    emit('change', { action: 'adminDelete', confirmation: confirmation.value })
  }
}
</script>

<template>
  <article class="entry-admin">
    <p class="eyebrow">{{ entry.code }}</p>
    <h1>{{ entry.title }}</h1>
    <div class="columns-admin">
      <div>
        <section class="pane">
          <h2>{{ editing ? pl.owner.edit : t.details }}</h2>
          <form v-if="editing && draft" method="post" @submit.prevent="save">
            <fieldset :disabled="busy">
              <div class="field">
                <label for="entry-title">{{ pl.form.title }}</label>
                <input id="entry-title" v-model.trim="draft.title" required maxlength="180">
              </div>
              <div class="field">
                <label for="entry-author">{{ pl.form.author }}</label>
                <input id="entry-author" v-model.trim="draft.author" required maxlength="120">
              </div>
              <div class="field">
                <label for="entry-category">{{ pl.form.category }}</label>
                <div class="select-wrap">
                  <select id="entry-category" v-model="draft.category">
                    <option v-for="key in categories" :key="key" :value="key">{{ pl.fields[key] }}</option>
                  </select>
                  <UIcon name="i-lucide-chevron-down" />
                </div>
              </div>
              <div class="field">
                <label for="entry-method">{{ t.method }}</label>
                <div class="select-wrap">
                  <select id="entry-method" v-model="draft.method">
                    <option v-for="method in methods" :key="method" :value="method">{{ pl.methods[method].title }}</option>
                  </select>
                  <UIcon name="i-lucide-chevron-down" />
                </div>
              </div>
              <div class="field description-field">
                <LazyDescriptionEditor
                  v-model="draft.description" v-model:doc="draft.descriptionDoc"
                  field-id="entry-description" :label="t.description" :disabled="busy"
                />
              </div>
              <div class="field">
                <label for="entry-link">{{ pl.form.link }}</label>
                <input id="entry-link" v-model.trim="draft.link" type="url" maxlength="2048" placeholder="https://" :aria-invalid="!linkValid">
                <small v-if="!linkValid" class="error">{{ t.badData }}</small>
              </div>
              <div class="controls">
                <button type="submit" class="button compact" :disabled="!linkValid || !draft.title || !draft.author">{{ pl.owner.save }}</button>
                <button type="button" class="text-link" @click="editing = false">{{ pl.owner.cancel }}</button>
              </div>
            </fieldset>
          </form>
          <template v-else>
            <dl>
              <dt>{{ pl.form.authorGroup }}</dt><dd>{{ entry.author }}</dd>
              <dt>{{ pl.form.category }}</dt><dd>{{ pl.fields[entry.category] }}</dd>
              <dt>{{ t.markViews }}</dt><dd class="mark-views">{{ entry.mark_views }}</dd>
              <dt>{{ t.method }}</dt><dd>{{ pl.methods[entry.method].title }}</dd>
              <dt>{{ t.description }}</dt>
              <dd>
                <WorkDescription v-if="entry.description" :text="entry.description" :doc="entry.descriptionDoc" />
                <template v-else>{{ t.noDescription }}</template>
              </dd>
              <template v-if="entry.link">
                <dt>{{ pl.form.link }}</dt>
                <dd><a class="text-link" :href="entry.link" target="_blank" rel="noopener noreferrer nofollow">{{ entry.link }}</a></dd>
              </template>
            </dl>
            <div v-if="entry.status !== 'pending'" class="controls">
              <button type="button" class="button compact" :disabled="busy || removing" @click="edit">
                <UIcon name="i-lucide-pencil" /> {{ pl.owner.edit }}
              </button>
              <a v-if="entry.status === 'published'" class="text-link" :href="'/d/' + entry.code" target="_blank" rel="noopener">
                {{ pl.owner.savedPage }} <UIcon name="i-lucide-arrow-up-right" />
              </a>
            </div>
          </template>
        </section>

        <section v-if="entry.reportCount" class="pane">
          <h2>{{ t.reports }} ({{ entry.reportCount }})</h2>
          <article v-for="report in entry.reports" :key="report.id" class="complaint">
            <strong>{{ report.reviewed_at ? t.reviewed : t.open }} · {{ formattedDate(report.received_at) }}</strong>
            <small>{{ report.id }}</small>
            <p class="prose">{{ report.details }}</p>
            <p v-if="report.name">{{ report.name }}</p>
            <a v-if="report.email" class="text-link" :href="'mailto:' + report.email">{{ report.email }}</a>
            <div class="controls">
              <button type="button" class="button compact secondary" :disabled="busy || removing || editing"
                @click="emit('change', { action: 'adminReview', reportId: report.id, reviewed: !report.reviewed_at })">
                {{ report.reviewed_at ? t.reopen : t.review }}
              </button>
            </div>
          </article>
          <nav v-if="reportPages > 1" class="pages" :aria-label="t.reports">
            <button type="button" class="text-link" :disabled="busy || reportPage <= 1" @click="emit('page', reportPage - 1)">{{ pl.listing.previous }}</button>
            {{ reportPage }} {{ pl.listing.of }} {{ reportPages }}
            <button type="button" class="text-link" :disabled="busy || reportPage >= reportPages" @click="emit('page', reportPage + 1)">{{ pl.listing.next }}</button>
          </nav>
        </section>
      </div>
      <aside>
        <section class="pane">
          <h2>{{ t.visibility }}</h2>
          <p class="state">{{ t.states[entry.status] }}</p>
          <dl>
            <dt>{{ t.ownerEmail }}</dt><dd><a class="text-link" :href="'mailto:' + entry.email">{{ entry.email }}</a></dd>
            <dt>{{ t.submitted }}</dt><dd>{{ formattedDate(entry.submitted_at) }}</dd>
            <template v-if="entry.published_at"><dt>{{ pl.entry.date }}</dt><dd>{{ formattedDate(entry.published_at) }}</dd></template>
            <template v-if="entry.hidden_at"><dt>{{ t.hiddenDate }}</dt><dd>{{ formattedDate(entry.hidden_at) }}</dd></template>
          </dl>
          <p v-if="entry.status === 'pending'" class="fine">{{ t.pendingHint }}</p>
          <template v-else>
            <p class="fine">{{ entry.status === 'published' ? t.hideHint : t.restoreHint }}</p>
            <button type="button" class="button secondary compact" :disabled="busy || editing || removing"
              @click="emit('change', { action: entry.status === 'published' ? 'adminHide' : 'adminRestore' })">
              <UIcon :name="entry.status === 'published' ? 'i-lucide-eye-off' : 'i-lucide-eye'" />
              {{ entry.status === 'published' ? t.hide : t.restore }}
            </button>
          </template>
        </section>
        <section class="pane danger">
          <h2>{{ pl.owner.danger }}</h2>
          <button v-if="!removing" type="button" class="text-link" :disabled="busy || editing" @click="removing = true">{{ pl.owner.remove }}</button>
          <form v-else method="post" @submit.prevent="remove">
            <p>{{ pl.owner.deleteInfo }}</p>
            <div class="field">
              <label for="delete-code">{{ pl.owner.typeCode }} <strong>{{ entry.code }}</strong></label>
              <input id="delete-code" v-model.trim="confirmation" :pattern="entry.code" maxlength="15" autocomplete="off" required :disabled="busy">
            </div>
            <div class="controls">
              <button type="submit" class="button compact" :disabled="busy || confirmation !== entry.code">{{ pl.owner.deleteNow }}</button>
              <button type="button" class="text-link" :disabled="busy" @click="removing = false; confirmation = ''">{{ pl.owner.cancel }}</button>
            </div>
          </form>
        </section>
      </aside>
    </div>
  </article>
</template>

<style scoped>
.entry-admin {
  margin-top: 2rem;
}

.entry-admin h1 {
  font-size: clamp(2.4rem, 5vw, 3.8rem);
}

.columns-admin {
  display: grid;
  grid-template-columns: minmax(0, 1fr) min(36%, 24rem);
  gap: 1.5rem;
  margin-top: 2rem;
}

.pane {
  padding: clamp(1.25rem, 3vw, 2rem);
  border: 1px solid var(--line);
  background: var(--light);
  border-radius: 1rem;
}

.pane + .pane {
  margin-top: 1.5rem;
}

.pane h2 {
  margin-bottom: 1.2rem;
  font-size: 2rem;
}

.pane fieldset {
  min-width: 0;
  border: 0;
  padding: 0;
}

.pane :is(input, select, textarea) {
  background: #fffdf6;
  min-width: 0;
}

.pane dt {
  color: var(--muted);
  font-size: .85rem;
  font-weight: 650;
  margin-top: 1rem;
}

.pane dd {
  margin-top: .15rem;
}

.prose {
  white-space: pre-line;
}

.state {
  font-weight: 700;
  color: var(--ochre);
}

.controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: .85rem 1.25rem;
  margin-top: 1.5rem;
}

.complaint + .complaint {
  padding-top: 1.5rem;
  border-top: 1px solid var(--line);
  margin-top: 1.5rem;
}

.complaint small {
  display: block;
}

.complaint .prose, .pane .fine {
  margin-block: 1rem;
}

.danger h2, .danger .text-link {
  color: #883828;
}

.danger .field {
  margin-top: 1rem;
}

.danger .button {
  background: #883828;
  border-color: #883828;
}

@media (width <= 49rem) {
  .columns-admin {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
