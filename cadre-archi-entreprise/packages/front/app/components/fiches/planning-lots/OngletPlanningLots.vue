<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { VuePlanningBudgetApi } from '~/api/budget.types'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { colonnesGantt, positionBarre, trimestreAffiche } from '~/utils/planning-lots'
import TuilesPlanningBudget from './TuilesPlanningBudget.vue'

/**
 * Onglet Planning de la fiche initiative (UX-E40, maquette `docs/maquettes/wizard-opportunite/planning-budget.html`) : le calendrier est déduit des lots (RG-LOT-02),
 * jamais saisi ; le Gantt et le tableau des lots viennent du serveur (`GET /budget/initiatives/:id/planning-budget`). Les lots se créent et se règlent dans Réalisation.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ ouvrir: [onglet: string] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterMontantK } = useFormatBudget()
const vue = ref<VuePlanningBudgetApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  try {
    vue.value = await api.lirePlanningBudget({ id: props.id })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)
watch(() => props.id, charger)

const colonnes = computed(() => (vue.value?.periode == null ? [] : colonnesGantt(vue.value.periode.debut, vue.value.periode.duree)))
const barres = computed(() => {
  const v = vue.value
  if (v?.periode == null) return []
  const debut = v.periode.debut
  return v.lots.filter((l) => l.debut !== null && l.statut !== 'abandonne').map((l) => ({ lot: l, ...positionBarre(debut, l.debut as string, l.duree) }))
})
const periodeLot = (l: { debut: string | null; fin: string | null; duree: number }): string =>
  l.debut === null || l.fin === null ? '—' : l.duree > 1 ? `${trimestreAffiche(l.debut)} → ${trimestreAffiche(l.fin)}` : trimestreAffiche(l.debut)
const avant = computed(() => vue.value?.lots.filter((l) => l.avantDemarrage) ?? [])
const unSeul = computed(() => (vue.value?.lots.filter((l) => l.statut !== 'abandonne').length ?? 0) <= 1)
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur v-else-if="etat === 'erreur' || vue === undefined" />
  <div
    v-else
    class="planning-lots"
    data-testid="onglet-planning"
  >
    <TuilesPlanningBudget :vue="vue" />

    <div class="encart">
      <span class="k">{{ t('planning_lots.planning.calendrier') }}</span>
      <div v-if="vue.periode !== null">
        <b data-testid="calendrier-deduit">{{ t('planning_lots.planning.calendrier_ligne', { debut: trimestreAffiche(vue.periode.debut), fin: trimestreAffiche(vue.periode.fin), n: vue.periode.duree }) }}</b>
        <span class="pastille">{{ t('planning_lots.planning.deduit') }}</span>
      </div>
      <div v-else>
        {{ t('planning_lots.planning.calendrier_aucun') }}
      </div>
      <span class="note">{{ t('planning_lots.planning.calendrier_note') }}</span>
    </div>

    <div
      v-if="avant.length > 0"
      class="avert"
      role="status"
      data-testid="avert-avant-demarrage"
    >
      <b>{{ t('planning_lots.planning.avant_titre') }}</b>
      {{ avant.map((l) => l.titre).join(', ') }} — {{ t('planning_lots.planning.avant_corps') }}
    </div>
    <div
      v-if="vue.alertes.includes('duree_hors_borne')"
      class="avert"
      role="status"
    >
      {{ t('planning_lots.planning.hors_borne', { max: vue.dureeMaxTrimestres }) }}
    </div>

    <div
      v-if="vue.periode !== null"
      class="gantt"
      :style="{ gridTemplateColumns: `minmax(8rem, 12rem) repeat(${colonnes.length}, minmax(2.2rem, 1fr))` }"
      :aria-label="t('planning_lots.planning.gantt')"
      role="img"
    >
      <div class="h" />
      <div
        v-for="c in colonnes"
        :key="c"
        class="h"
      >
        {{ `T${c.slice(6)} ${c.slice(2, 4)}` }}
      </div>
      <div
        class="n"
        :style="{ gridRow: 2, gridColumn: 1 }"
      >
        {{ t('planning_lots.planning.initiative') }}
      </div>
      <div
        class="b i"
        :style="{ gridRow: 2, gridColumn: `2 / span ${colonnes.length}` }"
      >
        {{ t('planning_lots.planning.initiative_n', { n: vue.periode.duree }) }}
      </div>
      <template
        v-for="(b, rang) in barres"
        :key="b.lot.id"
      >
        <div :style="{ gridRow: rang + 3, gridColumn: 1 }">
          {{ b.lot.id.slice(b.lot.id.lastIndexOf('-') + 1) }} · {{ b.lot.titre }}
        </div>
        <div
          class="b"
          :class="{ w: b.lot.avantDemarrage }"
          :style="{ gridRow: rang + 3, gridColumn: `${b.colonne + 2} / span ${b.largeur}` }"
        >
          {{ b.lot.id.slice(b.lot.id.lastIndexOf('-') + 1) }}
        </div>
      </template>
    </div>
    <p
      v-else
      class="note"
    >
      {{ t('planning_lots.planning.aucun') }}
    </p>

    <div class="defile">
      <table class="t">
        <thead>
          <tr>
            <th>{{ t('planning_lots.planning.col_lot') }}</th>
            <th>{{ t('planning_lots.planning.col_periode') }}</th>
            <th>{{ t('planning_lots.planning.col_equipe') }}</th>
            <th>{{ t('planning_lots.planning.col_depend') }}</th>
            <th class="num">
              {{ t('planning_lots.planning.col_budget') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in vue.lots"
            :key="l.id"
            data-testid="ligne-lot"
          >
            <td>
              {{ l.id.slice(l.id.lastIndexOf('-') + 1) }} · {{ l.titre }}
              <span
                v-if="l.parDefaut"
                class="pastille"
              >{{ t('planning_lots.planning.par_defaut') }}</span>
            </td>
            <td>{{ periodeLot(l) }}</td>
            <td>{{ l.equipe ?? '—' }}</td>
            <td>{{ l.dependDe.length === 0 ? '—' : l.dependDe.join(', ') }}</td>
            <td class="num">
              {{ formaterMontantK(l.total) }}
            </td>
          </tr>
          <tr
            v-if="!unSeul"
            class="tot"
          >
            <td>{{ t('planning_lots.planning.build') }}</td>
            <td />
            <td />
            <td />
            <td class="num">
              {{ formaterMontantK(vue.build.total) }}
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="gestes">
      <button
        type="button"
        class="bouton"
        data-testid="ajouter-lot"
        @click="emit('ouvrir', 'realisation')"
      >
        {{ t('planning_lots.planning.ajouter') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="emit('ouvrir', 'realisation')"
      >
        {{ t('planning_lots.planning.dependance') }}
      </button>
      <span
        v-if="unSeul"
        class="note"
      >{{ t('planning_lots.planning.un_seul') }}</span>
    </div>
  </div>
</template>

<style scoped>
.planning-lots { display: grid; gap: 1rem; min-width: 0; }
.encart { background: var(--surface-douce); border-radius: var(--rayon); padding: 0.8rem 1rem; display: grid; gap: 0.3rem; }
.k { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.note { font-size: 0.8rem; color: var(--texte-secondaire); }
.pastille { display: inline-flex; padding: 0.12rem 0.55rem; border-radius: 999px; font-size: 0.76rem; font-weight: 600; background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); color: var(--statut-conforme); margin-left: 0.4rem; }
.avert { border-left: 4px solid var(--texte-attente); background: color-mix(in srgb, var(--texte-attente) 14%, var(--surface)); color: var(--texte-attente); border-radius: 8px; padding: 0.6rem 0.9rem; font-size: 0.88rem; }
.gantt { display: grid; font-size: 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon); overflow: hidden; }
.gantt > div { padding: 0.35rem 0.4rem; border-bottom: 1px solid var(--bordure); min-height: 2rem; display: flex; align-items: center; min-width: 0; }
.gantt .h { background: var(--surface-douce); font-weight: 600; color: var(--texte-secondaire); justify-content: center; }
.gantt .n { font-weight: 600; }
.gantt .b { background: var(--couleur-accent); color: #fff; border-radius: 6px; margin: 0.2rem 0; font-weight: 600; justify-content: center; min-height: 1.5rem; }
.gantt .b.i { background: var(--surface-douce); color: var(--couleur-accent); border: 1px solid var(--couleur-accent); }
.gantt .b.w { background: color-mix(in srgb, var(--texte-attente) 14%, var(--surface)); color: var(--texte-attente); border: 1px dashed var(--texte-attente); }
.defile { overflow-x: auto; }
table.t { border-collapse: collapse; width: 100%; font-size: 0.88rem; }
table.t th { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); text-align: left; padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--bordure); }
table.t td { padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
table.t tr.tot td { font-weight: 700; border-top: 2px solid var(--bordure); }
.gestes { display: flex; gap: 0.6rem; flex-wrap: wrap; align-items: center; }
</style>
