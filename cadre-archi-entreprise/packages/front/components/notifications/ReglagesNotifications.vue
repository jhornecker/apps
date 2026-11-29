<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { ecrireAnnuaire, lireAnnuaire, type EntreeAnnuaire } from '~/utils/annuaire'

/** Règles d'alerte, résumé hebdomadaire et adresses (architecte). Le contrôle des rôles reste dans les use cases. */
type Regle = { actif: boolean; delaiJours: number; destinataires: string[] }
type Reglages = {
  adrAvantRevue: Regle
  revueProche: Regle
  dossierIncomplet: Regle & { seuil: number }
  resumeHebdo: { actif: boolean; jour: number }
  domaineMail: string | null
  annuaire: EntreeAnnuaire[]
}
type Bilan = { alertesEnvoyees: number; resumesEnvoyes: number; coupes: number; sansAdresse: string[]; echecs: number; interrompu: boolean }

const REGLES = [
  { cle: 'adr_avant_revue', champ: 'adrAvantRevue' },
  { cle: 'revue_proche', champ: 'revueProche' },
  { cle: 'dossier_incomplet', champ: 'dossierIncomplet' },
] as const
const ROLES = ['architecte', 'decideur', 'porteur', 'membre'] as const
const JOURS = [1, 2, 3, 4, 5, 6, 7] as const

const { t, te } = useI18n()
const api = useApi()
const reglages = ref<Reglages | undefined>(undefined)
const annuaire = ref('')
const etat = ref<'chargement' | 'pret' | 'erreur'>('chargement')
const message = ref('')
const occupe = ref(false)
const erreurMessage = ref(false)

const erreur = (e: unknown): string => {
  const { code, chemin, detail } = lireErreurApi(e)
  const cle = detail !== undefined && te(`erreur.detail.${detail}`) ? `erreur.detail.${detail}` : `erreur.${code}`
  return te(cle) ? t(cle, { champ: chemin ?? '' }) : t('erreur.generique')
}
const charger = (r: Reglages): void => {
  reglages.value = r
  annuaire.value = ecrireAnnuaire(r.annuaire)
}
onMounted(async () => {
  try {
    charger(await api.lire<Reglages>('notifications/reglages'))
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
})
const bascule = (regle: Regle, role: string): void => {
  regle.destinataires = regle.destinataires.includes(role) ? regle.destinataires.filter((r) => r !== role) : [...regle.destinataires, role]
}
const enregistrer = async (): Promise<void> => {
  if (reglages.value === undefined) return
  const lu = lireAnnuaire(annuaire.value)
  if ('ligneInvalide' in lu) {
    message.value = t('notifications.annuaire_invalide', { ligne: lu.ligneInvalide })
    erreurMessage.value = true
    return
  }
  occupe.value = true
  message.value = ''
  erreurMessage.value = false
  try {
    const domaine = reglages.value.domaineMail?.trim() ?? ''
    charger(await api.ecrire<Reglages>('commandes/configurerNotifications', 'POST', { ...reglages.value, domaineMail: domaine === '' ? null : domaine, annuaire: lu.entrees }))
    message.value = t('notifications.enregistre')
  } catch (e) {
    message.value = erreur(e)
    erreurMessage.value = true
  } finally {
    occupe.value = false
  }
}
const envoyer = async (): Promise<void> => {
  occupe.value = true
  message.value = ''
  erreurMessage.value = false
  try {
    const b = await api.ecrire<Bilan>('commandes/envoyerAlertes', 'POST', {})
    erreurMessage.value = b.interrompu
    message.value = b.interrompu
      ? t('notifications.interrompu')
      : t('notifications.bilan', { envoyees: b.alertesEnvoyees, resumes: b.resumesEnvoyes, coupes: b.coupes, sans: b.sansAdresse.length, echecs: b.echecs })
  } catch (e) {
    message.value = erreur(e)
    erreurMessage.value = true
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <Carte :titre="t('notifications.reglages_titre')">
    <p class="aide">
      {{ t('notifications.reglages_aide') }}
    </p>
    <Chargement v-if="etat === 'chargement'" />
    <p
      v-else-if="etat === 'erreur' || reglages === undefined"
      role="alert"
    >
      {{ t('notifications.chargement_echec') }}
    </p>
    <form
      v-else
      class="formulaire"
      @submit.prevent="enregistrer"
    >
      <fieldset
        v-for="r in REGLES"
        :key="r.cle"
      >
        <legend>{{ t(`notifications.regle.${r.cle}`) }}</legend>
        <label>
          <input
            v-model="reglages[r.champ].actif"
            type="checkbox"
          >
          {{ t('notifications.actif') }}
        </label>
        <label>
          {{ t('notifications.delai') }}
          <input
            v-model.number="reglages[r.champ].delaiJours"
            type="number"
            min="1"
            max="90"
          >
        </label>
        <label v-if="r.champ === 'dossierIncomplet'">
          {{ t('notifications.seuil') }}
          <input
            v-model.number="reglages.dossierIncomplet.seuil"
            type="number"
            min="1"
            max="10"
          >
        </label>
        <div
          class="roles"
          role="group"
          :aria-label="t('notifications.destinataires')"
        >
          <span aria-hidden="true">{{ t('notifications.destinataires') }}</span>
          <label
            v-for="role in ROLES"
            :key="role"
          >
            <input
              type="checkbox"
              :checked="reglages[r.champ].destinataires.includes(role)"
              @change="bascule(reglages[r.champ], role)"
            >
            {{ t(`notifications.role.${role}`) }}
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>{{ t('notifications.resume_titre') }}</legend>
        <label>
          <input
            v-model="reglages.resumeHebdo.actif"
            type="checkbox"
          >
          {{ t('notifications.resume_actif') }}
        </label>
        <label>
          {{ t('notifications.resume_jour') }}
          <select v-model.number="reglages.resumeHebdo.jour">
            <option
              v-for="j in JOURS"
              :key="j"
              :value="j"
            >{{ t(`notifications.jour.${j}`) }}</option>
          </select>
        </label>
      </fieldset>

      <fieldset>
        <legend>{{ t('notifications.adresses_titre') }}</legend>
        <label>
          {{ t('notifications.domaine') }}
          <input
            v-model="reglages.domaineMail"
            type="text"
            maxlength="253"
          >
        </label>
        <label>
          {{ t('notifications.annuaire') }}
          <textarea
            v-model="annuaire"
            rows="6"
            spellcheck="false"
          />
        </label>
      </fieldset>

      <div class="actions">
        <button
          type="submit"
          :disabled="occupe"
        >
          {{ t('notifications.enregistrer') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="envoyer"
        >
          {{ t('notifications.envoyer') }}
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
.formulaire { display: grid; gap: 1rem; }
fieldset { display: grid; gap: 0.5rem; border: 1px solid var(--bordure); border-radius: 0.5rem; padding: 0.75rem 1rem; }
label { display: grid; gap: 0.25rem; }
label:has(> input[type='checkbox']) { display: flex; align-items: center; gap: 0.5rem; }
.roles { display: flex; flex-wrap: wrap; gap: 0.5rem 1.25rem; align-items: center; }
.actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
</style>
