<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InsightsPlanification from '~/components/planification/InsightsPlanification.vue'
import LegendeOrigines from '~/components/planification/LegendeOrigines.vue'
import BarreComposition from '~/components/roadmap/BarreComposition.vue'
import RoadmapSimplifiee from '~/components/roadmap/RoadmapSimplifiee.vue'
import { lireErreurApi } from '~/utils/actions'
import { partiesTrimestre } from '~/utils/planification'
import { estVueRoadmap, MATURITES, type MaturiteApi, type VueRoadmapApi, type VueRoadmapEcran } from '~/utils/roadmap'
import { selectionEnCorps, selectionEnRequete } from '~/utils/scenarios'

/**
 * Roadmap (spec-roadmap › Écran : roadmap), **en lecture seule** : on la compose (un scénario par portefeuille), on la lit, on la fige
 * en cliché. Pour changer une date, on retourne dans la planification du portefeuille. Une seule lecture, `GET /roadmap/vues`, rend
 * toutes les vues (barres, badges, losanges, correspondances, insights) ; l'état de la roadmap est calculé par le serveur et toujours
 * affiché. Aucune règle ici.
 */
const { t, te } = useI18n()
const api = useApi()
const route = useRoute()
const session = useSession()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const vue = ref<VueRoadmapApi | undefined>(undefined)
const choix = ref<Record<string, string>>({})
const annee = ref<number | null>(null)
const origine = ref('')
const maturite = ref<MaturiteApi | ''>('')
const erreur = ref('')
const info = ref('')
const occupe = ref(false)
const cliche = ref(false)
const motif = ref('')
const demandee = route.query['vue']
const vueEcran = ref<VueRoadmapEcran>(estVueRoadmap(demandee) ? demandee : 'simplifiee')
const composition = ref(typeof route.query['composition'] === 'string' ? route.query['composition'] : '')

const libelleTrimestre = (q: string): string => t('planification.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  erreur.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const requete = (): string => {
  const p = new URLSearchParams()
  if (composition.value !== '') p.set('composition', composition.value)
  else {
    const s = selectionEnRequete(choix.value)
    if (s !== '') p.set('selection', s)
  }
  if (annee.value !== null) p.set('annee', String(annee.value))
  if (origine.value !== '') p.set('origine', origine.value)
  if (maturite.value !== '') p.set('maturite', maturite.value)
  const q = p.toString()
  return q === '' ? 'roadmap/vues' : `roadmap/vues?${q}`
}

const charger = async (): Promise<void> => {
  try {
    const v = await api.lire<VueRoadmapApi>(requete())
    vue.value = v
    // Le serveur dit ce qui est affiché : la sélection explicite part de là (un choix invalide est déjà remplacé par le défaut).
    choix.value = Object.fromEntries(v.selection.map((s) => [s.portefeuille, s.choix]))
    if (annee.value === null) annee.value = v.fenetre.annee
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

onMounted(async () => {
  try {
    await chargerParametrage()
  } catch {
    // Le paramétrage manquant ne bloque pas : les codes s'affichent tels quels.
  }
  const s = route.query['selection']
  if (typeof s === 'string' && s !== '') {
    choix.value = Object.fromEntries(s.split(',').flatMap((x) => { const [p, c] = x.split(':'); return p === undefined || c === undefined ? [] : [[p, c] as const] }))
  }
  const o = route.query['origine']
  if (typeof o === 'string') origine.value = o
  const m = route.query['maturite']
  if (typeof m === 'string' && (MATURITES as readonly string[]).includes(m)) maturite.value = m as MaturiteApi
  await charger()
})

const memoriserUrl = (): void => {
  try {
    const u = new URL(window.location.href)
    for (const [cle, valeur] of [['vue', vueEcran.value], ['selection', composition.value === '' ? selectionEnRequete(choix.value) : ''], ['composition', composition.value], ['origine', origine.value], ['maturite', maturite.value]] as const) {
      if (valeur === '') u.searchParams.delete(cle)
      else u.searchParams.set(cle, valeur)
    }
    window.history.replaceState(window.history.state, '', u)
  } catch {
    // Pas d'historique (rendu serveur, test) : l'écran reste valable sans l'URL.
  }
}
watch([vueEcran, vue], memoriserUrl)

const choisir = (portefeuille: string, valeur: string): void => {
  composition.value = ''
  choix.value = { ...choix.value, [portefeuille]: valeur }
  void charger()
}
watch([annee, origine, maturite], () => {
  const v = vue.value
  // Seul un changement de ce que l'utilisateur voit relance la lecture (la première lecture fixe l'année sans la relancer).
  if (etat.value === 'pret' && v !== undefined && (annee.value !== v.fenetre.annee || origine.value !== (v.filtres.origine ?? '') || maturite.value !== (v.filtres.maturite ?? ''))) void charger()
})

const comparer = async (): Promise<void> => {
  await navigateTo('/scenarios?onglet=composition')
}
const figer = async (): Promise<void> => {
  if (occupe.value || motif.value.trim() === '' || vue.value === undefined) return
  occupe.value = true
  erreur.value = ''
  try {
    const cree = await api.ecrire<{ id: string }>('commandes/creerCliche', 'POST', { motif: motif.value.trim(), selection: selectionEnCorps(Object.fromEntries(vue.value.selection.map((s) => [s.portefeuille, s.choix]))) })
    info.value = t('roadmap.actions.cliche_fait', { id: cree.id })
    cliche.value = false
    motif.value = ''
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}

const peutFiger = computed(() => session.aRole('architecte'))
const origines = computed(() => parametrage.value.origines)
const libelleOrigine = (code: string): string => (te(`code.origine.${code}`) ? t(`code.origine.${code}`) : code)
const alertesChoix = computed(() => (vue.value?.bandes ?? []).filter((b) => b.alerte !== null).map((b) => t('roadmap.composition.choix_invalide', { portefeuille: libelle(b.portefeuille) })))
const horsFenetre = computed(() => (vue.value?.bandes ?? []).reduce((s, b) => s + b.horsFenetre, 0))
const filtre = computed(() => vue.value !== undefined && (vue.value.filtres.origine !== null || vue.value.filtres.maturite !== null))
const insights = computed(() => (vue.value === undefined ? { bandeau: [], lecture: [] } : vue.value.insights.simplifiee))
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="() => { etat = 'chargement'; void charger() }"
  />
  <div
    v-else-if="vue"
    class="page"
  >
    <div class="entete">
      <label class="champ">
        <span class="sr-only">{{ t('roadmap.annee') }}</span>
        <select
          v-model="annee"
          class="selecteur"
        >
          <option
            v-for="a in vue.fenetre.annees"
            :key="a"
            :value="a"
          >{{ t('roadmap.annee_valeur', { debut: a, fin: a + 1 }) }}</option>
        </select>
      </label>
      <label class="champ">
        <span class="sr-only">{{ t('roadmap.filtres.origine') }}</span>
        <select
          v-model="origine"
          class="selecteur"
        >
          <option value="">{{ t('roadmap.filtres.origine_toutes') }}</option>
          <option
            v-for="o in origines"
            :key="o"
            :value="o"
          >{{ t('roadmap.filtres.origine_une', { origine: libelleOrigine(o) }) }}</option>
        </select>
      </label>
      <label class="champ">
        <span class="sr-only">{{ t('roadmap.filtres.maturite') }}</span>
        <select
          v-model="maturite"
          class="selecteur"
        >
          <option value="">{{ t('roadmap.filtres.maturite_toutes') }}</option>
          <option
            v-for="m in MATURITES"
            :key="m"
            :value="m"
          >{{ t('roadmap.filtres.maturite_une', { maturite: t(`roadmap.maturite.${m}`) }) }}</option>
        </select>
      </label>
      <span class="espace" />
      <button
        type="button"
        class="bouton"
        @click="comparer"
      >
        {{ t('roadmap.actions.comparer') }}
      </button>
      <button
        v-if="peutFiger"
        type="button"
        class="bouton"
        :disabled="occupe"
        @click="cliche = true"
      >
        {{ t('roadmap.actions.figer') }}
      </button>
    </div>
    <form
      v-if="cliche"
      class="dialogue"
      @submit.prevent="figer"
    >
      <label>
        {{ t('roadmap.actions.motif') }}
        <input
          v-model="motif"
          type="text"
          maxlength="500"
          required
        >
      </label>
      <button
        type="submit"
        class="bouton"
        :disabled="occupe"
      >
        {{ t('roadmap.actions.valider') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="cliche = false"
      >
        {{ t('roadmap.actions.annuler') }}
      </button>
    </form>
    <p
      v-if="info"
      class="note"
      role="status"
    >
      {{ info }}
    </p>
    <p
      v-if="erreur"
      class="alerte"
      role="alert"
    >
      {{ erreur }}
    </p>
    <BarreComposition
      v-model:vue="vueEcran"
      :choix="vue.choix"
      :selection="choix"
      :etat="vue.etat"
      :composition="vue.composition"
      :libelle-portefeuille="libelle"
      @choisir="choisir"
    />
    <p
      v-for="a in alertesChoix"
      :key="a"
      class="note"
      role="status"
    >
      {{ a }}
    </p>
    <InsightsPlanification
      :insights="insights.bandeau"
      :libelle-trimestre="libelleTrimestre"
      :libelle-portefeuille="libelle"
    />
    <Carte>
      <LegendeOrigines
        :origines="origines"
        :note="t('roadmap.legende.pointille')"
      />
      <ul class="reperes">
        <li><span class="badge-legende">{{ t('roadmap.glyphe.nontenu') }}</span> {{ t('roadmap.legende.nontenu') }}</li>
        <li><span class="badge-legende">{{ t('roadmap.glyphe.adherence') }}</span> {{ t('roadmap.legende.adherence') }}</li>
        <li><span class="losange plein" /> {{ t('roadmap.legende.porte_franchie') }}</li>
        <li><span class="losange vide" /> {{ t('roadmap.legende.porte_prevue') }}</li>
      </ul>
      <div class="defile">
        <RoadmapSimplifiee
          :vue="vue"
          :origines="origines"
          :libelle-trimestre="libelleTrimestre"
          :libelle-portefeuille="libelle"
        />
      </div>
      <p
        v-if="horsFenetre > 0"
        class="note"
      >
        {{ t('roadmap.bande.hors_fenetre', { n: horsFenetre }) }}
      </p>
      <p
        v-if="filtre"
        class="note"
        role="status"
      >
        {{ t('roadmap.filtres.affichees', { affichees: vue.affichees, total: vue.total }, vue.affichees) }}
      </p>
    </Carte>
    <InsightsPlanification
      :insights="insights.lecture"
      :titre="t('roadmap.lecture.titre')"
      :libelle-trimestre="libelleTrimestre"
      :libelle-portefeuille="libelle"
    />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.espace { flex: 1 1 auto; }
.selecteur, .bouton { font: inherit; font-size: 0.9375rem; padding: 0.45rem 0.75rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.bouton { cursor: pointer; font-weight: 500; }
.bouton:disabled { opacity: 0.55; cursor: default; }
.defile { overflow-x: auto; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.dialogue { padding: 0.9rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
.dialogue label { display: grid; gap: 0.25rem; flex: 1 1 18rem; }
.dialogue input { font: inherit; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.reperes { display: flex; flex-wrap: wrap; gap: 0.25rem 1.2rem; list-style: none; margin: 0 0 0.5rem; padding: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.reperes li { display: inline-flex; align-items: center; gap: 0.35rem; }
.badge-legende { color: var(--statut-ecart); }
.losange { display: inline-block; width: 0.6rem; height: 0.6rem; transform: rotate(45deg); border: 1.5px solid var(--texte); }
.losange.plein { background: var(--texte); }
.losange.vide { background: var(--surface); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
