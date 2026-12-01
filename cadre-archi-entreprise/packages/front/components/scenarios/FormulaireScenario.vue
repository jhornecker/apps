<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { MODES_CREATION, type LigneScenarioApi, type ModeCreation } from '~/utils/scenarios'

/**
 * Création d'un scénario : portefeuille, titre et point de départ (de zéro, des dates souhaitées, d'une copie du même portefeuille).
 * Le serveur valide et fait foi ; un refus s'affiche ici, rien n'est perdu.
 */
const props = defineProps<{ portefeuille?: string | undefined; copieDe?: string | undefined }>()
const emit = defineEmits<{ fait: [id: string]; annule: [] }>()
const { t, te } = useI18n()
const api = useApi()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()

const portefeuille = ref(props.portefeuille ?? '')
const titre = ref('')
const mode = ref<ModeCreation>(props.copieDe === undefined ? 'vide' : 'copie')
const copieDe = ref(props.copieDe ?? '')
const sources = ref<readonly LigneScenarioApi[]>([])
const erreur = ref('')
const envoi = ref(false)

const chargerSources = async (): Promise<void> => {
  sources.value = []
  if (portefeuille.value === '') return
  try {
    sources.value = await api.lire<LigneScenarioApi[]>(`scenarios?portefeuille=${encodeURIComponent(portefeuille.value)}`)
  } catch {
    sources.value = []
  }
}
onMounted(async () => {
  await chargerParametrage()
  await chargerSources()
})
watch(portefeuille, () => {
  copieDe.value = ''
  void chargerSources()
})

const valider = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  if (portefeuille.value === '' || titre.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  envoi.value = true
  try {
    const cree = await api.ecrire<{ id: string }>('commandes/creerScenario', 'POST', {
      portefeuille: portefeuille.value, titre: titre.value.trim(), mode: mode.value, ...(mode.value === 'copie' ? { copieDe: copieDe.value } : {}),
    })
    emit('fait', cree.id)
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <form
    class="formulaire"
    :aria-label="t('scenarios.creer.titre')"
    @submit.prevent="valider"
  >
    <label>
      {{ t('scenarios.creer.portefeuille') }}
      <select v-model="portefeuille">
        <option value="">{{ t('scenarios.creer.choisir') }}</option>
        <option
          v-for="p in parametrage.portefeuilles"
          :key="p.code"
          :value="p.code"
        >{{ libelle(p.code) }}</option>
        <option
          v-if="portefeuille !== '' && !parametrage.portefeuilles.some((p) => p.code === portefeuille)"
          :value="portefeuille"
        >{{ portefeuille }}</option>
      </select>
    </label>
    <label>
      {{ t('scenarios.creer.libelle_titre') }}
      <input
        v-model="titre"
        type="text"
        maxlength="200"
      >
    </label>
    <label>
      {{ t('scenarios.creer.mode') }}
      <select v-model="mode">
        <option
          v-for="m in MODES_CREATION"
          :key="m"
          :value="m"
        >{{ t(`scenarios.creer.mode_${m}`) }}</option>
      </select>
    </label>
    <label v-if="mode === 'copie'">
      {{ t('scenarios.creer.copie_de') }}
      <select v-model="copieDe">
        <option value="">{{ t('scenarios.creer.choisir') }}</option>
        <option
          v-for="s in sources"
          :key="s.id"
          :value="s.id"
        >{{ s.id }} · {{ s.titre }}</option>
      </select>
    </label>
    <p
      v-if="erreur"
      class="erreur"
      role="alert"
    >
      {{ erreur }}
    </p>
    <div class="gestes">
      <button
        type="submit"
        :disabled="envoi"
      >
        {{ t('scenarios.creer.valider') }}
      </button>
      <button
        type="button"
        @click="emit('annule')"
      >
        {{ t('scenarios.creer.annuler') }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.formulaire { display: grid; gap: 0.75rem; max-width: 32rem; margin-bottom: 1rem; }
label { display: grid; gap: 0.25rem; color: var(--texte-secondaire); }
input, select { font: inherit; padding: 0.35rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.gestes { display: flex; gap: 0.5rem; }
button { font: inherit; padding: 0.3rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
</style>
