<script setup lang="ts">
import type { AdminPartner, PartnerAction } from '#shared/partners'
import { adminFilters } from '#shared/admin'
import type { AdminEntry, AdminFilter, AdminListing } from '#shared/admin'
import { categories, entryCount, formattedDate, pageSize } from '#shared/registry'

const { pl } = useAppConfig()
const t = pl.admin
useSeoMeta({ title: t.title, robots: 'noindex, nofollow' })

const loginStep = ref<'checking' | 'email' | 'otp'>('checking')
const email = ref('')
const otp = ref('')
const otpField = ref<HTMLInputElement>()
const busy = ref(false)
const error = ref('')
const notice = ref('')
const list = shallowRef<AdminListing>()
const selected = shallowRef<AdminEntry>()
const partners = shallowRef<AdminPartner[]>()
const partnerLabels = pl.partners.admin
const query = ref('')
const category = ref('')
const filter = ref<AdminFilter>('all')
const page = ref(1)
const pages = computed(() => Math.ceil((list.value?.total ?? 0) / pageSize))
const reportPage = ref(1)
const cooldown = ref(0)
let expiry: ReturnType<typeof setTimeout>
let countdown: ReturnType<typeof setInterval>
let channel: BroadcastChannel | undefined
let pending: AbortController | undefined

function clearPrivateState(message = '') {
  pending?.abort()
  clearTimeout(expiry)
  clearInterval(countdown)
  list.value = undefined
  partners.value = undefined
  selected.value = undefined
  email.value = otp.value = query.value = category.value = notice.value = ''
  filter.value = 'all'
  cooldown.value = 0
  page.value = reportPage.value = 1
  loginStep.value = 'email'
  error.value = message
}

function request<T>(body: object) {
  pending = new AbortController()
  return $fetch<T>('/api/admin', { method: 'POST', body, retry: 0, timeout: 30000, signal: pending.signal })
}

async function run(operation: () => Promise<void>) {
  if (busy.value) return
  busy.value = true
  notice.value = error.value = ''
  try {
    await operation()
  } catch (cause) {
    const status = (cause as { statusCode?: number }).statusCode
    if (pending?.signal.aborted) return
    if (list.value) window.scrollTo(0, 0)
    if (status === 401 && (list.value || loginStep.value === 'checking')) clearPrivateState(t.expired)
    else if (status === 401 || (status === 422 && loginStep.value === 'otp')) error.value = t.invalid
    else if (partners.value && (status === 409 || status === 410)) error.value = partnerLabels.changed
    else if (partners.value && status === 422) error.value = partnerLabels.invalid
    else if (status === 409) error.value = t.changed
    else if (status === 410) error.value = t.gone
    else if (status === 422) error.value = t.badData
    else if (status === 429) error.value = pl.form.slowDown
    else error.value = t.failed
    if (loginStep.value === 'checking') loginStep.value = 'email'
  } finally {
    pending = undefined
    busy.value = false
  }
}

function showList(result: AdminListing, nextPage: number, nextFilter: AdminFilter) {
  list.value = result
  partners.value = undefined
  selected.value = undefined
  loginStep.value = 'email'
  page.value = nextPage
  filter.value = nextFilter
  clearTimeout(expiry)
  expiry = setTimeout(() => clearPrivateState(t.expired), Math.max(0, Date.parse(result.expiresAt) - Date.now()))
}

function resume() {
  return run(async () => {
    const result = await request<AdminListing | { challenge: boolean }>({ action: 'adminResume' })
    if ('challenge' in result) loginStep.value = result.challenge ? 'otp' : 'email'
    else showList(result, 1, 'all')
  })
}

async function loadList(nextPage = 1, nextFilter = filter.value) {
  const result = await request<AdminListing>({
    action: 'adminList', page: nextPage, filter: nextFilter, query: query.value, category: category.value,
  })
  if (!result.items.length && nextPage > 1) return loadList(1, nextFilter)
  showList(result, nextPage, nextFilter)
}

function search(nextPage = 1, nextFilter = filter.value) {
  return run(() => loadList(nextPage, nextFilter))
}

function resetSearch() {
  query.value = category.value = ''
  search(1, 'all')
}

function sendCode() {
  return run(async () => {
    await request({ action: 'adminLogin', email: email.value })
    loginStep.value = 'otp'
    otp.value = ''
    cooldown.value = 60
    clearInterval(countdown)
    countdown = setInterval(() => {
      if (--cooldown.value <= 0) clearInterval(countdown)
    }, 1000)
  }).then(() => otpField.value?.focus())
}

function verify() {
  return run(async () => {
    await request({ action: 'adminVerify', otp: otp.value })
    clearPrivateState()
    await loadList()
  })
}

function logout() {
  return run(async () => {
    await request({ action: 'adminLogout' })
    clearPrivateState()
    channel?.postMessage('logout')
  })
}

function openEntry(code: string, nextReportPage = 1) {
  return run(async () => {
    selected.value = await request<AdminEntry>({ action: 'adminDetails', code, page: nextReportPage })
    reportPage.value = nextReportPage
    if (nextReportPage === 1) window.scrollTo(0, 0)
  })
}

function changeEntry(change: { action: string, [key: string]: unknown }) {
  const item = selected.value
  if (!item) return
  return run(async () => {
    const { action } = change
    if (action === 'adminReview') {
      selected.value = await request<AdminEntry>({ ...change, code: item.code, page: reportPage.value })
      return
    }
    const body = { ...change, code: item.code, revision: item.revision }
    if (action === 'adminDelete') {
      await request(body)
      selected.value = undefined
      clearNuxtData()
      await loadList(page.value)
      notice.value = pl.owner.removed
    } else {
      selected.value = await request<AdminEntry>(body)
      reportPage.value = 1
      clearNuxtData()
      notice.value = action === 'adminEdit' ? t.saved : action === 'adminHide' ? t.hidden : t.restored
    }
    window.scrollTo(0, 0)
  })
}

function managePartners(change: PartnerAction = { action: 'adminPartnerList' }) {
  return run(async () => {
    const { items } = await request<{ items: AdminPartner[] }>(change)
    selected.value = undefined
    partners.value = items
    if (change.action !== 'adminPartnerList') {
      clearNuxtData('public-partners')
      notice.value = change.action === 'adminPartnerCreate' ? partnerLabels.added
        : change.action === 'adminPartnerDelete' ? partnerLabels.removed
          : change.action === 'adminPartnerEdit' ? partnerLabels.saved
            : change.visible ? partnerLabels.shown : partnerLabels.concealed
    }
    window.scrollTo(0, 0)
  })
}

function onPageShow(event: PageTransitionEvent) {
  if (event.persisted) resume()
}
function onPageHide() {
  clearPrivateState()
}
onMounted(() => {
  if ('BroadcastChannel' in window) {
    channel = new BroadcastChannel('za-admin')
    channel.onmessage = event => { if (event.data === 'logout') clearPrivateState() }
  }
  window.addEventListener('pageshow', onPageShow)
  window.addEventListener('pagehide', onPageHide)
  resume()
})
onBeforeUnmount(() => {
  window.removeEventListener('pageshow', onPageShow)
  window.removeEventListener('pagehide', onPageHide)
  channel?.close()
  clearPrivateState()
})
</script>

<template>
  <div class="wrap console">
    <section v-if="!list" class="sign-in">
      <span class="seal"><UIcon :name="loginStep === 'otp' ? 'i-lucide-mail-check' : 'i-lucide-lock-keyhole'" /></span>
      <h1>{{ t.title }}</h1>
      <p v-if="loginStep === 'checking'" role="status">{{ t.wait }}</p>
      <template v-else>
        <p>{{ loginStep === 'otp' ? t.sent : t.intro }}</p>
        <form method="post" @submit.prevent="loginStep === 'otp' ? verify() : sendCode()">
          <div v-if="loginStep === 'email'" class="field">
            <label for="admin-email">{{ pl.form.email }}</label>
            <input id="admin-email" v-model.trim="email" type="email" required autocomplete="email" maxlength="254" :disabled="busy">
          </div>
          <div v-else class="field">
            <label for="admin-otp">{{ t.otp }}</label>
            <input id="admin-otp" ref="otpField" v-model.trim="otp" required autocomplete="one-time-code" autocapitalize="characters" spellcheck="false" maxlength="8" pattern="[a-fA-F0-9]{8}" :disabled="busy">
          </div>
          <p v-if="error" class="error" role="alert">{{ error }}</p>
          <button type="submit" class="button" :disabled="busy">
            {{ busy ? t.wait : loginStep === 'otp' ? t.login : t.send }}
            <UIcon name="i-lucide-arrow-right" />
          </button>
        </form>
        <div v-if="loginStep === 'otp'" class="login-links">
          <button type="button" class="text-link" :disabled="busy" @click="loginStep = 'email'; error = ''; otp = ''">{{ t.other }}</button>
          <button v-if="email" type="button" class="text-link" :disabled="busy || cooldown > 0" @click="sendCode">
            {{ t.resend }}{{ cooldown > 0 ? ' (' + cooldown + ' s)' : '' }}
          </button>
        </div>
        <small v-if="loginStep === 'otp'">{{ t.limit }}</small>
      </template>
    </section>
    <template v-else>
      <div class="topline">
        <p class="eyebrow">{{ t.title }}</p>
        <button type="button" class="logout" :disabled="busy" @click="logout">{{ t.logout }} <UIcon name="i-lucide-log-out" /></button>
      </div>
      <div class="admin-sections" role="group" :aria-label="partnerLabels.sections">
        <button type="button" :aria-pressed="!partners" :disabled="busy" @click="search(page)">{{ t.entries }}</button>
        <button type="button" :aria-pressed="!!partners" :disabled="busy" @click="managePartners()">{{ pl.partners.title }}</button>
      </div>
      <button v-if="selected" type="button" class="text-link" :disabled="busy" @click="search(page)">
        <UIcon name="i-lucide-arrow-left" /> {{ t.back }}
      </button>
      <p v-if="notice" role="status" class="message">{{ notice }}</p>
      <p v-if="error" role="alert" class="message error">{{ error }}</p>
      <AdminPartners v-if="partners" :items="partners" :busy="busy" @change="managePartners" />
      <AdminDeclaration
        v-else-if="selected" :key="selected.code + '-' + selected.revision" :entry="selected" :busy="busy" :report-page="reportPage"
        @change="changeEntry" @page="openEntry(selected.code, $event)"
      />
      <section v-else>
        <h1>{{ t.entries }}</h1>
        <div class="filters" role="group" :aria-label="t.filters">
          <button v-for="group in adminFilters" :key="group" type="button" :disabled="busy"
            :aria-pressed="filter === group" @click="search(1, group)">
            {{ t.groups[group] }} <span>{{ list.counts[group] }}</span>
          </button>
        </div>
        <form class="tools" @submit.prevent="search()">
          <div class="field">
            <input v-model.trim="query" type="search" :aria-label="pl.listing.placeholder" :placeholder="pl.listing.placeholder" maxlength="180" :disabled="busy">
          </div>
          <div class="field select-wrap">
            <select v-model="category" :disabled="busy" :aria-label="pl.form.category" @change="search()">
              <option value="">{{ pl.listing.allCategories }}</option>
              <option v-for="key in categories" :key="key" :value="key">{{ pl.fields[key] }}</option>
            </select>
            <UIcon name="i-lucide-chevron-down" />
          </div>
          <button type="submit" class="button" :disabled="busy"><UIcon name="i-lucide-search" /> {{ pl.listing.search }}</button>
        </form>
        <div class="summary">
          <span role="status">{{ busy ? t.wait : entryCount(list.total) }}</span>
          <button v-if="query || category || filter !== 'all'" type="button" class="text-link" :disabled="busy" @click="resetSearch">{{ pl.listing.clear }}</button>
        </div>
        <div class="records" :aria-busy="busy">
          <p v-if="!list.items.length" class="no-match">{{ pl.listing.noMatch }}</p>
          <button v-for="item in list.items" :key="item.code" type="button" class="record" :disabled="busy" @click="openEntry(item.code)">
            <span class="work">
              <span class="number">{{ item.code }}</span>
              <strong>{{ item.title }}</strong>
              <span>{{ item.author }}</span>
            </span>
            <span class="meta">{{ pl.fields[item.category] }}
              <small>{{ formattedDate(item.submitted_at) }}</small>
              <small class="mark-views">{{ t.markViews }} {{ item.mark_views }}</small>
            </span>
            <span class="statuses">
              <span class="status" :class="item.status">{{ t.states[item.status] }}</span>
              <span v-if="item.open_reports" class="reported"><UIcon name="i-lucide-flag" /> {{ t.open }} ({{ item.open_reports }})</span>
            </span>
            <UIcon name="i-lucide-chevron-right" />
          </button>
        </div>
        <nav v-if="pages > 1" class="pages" :aria-label="pl.listing.pages">
          <button type="button" class="text-link" :disabled="busy || page <= 1" @click="search(page - 1)">{{ pl.listing.previous }}</button>
          <span>{{ pl.listing.page }} {{ page }} {{ pl.listing.of }} {{ pages }}</span>
          <button type="button" class="text-link" :disabled="busy || page >= pages" @click="search(page + 1)">{{ pl.listing.next }}</button>
        </nav>
      </section>
    </template>
  </div>
</template>

<style scoped>
.console {
  padding-block: clamp(2.5rem, 5vw, 4.5rem) var(--section);
  overflow-wrap: anywhere;
}

.admin-sections {
  display: flex;
  gap: 1.75rem;
  margin-bottom: 1.8rem;
  border-bottom: 1px solid var(--line);
}

.admin-sections button {
  margin-bottom: -1px;
  padding: .65rem .15rem;
  border-bottom: 3px solid transparent;
  color: var(--muted);
  font-weight: 650;
}

.admin-sections button:where([aria-pressed="true"], :hover) {
  border-color: var(--pine);
  color: var(--pine);
}

.sign-in {
  max-width: 31rem;
  margin: 1rem auto;
  padding: clamp(1.4rem, 5vw, 3rem);
  border: 1px solid var(--line);
  border-radius: 1.25rem;
  background: var(--light);
  box-shadow: 0 .9rem 2rem #47381808;
}

.seal {
  display: grid;
  place-items: center;
  width: 3.2rem;
  height: 3.2rem;
  background: #e4ecdb;
  border-radius: 50%;
  font-size: 1.3rem;
  color: var(--pine);
}

.sign-in h1 {
  margin-block: 1.2rem .85rem;
  font-size: clamp(2.2rem, 4vw, 2.85rem);
}

.sign-in p:not(.error) {
  color: var(--muted);
}

.sign-in form {
  margin-top: 1.5rem;
}

.sign-in input {
  background: #fffdf6;
}

#admin-otp {
  text-transform: uppercase;
  letter-spacing: .24em;
  font-size: 1.3rem;
}

.sign-in .button {
  width: 100%;
  margin-top: 1.35rem;
}

.login-links, .topline, .summary, .logout, .reported, .filters, .filters button {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: .55rem;
}

.topline, .summary, .login-links {
  justify-content: space-between;
}

.login-links, .summary {
  margin-block: 1.25rem .75rem;
  font-size: .9rem;
}

.topline {
  margin-bottom: 1rem;
}

.topline .eyebrow {
  margin: 0;
}

.logout {
  font-size: .94rem;
  font-weight: 650;
  padding-block: .4rem;
}

.filters {
  margin-block: 2rem 1.5rem;
}

.filters button {
  padding: .5rem .85rem;
  border: 1px solid var(--line);
  border-radius: 2rem;
  font-size: .9375rem;
  font-weight: 650;
}

.filters button:hover {
  border-color: var(--pine);
}

.filters button[aria-pressed="true"] {
  background: var(--pine);
  color: white;
  border-color: var(--pine);
}

.filters span {
  font-size: .85em;
  padding: 0 .45rem;
  border-radius: 1rem;
  background: #a4ab852e;
}

.tools {
  display: grid;
  grid-template-columns: minmax(0, 1fr) min(32%, 20rem) auto;
  gap: .75rem;
}

.tools .field {
  margin: 0;
  min-width: 0;
}

.message, .records {
  background: var(--light);
  border: 1px solid var(--line);
  border-radius: 1rem;
}

.message {
  margin-block: 1rem;
  padding: .85rem 1.1rem;
  font-weight: 650;
}

.message:not(.error) {
  background: #e4ecdb;
  color: var(--pine);
}

.no-match {
  padding: 2.5rem 1.5rem;
  text-align: center;
}

.record {
  display: grid;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr) 11rem auto;
  gap: 1.25rem;
  align-items: center;
  text-align: left;
  padding: 1.3rem 1.5rem;
  width: 100%;
  border-radius: inherit;
}

.record + .record {
  border-top: 1px solid var(--line);
  border-top-left-radius: 0;
  border-top-right-radius: 0;
}

.record:not(:last-child) {
  border-bottom-left-radius: 0;
  border-bottom-right-radius: 0;
}

.record:hover {
  background: #f0eedb;
}

.work, .meta, .statuses {
  display: grid;
  justify-items: start;
  gap: .2rem;
  font-size: .9375rem;
}

.work strong {
  color: var(--pine);
  font: 650 1.65rem / 1.12 var(--display);
}

.number, .reported {
  color: var(--ochre);
  font-size: .8125rem;
  font-weight: 700;
}

.number {
  letter-spacing: .06em;
}

.status {
  padding: .25rem .7rem;
  border-radius: 2rem;
  background: #efe5dc;
  color: #763c25;
  font-size: .8125rem;
  font-weight: 700;
}

.published {
  color: var(--pine);
  background: #e4ecdb;
}

.pending {
  color: #774409;
  background: #f4e7c2;
}

@media (width <= 49rem) {
  .tools {
    grid-template-columns: minmax(0, 1fr);
  }

  .record {
    grid-template-columns: minmax(0, 1fr) auto;
    gap: .65rem;
    padding: 1.25rem;
  }

  .record > .iconify {
    grid-area: 1 / 2;
  }

  .meta, .statuses {
    grid-column: 1 / -1;
    display: flex;
    flex-wrap: wrap;
    gap: .25rem .85rem;
    align-items: center;
  }

  .topline .eyebrow::before {
    display: none;
  }

  .filters button {
    font-size: .875rem;
    padding: .45rem .65rem;
  }
}
</style>
