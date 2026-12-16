<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { ComplementsExerciceApi, SyntheseExerciceApi } from '~/utils/budget'
import { sensEcartCampagne, type AtterrissageApi } from '~/utils/exercice-campagnes'

/** Cartouche de l'écran Exercice (F16) : enveloppe, charges fixes, reliquats, disponible (et par mois) et atterrissage, tels que le serveur les donne : rien n'est additionné ni divisé ici. */
const props = defineProps<{ annee: number; synthese: SyntheseExerciceApi; complements: ComplementsExerciceApi; atterrissage: AtterrissageApi }>()
const { t } = useI18n()
const { formaterK, formaterMontantK, resteOuDepassement, partAbsolue } = useFormatBudget()
const d = computed(() => props.synthese.detail)
const sens = computed(() => sensEcartCampagne(props.atterrissage.ecart))
</script>

<template>
  <section
    class="cartouche"
    :aria-label="t('budget.exercice_campagnes.cartouche.titre')"
    data-testid="cartouche-campagnes"
  >
    <div>
      <span class="k">{{ t('budget.exercice_campagnes.cartouche.enveloppe') }}</span>
      <span class="grand">{{ d.enveloppe === null ? t('budget.exercice_campagnes.cartouche.non_saisie') : formaterMontantK(d.enveloppe) }}</span>
      <span class="m">{{ t('budget.exercice_campagnes.cartouche.enveloppe_precision', { annee }) }}</span>
    </div>
    <div>
      <span class="k">{{ t('budget.exercice_campagnes.cartouche.charges') }}</span>
      <span class="grand">{{ formaterMontantK(complements.chargesFixes) }}</span>
      <span class="m">{{ t('budget.exercice_campagnes.cartouche.charges_precision', { structure: formaterK(d.fraisStructure), run: formaterK(d.runExistant) }) }}</span>
    </div>
    <div>
      <span class="k">{{ t('budget.exercice_campagnes.cartouche.reliquats') }}</span>
      <span class="grand">{{ formaterMontantK(d.reliquatsEngages) }}</span>
      <span class="m">{{ t('budget.exercice_campagnes.cartouche.reliquats_precision', { annee }) }}</span>
    </div>
    <div class="fort">
      <span class="k">{{ t('budget.exercice_campagnes.cartouche.disponible') }}</span>
      <span class="grand accent">{{ d.disponible === null ? t('budget.exercice_campagnes.cartouche.sans_disponible') : formaterMontantK(d.disponible) }}</span>
      <span
        v-if="complements.disponibleParMois !== null"
        class="m"
      >{{ t('budget.exercice_campagnes.cartouche.par_mois', { montant: formaterMontantK(complements.disponibleParMois) }) }}</span>
    </div>
    <div class="fort">
      <span class="k">{{ t('budget.exercice_campagnes.cartouche.atterrissage') }}</span>
      <span
        class="grand"
        :class="sens"
        data-testid="atterrissage-total"
      >{{ atterrissage.total === null ? t('budget.exercice_campagnes.cartouche.sans_disponible') : formaterMontantK(atterrissage.total) }}</span>
      <span
        v-if="atterrissage.total !== null"
        class="m"
      >{{ t('budget.exercice_campagnes.cartouche.atterrissage_precision', { ecart: resteOuDepassement(atterrissage.ecart), pourcent: partAbsolue(atterrissage.ecartPart) }) }}</span>
    </div>
  </section>
</template>

<style scoped>
.cartouche { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(10.5rem, 100%), 1fr)); gap: 0.75rem; }
.cartouche > div { display: grid; gap: 0.2rem; align-content: start; padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
@media (max-width: 56.25rem) { .cartouche > div { grid-template-columns: minmax(0, 1fr); } }
.cartouche > .fort { border-color: var(--couleur-accent); }
.k { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.grand { font-size: 1.35rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.accent { color: var(--couleur-accent); }
.depasse { color: var(--texte-ecart); }
.sous { color: var(--statut-conforme); }
.m { font-size: 0.82rem; color: var(--texte-secondaire); }
</style>
