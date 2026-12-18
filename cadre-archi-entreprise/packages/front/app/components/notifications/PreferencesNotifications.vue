<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { PreferencesNotificationsApi as Preferences } from '~/api/parametrage.types'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'

/** Choix de l'utilisateur courant : couper ses alertes, ou ne recevoir que le résumé hebdomadaire. */
const { t } = useI18n()
const api = useApiParametrage()
const prefs = ref<Preferences>({ alertes: true, mode: 'immediat' })
const etat = ref<'chargement' | 'pret' | 'erreur'>('chargement')
const message = ref('')
const occupe = ref(false)
const erreurMessage = ref(false)

const { traduire } = useEnvoi({ champ: '' })
onMounted(async () => {
  try {
    prefs.value = await api.lirePreferencesNotifications()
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
    prefs.value = await api.definirPreferencesNotifications(prefs.value)
    message.value = t('notifications.preferences_enregistre')
  } catch (e) {
    message.value = traduire(e)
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
@media (max-width: 56.25rem) { .formulaire { grid-template-columns: minmax(0, 1fr); } }
</style>
