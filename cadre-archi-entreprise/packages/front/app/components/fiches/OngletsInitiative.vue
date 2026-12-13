<script setup lang="ts">
import DocumentsGouvernance from '~/components/mep/DocumentsGouvernance.vue'
import { useI18n } from 'vue-i18n'
import BlocJurisprudence from '~/components/fiches/BlocJurisprudence.vue'
import OngletCommentaires from '~/components/fiches/OngletCommentaires.vue'
import OngletDocuments from '~/components/fiches/OngletDocuments.vue'
import OngletHistorique from '~/components/fiches/OngletHistorique.vue'
import OngletLots from '~/components/fiches/OngletLots.vue'
import OngletPlanning from '~/components/fiches/OngletPlanning.vue'
import OngletQualification from '~/components/fiches/OngletQualification.vue'
import OngletSchemas from '~/components/fiches/OngletSchemas.vue'
import OngletBudget from '~/components/budget/OngletBudget.vue'
import OngletMisesEnProduction from '~/components/mep/OngletMisesEnProduction.vue'
import OngletValeur from '~/components/valeur/OngletValeur.vue'
import OngletValidation from '~/components/validation/OngletValidation.vue'
import { propsOngletValeur } from '~/utils/fiches/onglets'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Les six onglets regroupés de la fiche initiative (UX-E20) : chacun empile, sous un titre, les anciens onglets qu'il remplace. Aucun
 * écran n'est réécrit : les composants existants sont réutilisés tels quels, seul leur regroupement change.
 */
defineProps<{ fiche: FicheVue; onglet: string; budget: boolean; exerciceId?: string | undefined }>()
const emit = defineEmits<{ change: []; retour: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="regroupe">
    <template v-if="onglet === 'qualification-valeur'">
      <section aria-labelledby="g-qualification">
        <h2 id="g-qualification">
          {{ t('fiche.groupe.qualification') }}
        </h2>
        <OngletQualification
          :id="fiche.id"
          :qualification="(fiche.brut['qualification'] ?? {}) as never"
          :completude="Number(fiche.brut['completude'] ?? 0)"
          @change="emit('change')"
        />
      </section>
      <section aria-labelledby="g-valeur">
        <h2 id="g-valeur">
          {{ t('fiche.groupe.valeur') }}
        </h2>
        <OngletValeur
          v-bind="propsOngletValeur(fiche)"
          @change="emit('change')"
        />
      </section>
    </template>
    <template v-else-if="onglet === 'planning-budget'">
      <section aria-labelledby="g-planning">
        <h2 id="g-planning">
          {{ t('fiche.groupe.planning') }}
        </h2>
        <OngletPlanning
          :id="fiche.id"
          @change="emit('change')"
        />
      </section>
      <section
        v-if="budget"
        aria-labelledby="g-budget"
      >
        <h2 id="g-budget">
          {{ t('fiche.groupe.budget') }}
        </h2>
        <OngletBudget
          :id="fiche.id"
          :exercice-id="exerciceId"
          @change="emit('change')"
        />
      </section>
    </template>
    <template v-else-if="onglet === 'realisation'">
      <section aria-labelledby="g-lots">
        <h2 id="g-lots">
          {{ t('fiche.groupe.lots') }}
        </h2>
        <OngletLots :id="fiche.id" />
      </section>
      <section aria-labelledby="g-mep">
        <h2 id="g-mep">
          {{ t('fiche.groupe.mep') }}
        </h2>
        <OngletMisesEnProduction :id="fiche.id" />
      </section>
    </template>
    <template v-else-if="onglet === 'gouvernance'">
      <OngletValidation :id="fiche.id" />
      <section aria-labelledby="g-decisions">
        <h2 id="g-decisions">
          {{ t('fiche.groupe.decisions') }}
        </h2>
        <BlocJurisprudence :id="fiche.id" />
      </section>
    </template>
    <template v-else-if="onglet === 'architecture'">
      <div class="deux-colonnes deux-colonnes--architecture">
        <OngletSchemas
          :id="fiche.id"
          @change="emit('change')"
        />
        <div class="colonne-droite">
          <DocumentsGouvernance :id="fiche.id" />
        </div>
      </div>
    </template>
    <template v-else-if="onglet === 'echanges'">
      <div class="deux-colonnes">
        <section
          class="carte-onglet"
          aria-labelledby="g-commentaires"
        >
          <h2 id="g-commentaires">
            {{ t('fiche.groupe.commentaires_n', { n: fiche.commentaires.length }) }}
          </h2>
          <OngletCommentaires
            :id="fiche.id"
            :commentaires="fiche.commentaires"
            :noms="fiche.noms"
            @change="emit('change')"
          />
        </section>
        <section
          class="carte-onglet"
          aria-labelledby="g-documents"
        >
          <h2 id="g-documents">
            {{ t('fiche.groupe.documents_n', { n: fiche.piecesJointes.length }) }}
          </h2>
          <OngletDocuments
            :id="fiche.id"
            :pieces="fiche.piecesJointes"
            :noms="fiche.noms"
            @change="emit('change')"
          />
          <p class="note-onglet">
            {{ t('fiche.groupe.documents_note') }}
          </p>
        </section>
      </div>
    </template>
    <template v-else>
      <p>
        <button
          type="button"
          class="retour"
          @click="emit('retour')"
        >
          {{ t('fiche.historique_retour') }}
        </button>
      </p>
      <OngletHistorique :id="fiche.id" />
    </template>
  </div>
</template>

<style scoped>
.regroupe { display: grid; gap: 1.75rem; }
h2 { margin: 0 0 0.75rem; font-size: 1.05rem; }

.colonne-droite { display: grid; gap: 1rem; min-width: 0; }
.deux-colonnes--architecture { grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); }
.deux-colonnes { display: grid; grid-template-columns: repeat(auto-fit, minmax(22rem, 1fr)); gap: 1rem; align-items: start; }
.carte-onglet { border: 1px solid var(--couleur-bordure, #e2e8f0); border-radius: 0.75rem; padding: 1rem 1.25rem; background: var(--couleur-fond-carte, #fff); min-width: 0; }
.note-onglet { margin: 0.75rem 0 0; color: var(--couleur-texte-secondaire, #64748b); font-size: 0.9rem; }
.retour::before { content: '← '; }
.retour { font: inherit; background: none; border: 0; color: var(--couleur-accent); cursor: pointer; padding: 0; }
</style>
