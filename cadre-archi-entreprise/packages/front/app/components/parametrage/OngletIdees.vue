<script setup lang="ts">
import { useApiIdees } from '~/api/idees'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import type { ReglagesIdeesApi } from '~/utils/ideation'

/**
 * Paramétrage › Idées (UX-E17, LLD ideation § 5 bis.2) : durée de vie des idées à l'étude (0 = sans limite) et nombre de jours pendant lesquels « expire le … » s'affiche.
 * Architecte seul : le serveur contrôle, ici on saisit et on appelle `modifierParametrageIdees`. Rien n'expire d'un coup : le passage du planificateur applique le réglage.
 */
const { t } = useI18n()
const api = useApiIdees()
const { envoi, erreur, executer } = useEnvoi()
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lu = ref<ReglagesIdeesApi | null>(null)
const duree = ref('')
const rappel = ref('')
const message = ref('')
const charger = async (): Promise<void> => {
  try {
    lu.value = await api.lireParametrageIdees()
    duree.value = String(lu.value.reglages.dureeVieJours)
    rappel.value = String(lu.value.reglages.rappelJours)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
const modifie = computed(() => lu.value !== null && (duree.value !== String(lu.value.reglages.dureeVieJours) || rappel.value !== String(lu.value.reglages.rappelJours)))
const enregistrer = async (): Promise<void> => {
  message.value = ''
  const ok = await executer(() => api.modifierParametrageIdees({ dureeVieJours: Number(duree.value), rappelJours: Number(rappel.value) }))
  if (ok) {
    message.value = t('ideation.parametrage.enregistre')
    await charger()
  }
}
</script>

<template>
  <div class="parametrage-idees">
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <Carte
      v-else-if="lu"
      :titre="t('ideation.parametrage.titre')"
    >
      <p class="aide">
        {{ t('ideation.parametrage.aide') }}
      </p>
      <p
        v-if="lu.erreur"
        class="alerte"
        role="alert"
      >
        {{ t('ideation.parametrage.fichier_invalide') }}
      </p>
      <form
        class="formulaire"
        @submit.prevent="enregistrer"
      >
        <div class="champ">
          <label for="idees-duree">
            <b>{{ t('ideation.parametrage.duree.libelle') }}</b>
            <small>{{ t('ideation.parametrage.duree.aide', { min: lu.bornes.dureeMin, max: lu.bornes.dureeMax }) }}</small>
          </label>
          <span class="saisie">
            <input
              id="idees-duree"
              v-model="duree"
              type="number"
              inputmode="numeric"
              :min="0"
              :max="lu.bornes.dureeMax"
              required
            >
            <span>{{ t('ideation.parametrage.jours') }}</span>
          </span>
        </div>
        <div class="champ">
          <label for="idees-rappel">
            <b>{{ t('ideation.parametrage.rappel.libelle') }}</b>
            <small>{{ t('ideation.parametrage.rappel.aide', { min: lu.bornes.rappelMin, max: lu.bornes.rappelMax }) }}</small>
          </label>
          <span class="saisie">
            <input
              id="idees-rappel"
              v-model="rappel"
              type="number"
              inputmode="numeric"
              :min="lu.bornes.rappelMin"
              :max="lu.bornes.rappelMax"
              required
            >
            <span>{{ t('ideation.parametrage.jours') }}</span>
          </span>
        </div>
        <MessageErreur :message="erreur" />
        <p
          v-if="message && !modifie"
          class="ok"
          role="status"
        >
          {{ message }}
        </p>
        <div class="pied">
          <button
            type="submit"
            class="bouton principal"
            :disabled="envoi || !modifie"
          >
            {{ t('ideation.parametrage.enregistrer') }}
          </button>
        </div>
      </form>
    </Carte>
  </div>
</template>

<style scoped>
.parametrage-idees { max-width: 52rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.alerte { margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; background: var(--surface-douce); border: 1px solid var(--statut-ecart); border-radius: var(--rayon-petit); }
.formulaire { display: grid; gap: 0; }
@media (max-width: 56.25rem) { .formulaire { grid-template-columns: minmax(0, 1fr); } }
.champ { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 1rem; align-items: center; padding: 0.7rem 0; border-top: 1px solid var(--bordure); }
.champ:first-of-type { border-top: 0; }
label { display: grid; gap: 0.15rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
small { color: var(--texte-secondaire); }
.saisie { display: inline-flex; align-items: center; gap: 0.5rem; }
input { font: inherit; width: 6rem; padding: 0.4rem 0.6rem; text-align: right; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.ok { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
.pied { display: flex; justify-content: flex-end; padding-top: 0.75rem; border-top: 1px solid var(--bordure); }
</style>
