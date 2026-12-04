<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ParametresExercice from '~/components/budget/ParametresExercice.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Onglets from '~/components/socle/Onglets.vue'
import Pill from '~/components/socle/Pill.vue'
import { lireErreurApi } from '~/utils/actions'
import { corpsSaisie, type LectureExerciceApi, type ResumeExerciceApi } from '~/utils/budget'

/**
 * Budget (extension Budget, UX-E04) : l'exercice et ses paramètres. Tout chiffre vient du serveur (`GET /budget/exercices/:id`) ;
 * la page présente et émet les saisies (une saisie = une commande avec l'empreinte de la dernière lecture, puis relecture).
 * Les autres rubriques de l'exercice (arbitrage, snapshots, historique) arrivent avec leurs lots. Sans l'extension, la page
 * n'existe pas : elle renvoie au Flash.
 */
const { t, te } = useI18n()
const api = useApi()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercices = ref<readonly ResumeExerciceApi[]>([])
const courant = ref(typeof route.query['exercice'] === 'string' ? route.query['exercice'] : '')
const lecture = ref<LectureExerciceApi | undefined>(undefined)
const onglet = ref('parametres')
const message = ref('')
const occupe = ref(false)

const onglets = computed(() => [{ cle: 'parametres', libelle: t('budget.onglet.parametres') }])
/** Exercice ouvert et rôle permettant la saisie : annoncé par le serveur, rien n'est recalculé ici. Le mode édition (masque) est appliqué par `ParametresExercice`. */
const modifiable = computed(() => lecture.value?.modifiable === true)

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const detail = `erreur.detail.${err.detail ?? ''}`
  const code = `erreur.${err.code}`
  message.value = err.detail !== undefined && te(detail) ? t(detail) : te(code) ? t(code, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const chargerExercice = async (): Promise<void> => {
  if (courant.value === '') return
  try {
    lecture.value = await api.lire<LectureExerciceApi>(`budget/exercices/${encodeURIComponent(courant.value)}`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  await chargerExtensions()
  if (!active('budget')) {
    await navigateTo('/flash')
    return
  }
  await chargerParametrage()
  try {
    exercices.value = await api.lire<ResumeExerciceApi[]>('budget/exercices')
  } catch {
    etat.value = 'erreur'
    return
  }
  // Par défaut, l'exercice ouvert le plus récent (la liste est du plus récent au plus ancien).
  if (!exercices.value.some((x) => x.id === courant.value)) courant.value = (exercices.value.find((x) => x.statut === 'ouvert') ?? exercices.value[0])?.id ?? ''
  if (courant.value === '') {
    etat.value = 'vide'
    return
  }
  await chargerExercice()
}
onMounted(charger)
watch(courant, () => {
  message.value = ''
  void chargerExercice()
})

/** Une saisie : commande de l'exercice avec l'empreinte de la dernière lecture ; la page est relue, refus compris (elle montre ce que le serveur retient). */
const saisir = async (commande: string, champs: Record<string, unknown>): Promise<void> => {
  const l = lecture.value
  if (l === undefined || occupe.value) return
  occupe.value = true
  message.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corpsSaisie(l.exercice.id, l.empreinte, champs))
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
  await chargerExercice()
}
</script>

<template>
  <div
    v-if="active('budget')"
    class="budget"
  >
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.erreur_chargement')"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="etat === 'vide'"
      :titre="t('budget.aucun_exercice')"
      :texte="t('budget.aucun_exercice_texte')"
    />
    <template v-else-if="lecture">
      <header class="tete">
        <div>
          <h2>
            {{ t('budget.exercice_titre', { titre: lecture.exercice.titre }) }}
            <Pill
              type="exercice"
              :code="lecture.exercice.statut"
            />
          </h2>
          <p class="intro">
            {{ t('budget.intro') }}
          </p>
        </div>
        <BasculeEdition />
        <label
          v-if="exercices.length > 1"
          class="choix"
        >
          {{ t('budget.exercice') }}
          <select
            v-model="courant"
            class="selecteur"
          >
            <option
              v-for="x in exercices"
              :key="x.id"
              :value="x.id"
            >{{ x.titre }}</option>
          </select>
        </label>
      </header>
      <p
        v-if="message !== ''"
        class="erreur"
        role="alert"
      >
        {{ message }}
      </p>
      <Onglets
        v-model="onglet"
        :onglets="onglets"
        :etiquette="t('budget.onglets')"
      >
        <ParametresExercice
          v-if="onglet === 'parametres'"
          :lecture="lecture"
          :modifiable="modifiable"
          :libelle="libelle"
          :avec-capacite="active('capacite')"
          @saisir="saisir"
          @change="chargerExercice"
        />
      </Onglets>
    </template>
  </div>
</template>

<style scoped>
.budget { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.tete { display: flex; align-items: flex-end; gap: 1rem; flex-wrap: wrap; justify-content: space-between; }
h2 { margin: 0; font-size: 1.45rem; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.intro { margin: 0.2rem 0 0; color: var(--texte-secondaire); max-width: 70rem; }
.choix { display: grid; gap: 0.3rem; font-weight: 600; }
.erreur { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-ecart); }
</style>
