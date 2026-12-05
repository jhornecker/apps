<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import CapaciteTableaux from '~/components/budget/roadmap/CapaciteTableaux.vue'
import LissageCampagne from '~/components/budget/roadmap/LissageCampagne.vue'
import BarresEmpilees, { type ColonneBarres } from '~/components/socle/BarresEmpilees.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import IdLink from '~/components/socle/IdLink.vue'
import Indicateur from '~/components/socle/Indicateur.vue'
import InterrupteurChoix, { type OptionChoix } from '~/components/socle/InterrupteurChoix.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useModeEdition } from '~/composables/useModeEdition'
import { teintePortefeuille } from '~/utils/roadmap'
import type { RoadmapCapacitaireApi, SerieChargeApi } from '~/utils/roadmap-campagne'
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
/** « Tous » : une barre empilée par portefeuille ; un portefeuille : une seule série. */
const colonnes = computed<ColonneBarres[]>(() => (serie.value?.trimestres ?? []).map((q, i) => ({
  cle: q.trimestre, libelle: t('budget.roadmap.trimestre_court', { n: partiesTrimestre(q.trimestre).trimestre, an: partiesTrimestre(q.trimestre).an }), alerte: q.depasse,
  segments: props.portefeuille === null && (donnees.value?.series.length ?? 0) > 1
    ? (donnees.value?.series ?? []).map((s) => ({ cle: s.portefeuille ?? '_', libelle: s.portefeuille === null ? t('budget.roadmap.sans_portefeuille') : props.libelle(s.portefeuille), valeur: s.trimestres[i]?.besoin ?? 0, genre: 'teinte' as const, teinte: teintePortefeuille(codes.value, s.portefeuille ?? '') }))
    : [{ cle: 'besoin', libelle: t('budget.roadmap.besoin'), valeur: q.besoin, genre: 'teinte' as const, teinte: teintePortefeuille(codes.value, props.portefeuille ?? '') }],
})))
const reperes = computed(() => [
  ...(serie.value?.capaciteEtp == null ? [] : [{ cle: 'capacite', libelle: t('budget.roadmap.capacite'), valeur: serie.value.capaciteEtp, genre: 'capacite' as const }]),
  ...(serie.value === undefined ? [] : [{ cle: 'moyenne', libelle: t('budget.roadmap.moyenne'), valeur: serie.value.stats.moyenne, genre: 'moyenne' as const }]),
])
const trimestre = (cle: string) => serie.value?.trimestres.find((q) => q.trimestre === cle)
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
      <MessageErreur
        v-for="s in portefeuille === null ? donnees.sansCompensation : []"
        :key="s.trimestre"
        :message="t('budget.roadmap.sans_compensation', { trimestre: t('budget.roadmap.trimestre_court', { n: partiesTrimestre(s.trimestre).trimestre, an: partiesTrimestre(s.trimestre).an }), surcharges: s.surcharges.map(libelle).join(', '), sous: s.sousCharges.map(libelle).join(', ') })"
      />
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
        :titre="t('budget.roadmap.graphe_capacite')"
        :formater="etp"
      >
        <template #infobulle="{ colonne }">
          <template v-if="trimestre(colonne.cle)">
            <strong>{{ colonne.libelle }} · {{ etp(trimestre(colonne.cle)?.besoin ?? 0) }}</strong>
            <p v-if="serie.capaciteEtp !== null">
              {{ t('budget.roadmap.capacite') }} : {{ etp(serie.capaciteEtp) }} ({{ t('budget.roadmap.ecart') }} {{ f.formaterNombre((trimestre(colonne.cle)?.besoin ?? 0) - serie.capaciteEtp, 2) }})
            </p>
            <ul class="detail">
              <li
                v-for="c in trimestre(colonne.cle)?.contributeurs ?? []"
                :key="c.initiative"
              >
                <IdLink
                  :id="c.initiative"
                  :titre="c.titre"
                /> : {{ etp(c.valeur) }}
              </li>
            </ul>
          </template>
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
.detail { margin: 0.3rem 0 0; padding-left: 1rem; }
p { margin: 0.2rem 0 0; }
</style>
