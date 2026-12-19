<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { VuePlanningBudgetApi } from '~/api/budget.types'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { trimestreAffiche } from '~/utils/planning-lots'
import OngletPlanningBudget from '../OngletPlanningBudget.vue'
import DialogueJeDepasse from './DialogueJeDepasse.vue'
import TuilesPlanningBudget from './TuilesPlanningBudget.vue'

/**
 * Onglet Budget de la fiche initiative (UX-E40, maquette `planning-budget.html`) : « Je dépasse / je réduis » en tête, une seule ligne d'état (Demandé → Retenu → Consommé →
 * Atterrissage, RG-BUD-04), build par lot (RG-BUD-01), run (RG-BUD-02) et répartition par trimestre (RG-BUD-03). Tout vient du serveur ; les gestes de saisie existants
 * (montants, consommé, modulation, charge des équipes, demandes) restent dans « Saisie et détail ».
 */
const props = defineProps<{ id: string; exerciceId?: string | undefined }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterMontantK, formaterNombre } = useFormatBudget()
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

const actifs = computed(() => vue.value?.lots.filter((l) => l.statut !== 'abandonne') ?? [])
const unSeul = computed(() => actifs.value.length <= 1)
const court = (lotId: string): string => lotId.slice(lotId.lastIndexOf('-') + 1)
const parAnnee = computed(() => Object.entries(vue.value?.parAnnee ?? {}).toSorted(([a], [b]) => a.localeCompare(b)).map(([a, m]) => `${a} : ${formaterMontantK(m)}`).join(' · '))
const depasse = ref(false)
const peutDepasser = computed(() => vue.value?.etat.retenu !== null && vue.value?.etat.retenu !== undefined)
const versSaisie = (): void => { document.getElementById('saisie-budget')?.scrollIntoView({ behavior: 'smooth' }) }
const apresChangement = async (): Promise<void> => { await charger(); emit('change') }
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur v-else-if="etat === 'erreur' || vue === undefined" />
  <div
    v-else
    class="budget-lots"
    data-testid="onglet-budget"
  >
    <TuilesPlanningBudget :vue="vue" />

    <section class="carte">
      <h3>{{ t('planning_lots.budget.change_titre') }}</h3>
      <div class="ligne">
        <button
          type="button"
          class="bouton principal"
          data-testid="je-depasse"
          @click="peutDepasser ? (depasse = true) : versSaisie()"
        >
          {{ t('planning_lots.budget.change_bouton') }}
        </button>
        <span class="note">{{ t('planning_lots.budget.change_note') }}</span>
      </div>
    </section>

    <DialogueJeDepasse
      v-if="depasse"
      :id="id"
      :vue="vue"
      @ferme="depasse = false"
      @fait="apresChangement"
    />

    <div
      class="etat"
      :aria-label="t('planning_lots.budget.etat')"
      data-testid="ligne-etat"
    >
      <div>
        <span class="k">{{ t('planning_lots.budget.demande') }}</span>
        <b>{{ formaterMontantK(vue.etat.demande) }}</b>
        <span class="note">{{ t('planning_lots.budget.demande_note') }}</span>
      </div>
      <div>
        <span class="k">{{ t('planning_lots.budget.retenu') }}</span>
        <b>{{ vue.etat.retenu === null ? '—' : formaterMontantK(vue.etat.retenu) }}</b>
        <span class="note">{{ vue.etat.retenu === null ? t('planning_lots.budget.retenu_aucun') : t('planning_lots.budget.retenu_note') }}</span>
      </div>
      <div>
        <span class="k">{{ t('planning_lots.budget.consomme') }}</span>
        <b>{{ formaterMontantK(vue.etat.consomme) }}</b>
        <span class="note">{{ vue.etat.releves === 0 ? t('planning_lots.budget.consomme_aucun') : t('planning_lots.budget.consomme_note', { n: vue.etat.releves }) }}</span>
      </div>
      <div>
        <span class="k">{{ t('planning_lots.budget.atterrissage') }}</span>
        <b>{{ formaterMontantK(vue.etat.atterrissage) }}</b>
        <span class="note">{{ vue.etat.retenu === null ? t('planning_lots.budget.atterrissage_note') : t('planning_lots.budget.atterrissage_retenu') }}</span>
      </div>
    </div>

    <section class="carte">
      <h3>{{ t('planning_lots.budget.build_titre') }} <span class="note">{{ t('planning_lots.budget.build_note') }}</span></h3>
      <div class="defile">
        <table
          v-if="!unSeul"
          class="t"
        >
          <thead>
            <tr>
              <th>{{ t('planning_lots.budget.col_lot') }}</th>
              <th class="num">
                {{ t('planning_lots.budget.col_capex') }}
              </th>
              <th class="num">
                {{ t('planning_lots.budget.col_opex') }}
              </th>
              <th class="num">
                {{ t('planning_lots.budget.col_total') }}
              </th>
              <th class="num">
                {{ t('planning_lots.budget.col_externe') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="l in actifs"
              :key="l.id"
            >
              <td>{{ court(l.id) }} · {{ l.titre }}</td>
              <td class="num">
                {{ formaterMontantK(l.capex) }}
              </td>
              <td class="num">
                {{ formaterMontantK(l.opex) }}
              </td>
              <td class="num">
                {{ formaterMontantK(l.total) }}
              </td>
              <td class="num">
                {{ formaterMontantK(l.externe) }}
              </td>
            </tr>
            <tr class="tot">
              <td>{{ t('planning_lots.budget.total') }}</td>
              <td class="num">
                {{ formaterMontantK(vue.build.capex) }}
              </td>
              <td class="num">
                {{ formaterMontantK(vue.build.opex) }}
              </td>
              <td class="num">
                {{ formaterMontantK(vue.build.total) }}
              </td>
              <td class="num">
                {{ formaterMontantK(vue.build.externe) }}
              </td>
            </tr>
            <tr
              v-if="vue.build.accompagnement > 0"
              class="sous"
            >
              <td>{{ t('planning_lots.budget.accompagnement') }}</td>
              <td />
              <td />
              <td class="num">
                {{ formaterMontantK(vue.build.accompagnement) }}
              </td>
              <td />
            </tr>
          </tbody>
        </table>
        <table
          v-else
          class="t"
        >
          <tbody>
            <tr>
              <td>{{ actifs[0] === undefined ? '' : `${court(actifs[0].id)} · ${actifs[0].titre}` }}</td>
              <td class="num">
                {{ t('planning_lots.budget.un_lot', { capex: formaterMontantK(vue.build.capex), opex: formaterMontantK(vue.build.opex) }) }}
              </td>
              <td class="num">
                <b>{{ formaterMontantK(vue.build.total) }}</b>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="carte">
      <h3>{{ t('planning_lots.budget.run_titre') }}</h3>
      <p v-if="vue.run !== null && vue.run.debut !== null">
        {{ t('planning_lots.budget.run_ligne', { montant: formaterMontantK(vue.run.annuel), debut: trimestreAffiche(vue.run.debut) }) }}
        <span class="note">{{ t('planning_lots.budget.run_note', { build: formaterMontantK(vue.build.total), run: formaterMontantK(vue.run.annuel), total: formaterMontantK(vue.demande) }) }}</span>
      </p>
      <p v-else>
        {{ t('planning_lots.budget.run_aucun') }}
      </p>
    </section>

    <section class="carte">
      <h3>{{ t('planning_lots.budget.repartition') }} <span class="note">{{ t('planning_lots.budget.repartition_note') }}</span></h3>
      <div class="defile">
        <table class="t">
          <thead>
            <tr>
              <th>{{ t('planning_lots.budget.col_trimestre') }}</th>
              <th v-if="!unSeul">
                {{ t('planning_lots.budget.col_lots') }}
              </th>
              <th class="num">
                {{ t('planning_lots.budget.col_prevu') }}
              </th>
              <th class="num">
                {{ t('planning_lots.budget.col_consomme') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="r in vue.repartition"
              :key="r.trimestre"
            >
              <td>{{ trimestreAffiche(r.trimestre) }}</td>
              <td v-if="!unSeul">
                {{ r.lots.map(court).join(', ') }}
              </td>
              <td class="num">
                {{ formaterMontantK(r.prevu) }}
              </td>
              <td class="num">
                {{ r.consomme === null ? '—' : formaterMontantK(r.consomme) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <span class="note">{{ parAnnee }} <template v-if="unSeul">· {{ t('planning_lots.budget.repartition_un') }}</template></span>
    </section>

    <section
      v-if="vue.charge.length > 0"
      class="carte"
      data-testid="charge-par-lot"
    >
      <h3>{{ t('planning_lots.budget.charge_titre') }} <span class="note">{{ t('planning_lots.budget.charge_note') }}</span></h3>
      <div class="defile">
        <table class="t">
          <thead>
            <tr>
              <th>{{ t('planning_lots.budget.col_lot') }}</th>
              <th>{{ t('planning_lots.budget.col_equipe') }}</th>
              <th>{{ t('planning_lots.budget.col_tj') }}</th>
              <th class="num">
                {{ t('planning_lots.budget.col_charge') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="c in vue.charge"
              :key="c.lot"
            >
              <td>{{ court(c.lot) }}</td>
              <td>{{ c.equipe ?? '—' }}</td>
              <td>
                {{ t('planning_lots.budget.tj_eur', { tj: formaterNombre(c.tj) }) }} <span class="origine">{{ t(`planning_lots.budget.origine_${c.origineTj}`) }}</span>
              </td>
              <td class="num">
                {{ t('planning_lots.budget.charge_ligne', { jours: c.jours, etp: c.etp, n: c.duree, interne: formaterMontantK(c.interne) }) }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <span class="note">{{ t('planning_lots.budget.charge_formule') }}</span>
      <span
        v-if="vue.tjmFigeLe !== null"
        class="note"
        data-testid="tjm-fige"
      >{{ t('planning_lots.budget.tj_fige', { le: vue.tjmFigeLe.slice(0, 10) }) }}</span>
    </section>

    <section
      id="saisie-budget"
      class="carte"
    >
      <h3>{{ t('planning_lots.budget.saisie') }}</h3>
      <p class="note">
        {{ t('planning_lots.budget.saisie_note') }}
      </p>
      <OngletPlanningBudget
        :id="id"
        :budget="true"
        sans-doublons
        :exercice-id="exerciceId"
        @change="apresChangement"
      />
    </section>
  </div>
</template>

<style scoped>
.budget-lots { display: grid; gap: 1rem; min-width: 0; }
.carte { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.9rem 1.1rem; display: grid; gap: 0.7rem; min-width: 0; }
.carte h3 { margin: 0; font-size: 0.95rem; }
.ligne { display: flex; gap: 0.8rem; align-items: center; flex-wrap: wrap; }
.k { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.origine { font-size: 0.76rem; color: var(--texte-secondaire); }
.note { font-size: 0.8rem; color: var(--texte-secondaire); font-weight: 400; }
.etat { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); border: 1px solid var(--bordure); border-radius: var(--rayon); overflow: hidden; }
.etat > div { padding: 0.6rem 0.8rem; border-left: 1px solid var(--bordure); display: grid; gap: 0.1rem; min-width: 0; }
.etat > div:first-child { border-left: 0; }
.etat b { font-size: 1.1rem; }
.defile { overflow-x: auto; }
table.t { border-collapse: collapse; width: 100%; font-size: 0.88rem; }
table.t th { font-size: 0.7rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; color: var(--texte-secondaire); text-align: left; padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--bordure); }
table.t td { padding: 0.4rem 0.5rem; border-bottom: 1px solid var(--bordure); vertical-align: top; }
table.t tr.tot td { font-weight: 700; border-top: 2px solid var(--bordure); }
table.t tr.sous td { color: var(--texte-secondaire); font-size: 0.82rem; }
.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
@media (max-width: 44rem) { .etat { grid-template-columns: 1fr 1fr; } }
</style>
