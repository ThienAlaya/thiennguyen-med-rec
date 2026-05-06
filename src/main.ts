import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createI18n } from 'vue-i18n'
import { install, AcToastService, AcTooltip } from '@alayacare/alaya-design-system/dist/system/lib'

import '@alayacare/alaya-design-system/dist/system/icons/phosphor/icons.css'
import '@alayacare/alaya-design-system/dist/system/style.css'
import '@alayacare/alaya-design-system/dist/system/theme.css'
import '@alayacare/alaya-design-system/dist/system/system.utils.css'
import './assets/base.css'

import App from './App.vue'
import router from './router'
import en from './locales/en.json'
import fr from './locales/fr.json'

const i18n = createI18n({
  locale: 'en',
  fallbackLocale: 'en',
  legacy: false,
  flatJson: true,
  messages: { en, fr },
})

async function prepareApp() {
  const { worker } = await import('./mocks/browser')
  await worker.start({
    onUnhandledRequest: 'bypass',
    serviceWorker: {
      url: `${import.meta.env.BASE_URL}mockServiceWorker.js`,
    },
  })

  const app = createApp(App)

  install(app)
  app.use(AcToastService)
  app.directive('tooltip', AcTooltip)
  app.use(createPinia())
  app.use(router)
  app.use(i18n)

  app.mount('#app')
}

prepareApp()
