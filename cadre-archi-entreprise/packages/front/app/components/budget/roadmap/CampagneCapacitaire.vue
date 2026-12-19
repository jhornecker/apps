<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CapaciteTableaux from '~/components/budget/roadmap/CapaciteTableaux.vue'
import LissageCampagne from '~/components/budget/roadmap/LissageCampagne.vue'
import PanneauCapacite from '~/components/budget/roadmap/PanneauCapacite.vue'
import BarresEmpilees, { type ColonneBarres, type EntreeLegendeBarres } from '~/components/socle/BarresEmpilees.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useModeEdition } from '~/composables/useModeEdition'
import { segmentsBarre, type RoadmapCapacitaireApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap de campagne, vue Capacitaire (F09, UX-E04-F18) : le besoin en ETP des initiatives de la campagne (un seul modèle de charge, celui du budget) face à la
 * capacité totale ; panneau de détail à droite (besoin / capacité par portefeuille, message, initiatives qui ouvrent la fiche), ouvert au départ sur le premier
 * trimestre de la campagne ; ligne de lecture ; tableaux en ETP arrondis. Le lissage reste en édition, si le serveur l'annonce. Aucune règle ici.
 */
/** UX-E12-L2 : `lectureSeule` (Roadmap) masque le lissage et rend les initiatives du panneau non ouvrables ; sans elle, rien ne change dans Planifier. */
const props = withDefaults(defineProps<{ exercice: string; campagne: string | null; libelle: (code: string) => string; version: number; lectureSeule?: boolean }>(), { lectureSeule: false })
const emit = defineEmits<{ ouvrir: [id: string]; modifie: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const f = useFormatBudget()
const { edition } = useModeEdition()
const donnees = ref<RoadmapCapacitaireApi | undefined>(undefined)
const echec = ref(false)
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  try {
    const lue = await api.lireRoadmapCapacitaire({ exercice: props.exercice, campagne: props.campagne })
    if (mien !== numero) return
    donnees.value = lue
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.exercice, props.campagne, props.version], () => void charger(), { immediate: true })

const etp = (v: number): string => t('budget.roadmap.etp', { valeur: f.formaterNombre(v, 2) })
const nom = (code: string | null): string => (code === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(code))
const libelleQ = (q: string): string => t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an })
const colonnes = computed<ColonneBarres[]>(() => (donnees.value?.total.trimestres ?? []).map((q, i) => ({
  cle: q.trimestre, libelle: libelleQ(q.trimestre), alerte: q.depasse,
  segments: segmentsBarre(donnees.value?.barres[i]?.segments ?? [], nom, (p) => p, t('budget.roadmap.run_induit'), (p) => t('budget.roadmap.projetees_de', { portefeuille: p })),
})))
const legende = computed<EntreeLegendeBarres[]>(() => [
  ...(donnees.value?.legende ?? []).map((e) => ({ cle: `p-${e.portefeuille ?? '_'}`, libelle: nom(e.portefeuille), genre: 'teinte' as const, teinte: e.teinte })),
  ...(donnees.value?.campagne?.nature === 'annuelle' ? [{ cle: 'projetees', libelle: t('budget.roadmap.legende_projetees'), genre: 'clair' as const }] : []),
])
// Capacité totale du trimestre (équipes actives) : le repère suit chaque trimestre en escalier ; `valeur` (le plus haut) ne sert qu'à l'échelle.
const reperes = computed(() => (donnees.value?.total.capaciteEtp == null ? [] : [{
  cle: 'capacite', libelle: t('budget.roadmap.capacite_trimestre'), valeur: donnees.value.total.capaciteEtp, genre: 'capacite' as const,
  valeurs: donnees.value.total.trimestres.map((q) => q.capaciteEtp),
}]))
const initiale = computed(() => {
  const i = (donnees.value?.total.trimestres ?? []).findIndex((q) => q.trimestre === donnees.value?.campagne?.trimestres[0])
  return i >= 0 ? i : undefined
})
const lecture = computed(() => donnees.value?.lecture)
</script>

<template>
  <div
    class="vue-capacitaire"
    data-testid="campagne-capacitaire"
  >
    <Chargement v-if="donnees === undefined && !echec" />
    <Erreur
      v-else-if="donnees === undefined || lecture === undefined"
      :texte="t('budget.roadmap.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <div
        v-if="edition && donnees.droits.lisser && !lectureSeule"
        class="outils"
      >
        <LissageCampagne
          :exercice="exercice"
          :campagne="campagne"
          :libelle="libelle"
          @modifie="emit('modifie')"
        />
      </div>
      <GrapheEnGrand :titre="t('budget.roadmap.graphe_capacite')">
        <BarresEmpilees
          :colonnes="colonnes"
          :reperes="reperes"
          :legende="legende"
          :titre="t('budget.roadmap.graphe_capacite')"
          :formater="etp"
          detail="panneau"
          :initiale="initiale"
          :libelle-detail="t('budget.roadmap.panneau_capacite')"
          :texte-vide="t('budget.roadmap.panneau_vide')"
        >
          <template #infobulle="{ colonne, index }">
            <PanneauCapacite
              v-if="colonne"
              :donnees="donnees"
              :index="index"
              :libelle-trimestre="colonne.libelle"
              :nom="nom"
              :lecture-seule="lectureSeule"
              @ouvrir="(id) => emit('ouvrir', id)"
            />
          </template>
        </BarresEmpilees>
      </GrapheEnGrand>
      <p
        class="lecture"
        data-testid="lecture-capacite"
      >
        <template v-if="lecture.pic">
          <b>{{ t('budget.roadmap.lecture.pic') }}</b> {{ libelleQ(lecture.pic.trimestre) }} {{ etp(lecture.pic.besoin) }} ·
        </template>
        <b>{{ t('budget.roadmap.lecture.moyenne') }}</b> {{ etp(lecture.moyenne) }} ·
        <b>{{ t('budget.roadmap.lecture.engage_suivant', { annee: lecture.anneeSuivante }) }}</b>
        {{ t('budget.roadmap.lecture.etp_trimestre', { valeur: f.formaterNombre(lecture.engageSuivant, 1) }) }}.
      </p>
      <CapaciteTableaux
        :donnees="donnees"
        :libelle="libelle"
      />
    </template>
  </div>
</template>

<style scoped>
.vue-capacitaire { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .vue-capacitaire { grid-template-columns: minmax(0, 1fr); } }
.outils { display: flex; justify-content: flex-end; }
.lecture { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.lecture b { color: var(--texte); }
</style>
