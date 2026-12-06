<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CapaciteTableaux from '~/components/budget/roadmap/CapaciteTableaux.vue'
import InfobulleTrimestre from '~/components/budget/roadmap/InfobulleTrimestre.vue'
import LissageCampagne from '~/components/budget/roadmap/LissageCampagne.vue'
import BarresEmpilees, { type ColonneBarres, type EntreeLegendeBarres } from '~/components/socle/BarresEmpilees.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import Indicateur from '~/components/socle/Indicateur.vue'
import InterrupteurChoix, { type OptionChoix } from '~/components/socle/InterrupteurChoix.vue'
import Accordeon from '~/components/socle/Accordeon.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useModeEdition } from '~/composables/useModeEdition'
import { segmentsBarre, type RoadmapCapacitaireApi, type SerieChargeApi } from '~/utils/roadmap-campagne'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap de campagne, vue Capacitaire (F09) : la charge interne en ETP sur huit trimestres face à la capacité (un seul modèle de charge : celui du budget, V9-1).
 * Sélecteur de portefeuille (renvoyé au serveur), indicateurs de la série choisie, barres, message « pas de compensation », tableaux. Le lissage n'apparaît qu'en édition
 * et si le serveur l'annonce (`droits.lisser`). Aucune règle ici : on met en forme ce que le serveur calcule.
 */
const props = defineProps<{ exercice: string; portefeuille: string | null; libelle: (code: string) => string; version: number }>()
const emit = defineEmits<{ portefeuille: [code: string | null]; modifie: [] }>()
const { t } = useI18n()
const api = useApi()
const f = useFormatBudget()
const { edition } = useModeEdition()
const donnees = ref<RoadmapCapacitaireApi | undefined>(undefined)
const echec = ref(false)
let numero = 0
const charger = async (): Promise<void> => {
  const mien = ++numero
  const filtre = props.portefeuille === null ? '' : `?portefeuille=${encodeURIComponent(props.portefeuille)}`
  try {
    const lue = await api.lire<RoadmapCapacitaireApi>(`budget/exercices/${encodeURIComponent(props.exercice)}/roadmap-capacitaire${filtre}`)
    if (mien !== numero) return
    donnees.value = lue
    echec.value = false
  } catch {
    if (mien !== numero) return
    echec.value = true
  }
}
watch(() => [props.exercice, props.portefeuille, props.version], () => void charger(), { immediate: true })

const codes = computed(() => (donnees.value?.series ?? []).flatMap((s) => (s.portefeuille === null ? [] : [s.portefeuille])))
const options = computed<OptionChoix[]>(() => [{ cle: '', libelle: t('budget.roadmap.tous') }, ...codes.value.map((c) => ({ cle: c, libelle: props.libelle(c) }))])
const etp = (v: number): string => t('budget.roadmap.etp', { valeur: f.formaterNombre(v, 2) })
const serie = computed<SerieChargeApi | undefined>(() => donnees.value?.total)
const nom = (code: string | null): string => (code === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(code))
/** Segments et infobulle viennent du serveur (un segment par portefeuille, un seul avec une sélection). */
const colonnes = computed<ColonneBarres[]>(() => (serie.value?.trimestres ?? []).map((q, i) => ({
  cle: q.trimestre, libelle: t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q.trimestre).trimestre, an: partiesTrimestre(q.trimestre).an }), alerte: q.depasse,
  segments: segmentsBarre(donnees.value?.barres[i]?.segments ?? [], nom, (p) => p, t('budget.roadmap.run_induit')),
})))
const legende = computed<EntreeLegendeBarres[]>(() => (donnees.value?.legende ?? []).map((e) => ({ cle: `p-${e.portefeuille ?? '_'}`, libelle: nom(e.portefeuille), genre: 'teinte' as const, teinte: e.teinte })))
const barre = (cle: string) => donnees.value?.barres.find((b) => b.trimestre === cle)
const libelleQ = (q: string): string => t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q).trimestre, an: partiesTrimestre(q).an })
const alertes = computed(() => (props.portefeuille === null ? (donnees.value?.sansCompensation ?? []) : []))
const vide = { total: 0, reference: null, ecart: null, groupes: [], global: [] }
const reperes = computed(() => [
  ...(serie.value?.capaciteEtp == null ? [] : [{ cle: 'capacite', libelle: t('budget.roadmap.capacite'), valeur: serie.value.capaciteEtp, genre: 'capacite' as const }]),
  ...(serie.value === undefined ? [] : [{ cle: 'moyenne', libelle: t('budget.roadmap.moyenne'), valeur: serie.value.stats.moyenne, genre: 'moyenne' as const }]),
])
</script>

<template>
  <section
    class="vue-capacitaire"
    data-testid="campagne-capacitaire"
  >
    <Chargement v-if="donnees === undefined && !echec" />
    <Erreur
      v-else-if="donnees === undefined || serie === undefined"
      :texte="t('budget.roadmap.erreur_lecture')"
      @reessayer="charger"
    />
    <template v-else>
      <div class="outils">
        <InterrupteurChoix
          :model-value="portefeuille ?? ''"
          :options="options"
          :etiquette="t('budget.roadmap.selection')"
          @update:model-value="(c) => emit('portefeuille', c === '' ? null : c)"
        />
        <LissageCampagne
          v-if="edition && donnees.droits.lisser"
          :exercice="exercice"
          :portefeuille="portefeuille"
          :libelle="libelle"
          @modifie="emit('modifie')"
        />
      </div>
      <Accordeon
        v-if="alertes.length > 0"
        :titre="t('budget.roadmap.accordeon.titre')"
        :compteur="t('budget.roadmap.accordeon.compteur', alertes.length)"
        ton="alerte"
        ouvert-par-defaut
        data-testid="alertes-compensation"
      >
        <ul class="alertes">
          <li
            v-for="s in alertes"
            :key="s.trimestre"
          >
            {{ t('budget.roadmap.sans_compensation', { trimestre: libelleQ(s.trimestre), surcharges: s.surcharges.map(libelle).join(', '), sous: s.sousCharges.map(libelle).join(', ') }) }}
          </li>
        </ul>
      </Accordeon>
      <div
        class="indicateurs"
        data-testid="indicateurs-capacite"
      >
        <Indicateur
          :libelle="t('budget.roadmap.stats.pic_moyenne')"
          :valeur="`${etp(serie.stats.pic)} / ${etp(serie.stats.moyenne)}`"
          :precision="t('budget.roadmap.stats.ratio', { ratio: f.formaterNombre(serie.stats.ratioPicMoyenne, 2) })"
        />
        <Indicateur
          :libelle="t('budget.roadmap.stats.au_dessus')"
          :valeur="String(serie.stats.trimestresAuDessus)"
          :couleur="serie.stats.trimestresAuDessus > 0 ? 'ecart' : 'conforme'"
        />
        <Indicateur
          :libelle="t('budget.roadmap.stats.montee_descente')"
          :valeur="`+${f.formaterNombre(serie.stats.plusForteMontee, 2)} / ${f.formaterNombre(serie.stats.plusForteDescente, 2)}`"
          :precision="t('budget.roadmap.stats.plafond', { pct: donnees.plafondMonteePct })"
        />
        <Indicateur
          :libelle="t('budget.roadmap.stats.cout_pic')"
          :valeur="f.formaterMontantK(serie.stats.coutDuPic)"
          :precision="t('budget.roadmap.stats.temporaires', { etp: f.formaterNombre(serie.stats.etpTemporaires, 2) })"
        />
        <Indicateur
          :libelle="t('budget.roadmap.stats.tendance')"
          :valeur="t(`budget.roadmap.tendance.${serie.stats.tendance}`)"
          :precision="t(`budget.roadmap.conseil.${serie.stats.conseil}`)"
        />
      </div>
      <BarresEmpilees
        :colonnes="colonnes"
        :reperes="reperes"
        :legende="legende"
        :titre="t('budget.roadmap.graphe_capacite')"
        :formater="etp"
        detail="panneau"
        :libelle-detail="t('budget.roadmap.panneau_capacite')"
        :texte-vide="t('budget.roadmap.panneau_vide')"
      >
        <template #infobulle="{ colonne }">
          <InfobulleTrimestre
            v-if="barre(colonne.cle)"
            :libelle="colonne.libelle"
            :infobulle="barre(colonne.cle)?.infobulle ?? vide"
            :formater="etp"
            :nom="nom"
            unite="etp"
          />
        </template>
      </BarresEmpilees>
      <CapaciteTableaux
        :donnees="donnees"
        :libelle="libelle"
      />
    </template>
  </section>
</template>

<style scoped>
.vue-capacitaire { display: grid; gap: 1rem; min-width: 0; }
.outils :deep(.interrupteur) { flex-wrap: wrap; max-width: 100%; }
.outils { min-width: 0; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.5rem 1rem; }
.indicateurs { display: grid; grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr)); gap: 0.75rem; }
.indicateurs :deep(.valeur) { font-size: 1.25rem; }
.alertes { margin: 0; padding: 0.75rem 1rem 0.9rem 2rem; color: var(--texte); display: grid; gap: 0.3rem; }
</style>
