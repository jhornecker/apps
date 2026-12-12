<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import FenetreEnveloppe from '~/components/budget/FenetreEnveloppe.vue'
import LignesEnveloppe from '~/components/budget/LignesEnveloppe.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { eurosVersK, kVersEuros, type LectureExerciceApi, type LigneEnveloppeApi } from '~/utils/budget'

/**
 * Carte « Enveloppe globale » en tête des paramètres (PNG 03) : le montant, le stylo (ou le « + » tant qu'elle n'est pas fixée) et le disponible pour les nouvelles
 * demandes, tels que le serveur les donne. La fenêtre est celle des portefeuilles. Un montant vide s'enregistre `null` (le serveur valide).
 * Option de ventilation activée (UX-E04-F21) : l'enveloppe se saisit en lignes CAPEX / OPEX (`LignesEnveloppe`), le total est celui du serveur ; la case de l'option est ici.
 */
const props = defineProps<{ lecture: LectureExerciceApi; modifiable: boolean; campagne: string }>()
const emit = defineEmits<{ saisir: [commande: string, champs: Record<string, unknown>] }>()
const { t } = useI18n()
const { formaterMontantK: formaterK } = useFormatBudget()
const ouverte = ref(false)
const d = computed(() => props.lecture.synthese.detail)
const enveloppeK = computed(() => eurosVersK(d.value.enveloppe))
const ventile = computed(() => props.lecture.exercice.ventilation === true)
const lignes = computed(() => props.lecture.exercice.enveloppeLignes ?? [])
const changerLignes = (liste: readonly LigneEnveloppeApi[]): void => emit('saisir', 'definirParametresExercice', { enveloppeLignes: liste })
const changerOption = (e: Event): void => emit('saisir', 'definirParametresExercice', { ventilation: (e.target as HTMLInputElement).checked })
const valider = (k: number | null): void => emit('saisir', 'definirParametresExercice', { enveloppe: k === null ? null : kVersEuros(k) })
</script>

<template>
  <section
    class="globale"
    data-testid="enveloppe-globale"
  >
    <div class="ligne">
      <h3>{{ t('budget.exercice_budgetaire.globale.titre') }}</h3>
      <span class="montant">
        {{ d.enveloppe === null ? t('socle.cellule.vide') : formaterK(d.enveloppe) }}
        <template v-if="modifiable && !ventile">
          <BoutonPlus
            v-if="d.enveloppe === null"
            petit
            :libelle="t('budget.exercice_budgetaire.globale.fixer')"
            @click="ouverte = true"
          />
          <button
            v-else
            type="button"
            class="crayon"
            :aria-label="t('budget.exercice_budgetaire.globale.modifier')"
            :title="t('budget.exercice_budgetaire.globale.modifier')"
            @click="ouverte = true"
          >
            <span aria-hidden="true">{{ t('budget.exercice_budgetaire.glyphe_modifier') }}</span>
          </button>
        </template>
      </span>
    </div>
    <p class="sous">
      {{ t('budget.exercice_budgetaire.globale.sous', { disponible: d.disponible === null ? t('socle.cellule.vide') : formaterK(d.disponible) }) }}
    </p>
    <label
      v-if="modifiable"
      class="option"
    >
      <input
        type="checkbox"
        data-testid="option-ventilation"
        :checked="ventile"
        @change="changerOption"
      >
      <span>{{ t('budget_ventile.option.libelle') }}</span>
      <small>{{ t('budget_ventile.option.aide') }}</small>
    </label>
    <LignesEnveloppe
      v-if="ventile"
      class="lignes"
      :lignes="lignes"
      :total="d.enveloppe"
      :modifiable="modifiable"
      :nom="t('budget.exercice_budgetaire.globale.titre')"
      @changer="changerLignes"
    />
    <FenetreEnveloppe
      v-if="ouverte && !ventile"
      :libelle="t('budget.exercice_budgetaire.globale.titre')"
      :enveloppe-k="enveloppeK"
      :ligne="undefined"
      trimestre=""
      :campagne="campagne"
      :globale="{ repartieK: eurosVersK(lecture.synthese.sommeEnveloppes) ?? 0, disponibleK: eurosVersK(d.disponible) }"
      @valider="valider"
      @ferme="ouverte = false"
    />
  </section>
</template>

<style scoped>
.globale { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 1rem 1.25rem; }
.ligne { display: flex; justify-content: space-between; align-items: center; gap: 1rem; }
h3 { margin: 0; font-size: 1.1rem; }
.montant { display: inline-flex; gap: 0.5rem; align-items: center; font-size: 1.5rem; font-weight: 700; }
.crayon { font: inherit; border: 0; background: none; color: var(--couleur-accent); cursor: pointer; font-size: 1.1rem; }
.sous { margin: 0.4rem 0 0; color: var(--texte-secondaire); }
.option { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.5rem; margin-top: 0.6rem; font-weight: 600; }
.option small { flex-basis: 100%; margin-left: 1.5rem; font-weight: 400; color: var(--texte-secondaire); }
.lignes { margin-top: 0.75rem; }
</style>
