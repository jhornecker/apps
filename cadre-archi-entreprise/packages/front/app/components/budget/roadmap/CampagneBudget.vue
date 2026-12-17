<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import InfobulleTrimestre from '~/components/budget/roadmap/InfobulleTrimestre.vue'
import TableauBudgetTrimestres from '~/components/budget/roadmap/TableauBudgetTrimestres.vue'
import BarresEmpilees, { type ColonneBarres, type EntreeLegendeBarres } from '~/components/socle/BarresEmpilees.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { segmentsBarre, type RoadmapBudgetApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap de campagne, vue Budget (F09, UX-E04-F18) : barres empilées par trimestre (portefeuilles, reliquats hachurés, projetées en clair dans l'annuelle, run
 * induit), la base de chaque trimestre en repère sur sa colonne ; panneau de détail à droite, ouvert au départ sur le premier trimestre de la campagne, dont
 * chaque initiative ouvre la fiche ; tableau portefeuille × trimestre ; ligne de lecture (pic, moyenne, déjà engagé sur l'exercice suivant). Tout vient du serveur.
 */
const props = defineProps<{ exercice: string; campagne: string | null; libelle: (code: string) => string; version: number }>()
const emit = defineEmits<{ ouvrir: [id: string] }>()
const { t } = useI18n()
const api = useApiBudget()
const f = useFormatBudget()
const donnees = ref<RoadmapBudgetApi | undefined>(undefined)
const echec = ref(false)
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lue = await api.lireRoadmapBudget({ exercice: props.exercice, campagne: props.campagne })
    if (mien !== numero) return
    donnees.value = lue
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.exercice, props.campagne, props.version], () => void charger(), { immediate: true })

const nom = (code: string | null): string => (code === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(code))
const libelleTrimestre = (q: string): string => t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an })
const annuelle = computed(() => donnees.value?.campagne?.nature === 'annuelle')
const colonnes = computed<ColonneBarres[]>(() => (donnees.value?.trimestres ?? []).map((q, i, tout) => ({
  cle: q.trimestre, libelle: libelleTrimestre(q.trimestre), estompee: !q.dansExercice, separateurApres: q.dansExercice && tout[i + 1]?.dansExercice === false,
  repere: donnees.value?.reperes[i] ?? null,
  segments: segmentsBarre(q.segments, nom, (p) => t('budget.roadmap.reliquats_de', { portefeuille: p }), t('budget.roadmap.run_induit'), (p) => t('budget.roadmap.projetees_de', { portefeuille: p })),
})))
/** Premier trimestre de la campagne : détaillé au départ dans le panneau. */
const initiale = computed(() => {
  const i = (donnees.value?.trimestres ?? []).findIndex((q) => q.trimestre === donnees.value?.campagne?.trimestres[0])
  return i >= 0 ? i : undefined
})
const trimestreDe = (cle: string) => donnees.value?.trimestres.find((q) => q.trimestre === cle)
const legende = computed<EntreeLegendeBarres[]>(() => [
  ...(donnees.value?.legende ?? []).map((e) => ({ cle: `p-${e.portefeuille ?? '_'}`, libelle: nom(e.portefeuille), genre: 'teinte' as const, teinte: e.teinte })),
  { cle: 'reliquats', libelle: t('budget.roadmap.legende_reliquats'), genre: 'hachure' as const },
  ...(annuelle.value ? [{ cle: 'projetees', libelle: t('budget.roadmap.legende_projetees'), genre: 'clair' as const }] : []),
  { cle: 'run', libelle: t('budget.roadmap.run_induit'), genre: 'run' as const },
  { cle: 'base', libelle: t('budget.roadmap.legende_base'), genre: 'repere' as const },
])
const vide = { total: 0, reference: null, ecart: null, groupes: [], global: [], projete: null }
const lecture = computed(() => donnees.value?.lecture)
const parTrimestre = computed(() => (donnees.value?.tableauTrimestres.total.trimestres ?? []).map((c, i) => t('budget.roadmap.lecture.trimestre', {
  trimestre: t('budget.roadmap.trimestre_seul', { n: i + 1 }), montant: f.formaterK(c.montant),
})).join(t('budget.roadmap.lecture.separateur')))
</script>

<template>
  <div
    class="vue-budget"
    data-testid="campagne-budget"
  >
    <Chargement v-if="donnees === undefined && !echec" />
    <Erreur
      v-else-if="donnees === undefined || lecture === undefined"
      :texte="t('budget.roadmap.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <GrapheEnGrand :titre="t('budget.roadmap.graphe_budget')">
        <BarresEmpilees
          :colonnes="colonnes"
          :legende="legende"
          :titre="t('budget.roadmap.graphe_budget')"
          :formater="f.formaterMontantK"
          :libelle-separateur="t('budget.roadmap.exercice_suivant')"
          detail="panneau"
          :initiale="initiale"
          :libelle-repere="t('budget.roadmap.legende_base')"
          :libelle-detail="t('budget.roadmap.panneau_budget')"
          :texte-vide="t('budget.roadmap.panneau_vide')"
        >
          <template #infobulle="{ colonne }">
            <InfobulleTrimestre
              v-if="colonne && trimestreDe(colonne.cle)"
              :libelle="colonne.libelle"
              :infobulle="trimestreDe(colonne.cle)?.infobulle ?? vide"
              :formater="f.formaterMontantK"
              :nom="nom"
              unite="budget"
              ouvrable
              @ouvrir="(id) => emit('ouvrir', id)"
            />
          </template>
        </BarresEmpilees>
      </GrapheEnGrand>
      <TableauBudgetTrimestres
        :donnees="donnees"
        :nom="nom"
      />
      <p
        class="lecture"
        data-testid="lecture-budget"
      >
        <template v-if="lecture.pic">
          <b>{{ t('budget.roadmap.lecture.pic') }}</b> {{ libelleTrimestre(lecture.pic.trimestre) }} {{ f.formaterK(lecture.pic.montant) }} ·
        </template>
        <b>{{ t('budget.roadmap.lecture.moyenne') }}</b> {{ f.formaterK(lecture.moyenne) }} ·
        <b>{{ t('budget.roadmap.lecture.engage_suivant', { annee: lecture.anneeSuivante }) }}</b>
        {{ f.formaterMontantK(lecture.engageSuivant) }}.
        {{ t('budget.roadmap.lecture.par_trimestre', { detail: parTrimestre }) }}
      </p>
    </template>
  </div>
</template>

<style scoped>
.vue-budget { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .vue-budget { grid-template-columns: minmax(0, 1fr); } }
.lecture { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.lecture b { color: var(--texte); }
</style>
