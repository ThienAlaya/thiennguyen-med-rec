<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  AcButton,
  AcCard,
  AcHeading,
  AcInputText,
  AcSelectButton,
  AcTag,
  AcMessage,
  AcDivider,
  AcProgressSpinner,
  useAcToast,
} from '@alayacare/alaya-design-system'
import { useGreetingStore } from '@/stores/greeting'
import { useCounterStore } from '@/stores/counter'

const { t, locale } = useI18n()

const localeOptions = [
  { label: 'EN', value: 'en' },
  { label: 'FR', value: 'fr' },
]
const route = useRoute()
const toast = useAcToast()
const greetingStore = useGreetingStore()
const counterStore = useCounterStore()

const newMessage = ref('')
const newAuthor = ref('')
const apiStatus = ref<string | null>(null)

async function checkHealth() {
  const res = await fetch('/api/health')
  const data = await res.json()
  apiStatus.value = data.status
}

async function submitGreeting() {
  if (!newMessage.value.trim() || !newAuthor.value.trim()) return

  await greetingStore.addGreeting(newMessage.value, newAuthor.value)
  toast.add({
    severity: 'success',
    summary: t('hello_world.greeting_added'),
    detail: t('hello_world.greeting_detail', { message: newMessage.value, author: newAuthor.value }),
    life: 3000,
  })
  newMessage.value = ''
  newAuthor.value = ''
}

onMounted(() => {
  checkHealth()
  greetingStore.fetchGreetings()
})
</script>

<template>
  <div class="hello-world">
    <AcHeading :title="t('hello_world.title')" :details="t('hello_world.subtitle')" hide-divider />

    <div class="acds-row">
      <div class="acds-col-12">
        <AcMessage severity="info" :closable="false">
          {{ t('hello_world.route_info', { route: route.path, name: String(route.name) }) }}
        </AcMessage>
      </div>
    </div>

    <div class="acds-row" style="margin-top: 1rem;">
      <div class="acds-col-6">
        <AcCard>
          <template #title>{{ t('hello_world.api_health_counter') }}</template>
          <template #subtitle>{{ t('hello_world.msw_mock_pinia_store') }}</template>
          <template #content>
            <p style="margin-bottom: 0.75rem;">
              {{ t('hello_world.mock_api_status') }}
              <AcTag v-if="apiStatus" :value="apiStatus" severity="success" />
              <AcProgressSpinner v-else style="width: 1.25rem; height: 1.25rem;" />
            </p>

            <AcDivider />

            <p style="margin-bottom: 0.5rem;">
              {{ t('hello_world.counter') }} <strong>{{ counterStore.count }}</strong>
              ({{ t('hello_world.double') }} <strong>{{ counterStore.doubleCount }}</strong>)
            </p>
            <AcButton :label="t('hello_world.increment.button')" icon="ph ph-plus" @click="counterStore.increment" />
          </template>
        </AcCard>
      </div>

      <div class="acds-col-6">
        <AcCard>
          <template #title>{{ t('hello_world.add_greeting') }}</template>
          <template #subtitle>{{ t('hello_world.posts_to_msw_endpoint') }}</template>
          <template #content>
            <div style="display: flex; flex-direction: column; gap: 0.75rem;">
              <AcInputText v-model="newAuthor" :placeholder="t('hello_world.your_name.placeholder')" />
              <AcInputText v-model="newMessage" :placeholder="t('hello_world.your_message.placeholder')" />
              <AcButton
                :label="t('hello_world.submit.button')"
                icon="pi pi-send"
                :disabled="!newMessage.trim() || !newAuthor.trim()"
                @click="submitGreeting"
              />
            </div>
          </template>
        </AcCard>
      </div>
    </div>

    <div class="acds-row" style="margin-top: 1rem;">
      <div class="acds-col-12">
        <AcCard>
          <template #title>
            {{ t('hello_world.greetings') }}
            <AcTag :value="String(greetingStore.count)" severity="info" rounded style="margin-left: 0.5rem;" />
          </template>
          <template #subtitle>{{ t('hello_world.fetched_from_api') }}</template>
          <template #content>
            <AcProgressSpinner v-if="greetingStore.loading" />
            <AcMessage v-else-if="greetingStore.error" severity="error" :closable="false">
              {{ greetingStore.error }}
            </AcMessage>
            <div v-else class="greeting-list">
              <div v-for="greeting in greetingStore.greetings" :key="greeting.id" class="greeting-item">
                <AcTag :value="greeting.author" severity="primary" />
                <span>{{ greeting.message }}</span>
              </div>
            </div>
          </template>
        </AcCard>
      </div>
    </div>

    <div style="display: flex; justify-content: flex-end; margin-top: 1rem;">
      <AcSelectButton v-model="locale" :options="localeOptions" option-label="label" option-value="value" />
    </div>
  </div>
</template>

<style scoped>
.hello-world {
  max-width: 960px;
  margin: 2rem auto;
  padding: 0 1rem;
}

.greeting-list {
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
}

.greeting-item {
  display: flex;
  align-items: center;
  gap: 0.75rem;
}
</style>
