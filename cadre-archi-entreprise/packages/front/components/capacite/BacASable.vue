<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { hypothesesVides, trimestresDesAnnees, type CapaciteScenarioApi, type HypothesesApi } from '~/utils/capacite'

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
      <table class="tableau">
        <thead>
          <tr>
            <th scope="col">
              {{ t('capacite.sable.lot') }}
            </th>
            <th scope="col">
              {{ t('capacite.sable.debut') }}
            </th>
            <th scope="col">
              {{ t('capacite.sable.duree') }}
            </th>
            <th scope="col">
              {{ t('capacite.sable.exclure') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in lots"
            :key="l.cle"
            :class="{ exclu: exclus.includes(l.cle) }"
          >
            <th scope="row">
              <IdLink
                :id="l.cle"
                :titre="l.titreLot ?? l.titreInitiative"
              />
            </th>
            <td>
              <select
                :aria-label="`${t('capacite.sable.debut')} ${l.cle}`"
                :value="valeur(l.cle).debut"
                :disabled="exclus.includes(l.cle)"
                @change="changerDebut(l.cle, ($event.target as HTMLSelectElement).value)"
              >
                <option
                  v-for="q in trimestres"
                  :key="q"
                  :value="q"
                >
                  {{ echeance(q) }}
                </option>
              </select>
            </td>
            <td>
              <input
                type="number"
                min="1"
                max="40"
                :aria-label="`${t('capacite.sable.duree')} ${l.cle}`"
                :value="valeur(l.cle).duree"
                :disabled="exclus.includes(l.cle)"
                @change="changerDuree(l.cle, Number(($event.target as HTMLInputElement).value))"
              >
            </td>
            <td>
              <input
                type="checkbox"
                :aria-label="`${t('capacite.sable.exclure')} ${l.cle}`"
                :checked="exclus.includes(l.cle)"
                @change="basculer(l.cle)"
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.actif { margin: 0 0 0.75rem; color: var(--statut-attente); font-weight: 600; }
.squads { display: inline-flex; align-items: center; gap: 0.6rem; margin-bottom: 0.75rem; }
.squads input { width: 5rem; }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); }
.tableau thead th { font-size: 0.8125rem; color: var(--texte-secondaire); }
.exclu { opacity: 0.55; }
select, input[type='number'] { font: inherit; padding: 0.25rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
input[type='number'] { width: 5rem; }
.lien { background: none; border: none; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; font: inherit; }
</style>
