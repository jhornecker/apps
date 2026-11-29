<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'

/** Choix de l'utilisateur courant : couper ses alertes, ou ne recevoir que le résumé hebdomadaire. */
type Preferences = { alertes: boolean; mode: 'immediat' | 'hebdomadaire' }
const { t, te } = useI18n()
const api = useApi()
const prefs = ref<Preferences>({ alertes: true, mode: 'immediat' })
const etat = ref<'chargement' | 'pret' | 'erreur'>('chargement')
const message = ref('')
const occupe = ref(false)
const erreurMessage = ref(false)

const erreur = (e: unknown): string => {
  const { code, detail } = lireErreurApi(e)
  const cle = detail !== undefined && te(`erreur.detail.${detail}`) ? `erreur.detail.${detail}` : `erreur.${code}`
  return te(cle) ? t(cle, { champ: '' }) : t('erreur.generique')
}
onMounted(async () => {
  try {
    prefs.value = await api.lire<Preferences>('notifications/preferences')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
})
const enregistrer = async (): Promise<void> => {
  occupe.value = true
  message.value = ''
  erreurMessage.value = false
  try {
    prefs.value = await api.ecrire<Preferences>('commandes/definirPreferencesNotifications', 'POST', prefs.value)
    message.value = t('notifications.preferences_enregistre')
  } catch (e) {
    message.value = erreur(e)
    erreurMessage.value = true
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <Carte :titre="t('notifications.preferences_titre')">
    <p class="aide">
      {{ t('notifications.preferences_aide') }}
    </p>
    <Chargement v-if="etat === 'chargement'" />
    <p
      v-else-if="etat === 'erreur'"
      role="alert"
    >
      {{ t('erreur.generique') }}
    </p>
    <form
      v-else
      class="formulaire"
      @submit.prevent="enregistrer"
    >
      <label>
        <input
          v-model="prefs.alertes"
          type="checkbox"
        >
        {{ t('notifications.preferences_alertes') }}
      </label>
      <label>
        {{ t('notifications.preferences_mode') }}
        <select
          v-model="prefs.mode"
          :disabled="!prefs.alertes"
        >
          <option value="immediat">{{ t('notifications.mode.immediat') }}</option>
          <option value="hebdomadaire">{{ t('notifications.mode.hebdomadaire') }}</option>
        </select>
      </label>
      <div>
        <button
          type="submit"
          :disabled="occupe"
        >
          {{ t('notifications.preferences_enregistrer') }}
        </button>
      </div>
      <p
        v-if="message"
        :role="erreurMessage ? 'alert' : 'status'"
      >
        {{ message }}
      </p>
    </form>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.formulaire { display: grid; gap: 0.75rem; }
</style>
