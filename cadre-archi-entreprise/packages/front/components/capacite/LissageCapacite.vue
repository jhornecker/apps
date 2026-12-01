<script setup lang="ts">
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { VueLissageApi } from '~/utils/capacite'

/**
 * Lissage automatique et dimensionnement stable (L5-E01-F04) : le placement des lots sur des squads fixes et le plus petit nombre de squads
 * stables qui tient le portefeuille dans la tolérance de retard. Calcul **déterministe du serveur** (jamais l'IA) ; le bouton « Proposer
 * un placement » en fait un nouveau scénario « Lissé ». Seule l'explication de la décision de planification est rédigée par l'assistant.
 */
const props = defineProps<{
  vue: VueLissageApi
  peutProposer: boolean
  occupe: boolean
  propose: { id: string; horsTolerance: readonly string[] } | null
  decision: { id: string; mode: 'propose' | 'indisponible' } | null
}>()
const emit = defineEmits<{ recalculer: [squads: number, tolerance: number]; proposer: [squads: number, tolerance: number]; decider: [scenario: string] }>()
const { t, n } = useI18n()
const { echeance } = useFormat()

const squads = ref(props.vue.squads)
const tolerance = ref(props.vue.tolerance)
watch(() => props.vue, (v) => {
  squads.value = v.squads
  tolerance.value = v.tolerance
})
const valide = (): boolean => Number.isInteger(squads.value) && squads.value >= 1 && squads.value <= 50 && Number.isInteger(tolerance.value) && tolerance.value >= 0 && tolerance.value <= 8
const MAX = 30
</script>

<template>
  <div class="lissage">
    <Carte :titre="t('capacite.lissage.titre')">
      <p class="aide">
        {{ t('capacite.lissage.aide') }}
      </p>
      <form
        class="controles"
        @submit.prevent="valide() && emit('recalculer', squads, tolerance)"
      >
        <label>{{ t('capacite.lissage.squads') }}<input
          v-model.number="squads"
          type="number"
          min="1"
          max="50"
        ></label>
        <label>{{ t('capacite.lissage.tolerance') }}<input
          v-model.number="tolerance"
          type="number"
          min="0"
          max="8"
        ></label>
        <button
          type="submit"
          :disabled="occupe || !valide()"
        >
          {{ t('capacite.lissage.recalculer') }}
        </button>
      </form>
      <p
        v-if="vue.stable.squads !== null"
        class="stable"
        role="status"
      >
        {{ t('capacite.lissage.stable', { squads: vue.stable.squads, tolerance: vue.tolerance, pic: vue.stable.squadsAuPicSimultane }) }}
      </p>
      <p
        v-else
        class="stable alerte"
        role="status"
      >
        {{ t('capacite.lissage.stable_aucun', { max: MAX }) }}
      </p>
    </Carte>

    <Carte :titre="t('capacite.lissage.stats', { squads: vue.squads })">
      <EtatVide
        v-if="vue.lots.length === 0"
        :texte="t('capacite.lissage.aucun_lot')"
      />
      <template v-else>
        <dl class="stats">
          <div><dt>{{ t('capacite.lissage.retard_max') }}</dt><dd>{{ n(vue.stats.retardMax) }}</dd></div>
          <div><dt>{{ t('capacite.lissage.retard_moyen') }}</dt><dd>{{ n(vue.stats.retardMoyen, 'decimal') }}</dd></div>
          <div><dt>{{ t('capacite.lissage.hors_tolerance') }}</dt><dd>{{ n(vue.stats.horsTolerance) }}</dd></div>
          <div><dt>{{ t('capacite.lissage.occupation_moyenne') }}</dt><dd>{{ n(vue.stats.occupationMoyenne, 'pourcentage') }}</dd></div>
          <div><dt>{{ t('capacite.lissage.occupation_minimale') }}</dt><dd>{{ n(vue.stats.occupationMinimale, 'pourcentage') }}</dd></div>
          <div><dt>{{ t('capacite.lissage.pic_lisse') }}</dt><dd>{{ n(vue.stats.besoinPic, 'decimal') }}</dd></div>
          <div><dt>{{ t('capacite.lissage.pic_simultane') }}</dt><dd>{{ n(vue.stats.besoinPicSimultane, 'decimal') }}</dd></div>
          <div><dt>{{ t('capacite.lissage.squads_pic') }}</dt><dd>{{ n(vue.stats.squadsAuPic) }} / {{ n(vue.stats.squadsAuPicSimultane) }}</dd></div>
        </dl>
        <div class="defilement">
          <table class="tableau">
            <thead>
              <tr>
                <th scope="col">
                  {{ t('capacite.lissage.lot') }}
                </th>
                <th scope="col">
                  {{ t('capacite.lissage.source') }}
                </th>
                <th scope="col">
                  {{ t('capacite.lissage.lisse') }}
                </th>
                <th scope="col">
                  {{ t('capacite.lissage.retard') }}
                </th>
                <th scope="col">
                  {{ t('capacite.lissage.drapeaux') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="l in vue.lots"
                :key="l.cle"
                :class="{ hors: l.horsTolerance }"
              >
                <th scope="row">
                  <IdLink
                    :id="l.cle"
                    :titre="l.titreLot ?? l.titreInitiative"
                  />
                </th>
                <td>{{ l.placementSource === null ? t('capacite.lissage.aucun') : `${echeance(l.placementSource.debut)} · ${n(l.placementSource.duree)}` }}</td>
                <td>{{ echeance(l.debut) }} · {{ n(l.duree) }}</td>
                <td>{{ l.retard > 0 ? n(l.retard) : t('capacite.lissage.aucun') }}</td>
                <td class="drapeaux">
                  <Pill
                    v-if="l.horsTolerance"
                    :libelle="t('capacite.lissage.hors')"
                    couleur="ecart"
                  />
                  <Pill
                    v-if="l.fixe"
                    :libelle="t('capacite.lissage.fixe')"
                    couleur="brouillon"
                  />
                  <Pill
                    v-if="l.extension"
                    :libelle="t('capacite.lissage.extension')"
                    couleur="attente"
                  />
                  <Pill
                    v-if="l.depasseCapacite"
                    :libelle="t('capacite.lissage.depasse')"
                    couleur="ecart"
                  />
                  <Pill
                    v-if="l.nonChiffre"
                    :libelle="t('capacite.lissage.non_chiffre')"
                    couleur="brouillon"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div
          v-if="peutProposer"
          class="proposer"
        >
          <p class="aide">
            {{ t('capacite.lissage.proposer_aide') }}
          </p>
          <button
            type="button"
            class="primaire"
            :disabled="occupe || !valide()"
            @click="emit('proposer', squads, tolerance)"
          >
            {{ t('capacite.lissage.proposer') }}
          </button>
        </div>
        <div
          v-if="propose"
          class="resultat"
          role="status"
        >
          <p>
            {{ t('capacite.lissage.propose', { id: propose.id }) }}
            <IdLink :id="propose.id" />
          </p>
          <p v-if="propose.horsTolerance.length > 0">
            {{ t('capacite.lissage.hors_tolerance_nommes', { liste: propose.horsTolerance.join(', ') }) }}
          </p>
          <template v-if="peutProposer && decision === null">
            <p class="aide">
              {{ t('capacite.lissage.decision_aide') }}
            </p>
            <button
              type="button"
              :disabled="occupe"
              @click="emit('decider', propose.id)"
            >
              {{ t('capacite.lissage.decision') }}
            </button>
          </template>
          <p v-if="decision">
            {{ t('capacite.lissage.decision_prete', { id: decision.id }) }}
            <IdLink :id="decision.id" />
            {{ decision.mode === 'propose' ? t('capacite.lissage.decision_ia') : t('capacite.lissage.decision_sans_ia') }}
          </p>
        </div>
      </template>
    </Carte>
  </div>
</template>

<style scoped>
.lissage { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.controles { display: flex; gap: 1rem; align-items: end; flex-wrap: wrap; margin-bottom: 0.75rem; }
.controles label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
input { font: inherit; padding: 0.3rem 0.4rem; width: 6rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.stable { margin: 0; font-weight: 600; color: var(--statut-conforme); }
.stable.alerte { color: var(--statut-attente); }
.stats { display: grid; grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr)); gap: 0.6rem 1.5rem; margin: 0 0 1rem; }
.stats div { display: flex; justify-content: space-between; gap: 1rem; border-bottom: 1px solid var(--bordure); padding-bottom: 0.3rem; }
.stats dt { color: var(--texte-secondaire); }
.stats dd { margin: 0; font-weight: 600; }
.defilement { overflow-x: auto; }
.tableau { width: 100%; border-collapse: collapse; }
.tableau th, .tableau td { text-align: left; padding: 0.4rem 0.6rem; border-bottom: 1px solid var(--bordure); vertical-align: middle; }
.tableau thead th { font-size: 0.8125rem; color: var(--texte-secondaire); }
.hors { background: var(--surface-douce); }
.drapeaux { display: flex; gap: 0.3rem; flex-wrap: wrap; }
.proposer, .resultat { margin-top: 1rem; }
.primaire { background: var(--couleur-accent); color: var(--couleur-sur-accent); border: none; padding: 0.5rem 1rem; border-radius: var(--rayon); cursor: pointer; font: inherit; font-weight: 600; }
.primaire:disabled { opacity: 0.6; cursor: default; }
</style>
