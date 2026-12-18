<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import EcartsBudget from '~/components/budget/EcartsBudget.vue'
import Carte from '~/components/socle/Carte.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { anneeDeExercice, ecartK, type ArbitrageBudgetaireApi, type Formateur } from '~/utils/budget'

/**
 * Différentiel d'une décision d'arbitrage budgétaire (fiche décision) : ce que le snapshot acté change depuis le snapshot de référence
 * (précédent acté ou officiel). Il est copié dans la décision : la fiche se lit sans le cliché. Présentation seule : tout vient du serveur.
 */
const props = defineProps<{ arbitrage: ArbitrageBudgetaireApi }>()
const { t, n } = useI18n()
const { formaterMontantK } = useFormatBudget()
const { libelle, charger } = useParametrage()
onMounted(charger)
const f: Formateur = { n: (v, format) => n(v, format), t: (cle, parametres) => t(cle, parametres ?? {}) }
const annee = computed(() => anneeDeExercice(props.arbitrage.exercice) ?? 0)
const synthese = computed(() => props.arbitrage.comparaison.synthese)
</script>

<template>
  <Carte
    :titre="t('budget.arbitrage.titre')"
    data-testid="differentiel-arbitrage"
  >
    <template #action>
      <small class="aide">{{ t('budget.arbitrage.en_k_euros') }}</small>
    </template>
    <p class="snapshot">
      {{ t('budget.arbitrage.snapshot') }} : <code>{{ arbitrage.snapshot }}</code>
    </p>
    <p
      v-if="arbitrage.depuis === null"
      class="aide"
      data-testid="premier-arbitrage"
    >
      {{ t('budget.arbitrage.premier') }}
    </p>
    <template v-else>
      <p class="depuis">
        {{ t('budget.arbitrage.depuis', { nom: arbitrage.depuis }) }}
      </p>
      <dl class="synthese">
        <div>
          <dt>{{ t('budget.arbitrage.enveloppes_modifiees') }}</dt>
          <dd data-testid="enveloppes-modifiees">
            {{ synthese.enveloppesModifiees }}
          </dd>
        </div>
        <div>
          <dt>{{ t('budget.arbitrage.initiatives_modifiees') }}</dt>
          <dd data-testid="initiatives-modifiees">
            {{ synthese.initiativesModifiees }}
          </dd>
        </div>
        <div>
          <dt>{{ t('budget.arbitrage.build', { annee }) }}</dt>
          <dd data-testid="build-arbitrage">
            {{ t('budget.arbitrage.build_valeur', { avant: formaterMontantK(synthese.buildExerciceAvant), apres: formaterMontantK(synthese.buildExerciceApres) }) }}
            <strong>{{ t('budget.format.montant_k', { valeur: ecartK(synthese.buildExerciceAvant, synthese.buildExerciceApres, f) }) }}</strong>
          </dd>
        </div>
      </dl>
      <EcartsBudget
        :comparaison="arbitrage.comparaison"
        :annee="annee"
        :avant="t('budget.comparaison.colonne.avant')"
        :apres="t('budget.comparaison.colonne.apres')"
        :libelle="libelle"
      />
    </template>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); }
.snapshot, .depuis { margin: 0 0 0.5rem; }
.synthese { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr)); gap: 0.75rem; margin: 0 0 1rem; padding: 0.8rem 1rem; border-radius: var(--rayon); background: var(--surface-douce); }
.synthese dt { color: var(--texte-secondaire); font-size: 0.84rem; }
.synthese dd { margin: 0; font-weight: 700; font-variant-numeric: tabular-nums; }
</style>
