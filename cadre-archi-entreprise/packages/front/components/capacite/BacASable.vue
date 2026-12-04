<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { hypothesesVides, type CapaciteScenarioApi, type HypothesesApi } from '~/utils/capacite'
import { trimestresDesAnnees } from '~/utils/trimestres'

/**
 * Bac à sable (L5-E01-F03) : des hypothèses « et si… » (début et durée d'un lot, exclusion, squads en plus) qui recalculent le verdict en
 * direct **sans rien écrire** dans le référentiel ni dans le scénario. Le calcul est celui du serveur ; ce composant émet les hypothèses.
 */
const props = defineProps<{ capacite: CapaciteScenarioApi; occupe: boolean }>()
const emit = defineEmits<{ change: [hypotheses: HypothesesApi] }>()
const { t } = useI18n()
const { echeance } = useFormat()

const placements = ref<Record<string, { debut: string; duree: number }>>({})
const exclus = ref<string[]>([])
const squadsEnPlus = ref(0)

const colonnes: readonly Colonne[] = [
  { cle: 'cle', libelle: t('capacite.sable.lot'), tri: false, entete: true },
  { cle: 'debut', libelle: t('capacite.sable.debut'), tri: false },
  { cle: 'duree', libelle: t('capacite.sable.duree'), tri: false },
  { cle: 'exclure', libelle: t('capacite.sable.exclure'), tri: false },
]
const lots = computed(() => props.capacite.lots.filter((l) => l.placement !== null))
const trimestres = computed(() => trimestresDesAnnees(props.capacite.annees))
const valeur = (cle: string): { debut: string; duree: number } => placements.value[cle] ?? lots.value.find((l) => l.cle === cle)?.placement ?? { debut: '', duree: 1 }

const hypotheses = (): HypothesesApi => ({
  placements: Object.entries(placements.value).map(([lot, p]) => ({ lot, debut: p.debut, duree: p.duree })),
  exclus: exclus.value,
  squads: Array.from({ length: squadsEnPlus.value }, (_, i) => ({ code: `H${String(i + 1)}`, debut: `${String(props.capacite.annee)}-01`, fin: `${String(props.capacite.annee)}-12`, gabarit: null, pretePar: null, decision: null })),
})
const actif = computed(() => !hypothesesVides(hypotheses()))
const diffuser = (): void => emit('change', hypotheses())
const changerDebut = (cle: string, debut: string): void => {
  placements.value = { ...placements.value, [cle]: { ...valeur(cle), debut } }
  diffuser()
}
const changerDuree = (cle: string, duree: number): void => {
  if (!Number.isInteger(duree) || duree < 1) return
  placements.value = { ...placements.value, [cle]: { ...valeur(cle), duree } }
  diffuser()
}
const basculer = (cle: string): void => {
  exclus.value = exclus.value.includes(cle) ? exclus.value.filter((x) => x !== cle) : [...exclus.value, cle]
  diffuser()
}
const changerSquads = (e: Event): void => {
  const v = Number((e.target as HTMLInputElement).value)
  squadsEnPlus.value = Number.isInteger(v) && v >= 0 && v <= 20 ? v : 0
  diffuser()
}
const reinitialiser = (): void => {
  placements.value = {}
  exclus.value = []
  squadsEnPlus.value = 0
  diffuser()
}
</script>

<template>
  <Carte :titre="t('capacite.sable.titre')">
    <template #action>
      <button
        v-if="actif"
        type="button"
        class="lien"
        @click="reinitialiser"
      >
        {{ t('capacite.sable.reinitialiser') }}
      </button>
    </template>
    <p class="aide">
      {{ t('capacite.sable.aide') }}
    </p>
    <p
      v-if="actif"
      class="actif"
      role="status"
    >
      {{ occupe ? t('capacite.sable.recalcul') : t('capacite.sable.actif') }}
    </p>
    <label class="squads">
      {{ t('capacite.sable.squads_en_plus') }}
      <input
        type="number"
        min="0"
        max="20"
        :value="squadsEnPlus"
        @change="changerSquads"
      >
    </label>
    <EtatVide
      v-if="lots.length === 0"
      :texte="t('capacite.sable.aucun_lot')"
    />
    <div
      v-else
      class="defilement"
    >
      <Tableau
        :colonnes="colonnes"
        :lignes="lots"
        cle-ligne="cle"
        :classe-ligne="(l) => (exclus.includes(l['cle'] as string) ? 'exclu' : undefined)"
        compact
      >
        <template #cell-cle="{ ligne }">
          <IdLink
            :id="ligne['cle'] as string"
            :titre="(ligne['titreLot'] ?? ligne['titreInitiative']) as string"
          />
        </template>
        <template #cell-debut="{ ligne }">
          <select
            :aria-label="`${t('capacite.sable.debut')} ${ligne['cle'] as string}`"
            :value="valeur(ligne['cle'] as string).debut"
            :disabled="exclus.includes(ligne['cle'] as string)"
            @change="changerDebut(ligne['cle'] as string, ($event.target as HTMLSelectElement).value)"
          >
            <option
              v-for="q in trimestres"
              :key="q"
              :value="q"
            >
              {{ echeance(q) }}
            </option>
          </select>
        </template>
        <template #cell-duree="{ ligne }">
          <input
            type="number"
            min="1"
            max="40"
            :aria-label="`${t('capacite.sable.duree')} ${ligne['cle'] as string}`"
            :value="valeur(ligne['cle'] as string).duree"
            :disabled="exclus.includes(ligne['cle'] as string)"
            @change="changerDuree(ligne['cle'] as string, Number(($event.target as HTMLInputElement).value))"
          >
        </template>
        <template #cell-exclure="{ ligne }">
          <input
            type="checkbox"
            :aria-label="`${t('capacite.sable.exclure')} ${ligne['cle'] as string}`"
            :checked="exclus.includes(ligne['cle'] as string)"
            @change="basculer(ligne['cle'] as string)"
          >
        </template>
      </Tableau>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.actif { margin: 0 0 0.75rem; color: var(--statut-attente); font-weight: 600; }
.squads { display: inline-flex; align-items: center; gap: 0.6rem; margin-bottom: 0.75rem; }
.squads input { width: 5rem; }
.defilement { overflow-x: auto; }
:deep(.exclu) { opacity: 0.55; }
select, input[type='number'] { font: inherit; padding: 0.25rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
input[type='number'] { width: 5rem; }
</style>
