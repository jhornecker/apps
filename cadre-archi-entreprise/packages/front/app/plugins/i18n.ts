import { creerI18n } from '~/i18n/options'

export default defineNuxtPlugin((nuxtApp) => {
  nuxtApp.vueApp.use(creerI18n())
})
