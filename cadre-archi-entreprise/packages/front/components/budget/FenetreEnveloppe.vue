<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Fenêtre de fixation de l'enveloppe d'un portefeuille pour la campagne (le stylo ou le « + » à côté du montant). Elle rappelle le staffing
 * prévu (k€ et ETP) et montre le voyant vert, rouge ou gris au fil de la saisie. Le voyant de la saisie en cours est un simple aperçu : celui
 * de l'enveloppe enregistrée est celui du serveur (`GET /equipes/ecart`). L'enregistrement passe par la commande de l'exercice (le serveur valide).
 */
const props = defineProps<{ libelle: string; enveloppeK: number | null; ligne: LigneEcartEquipesApi | undefined; trimestre: string }>()
const emit = defineEmits<{ valider: [k: number | null]; equipes: []; ferme: [] }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const saisie = ref(props.enveloppeK === null ? '' : String(props.enveloppeK))
const invalide = computed(() => saisie.value.trim() !== '' && !/^\d{1,7}([.,]\d{1,3})?$/.test(saisie.value.trim()))
const k = computed<number | null>(() => (saisie.value.trim() === '' || invalide.value ? null : Number(saisie.value.trim().replace(',', '.'))))
const cout = computed(() => props.ligne?.coutTrimestre ?? null)
/** Aperçu seulement : enveloppe annuelle ÷ 4 comparée au coût facial des équipes actives du trimestre. */
const voyant = computed<'vert' | 'rouge' | 'gris'>(() => {
  if (k.value === null || cout.value === null) return 'gris'
  return k.value * 1000 / 4 >= cout.value ? 'vert' : 'rouge'
})
const ecartK = computed(() => (k.value === null || cout.value === null ? null : Math.abs(Math.round(k.value * 1000 / 4 - cout.value))))
const trimestreTexte = computed(() => props.trimestre.split('-').toReversed().join(' '))
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const valider = (): void => {
  if (invalide.value) return
  emit('valider', k.value)
  emit('ferme')
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t('budget.exercice_budgetaire.fenetre.titre', { portefeuille: libelle })"
    variante="simple"
    soumettre
    @soumet="valider"
    @ferme="emit('ferme')"
  >
    <p class="aide">
      {{ t('budget.exercice_budgetaire.fenetre.sous_titre') }}
    </p>
    <label class="champ">
      <span>{{ t('budget.exercice_budgetaire.fenetre.enveloppe') }}</span>
      <input
        v-model="saisie"
        type="text"
        inputmode="decimal"
        data-testid="saisie-enveloppe"
        :aria-invalid="invalide"
      >
    </label>
    <p
      v-if="invalide"
      role="alert"
      class="rouge"
    >
      {{ t('erreur.validation', { champ: t('budget.exercice_budgetaire.fenetre.enveloppe') }) }}
    </p>
    <section
      class="staffing"
      :aria-label="t('budget.exercice_budgetaire.fenetre.staffing')"
    >
      <p>
        {{ t('budget.exercice_budgetaire.fenetre.rappel', { trimestre: trimestreTexte, cout: cout === null ? '—' : formaterMontantK(cout), etp: ligne?.etpInternes ?? 0 }) }}
      </p>
      <p
        class="voyant"
        :class="`voyant--${voyant}`"
        role="status"
        data-testid="voyant-enveloppe"
      >
        <span
          class="pastille"
          aria-hidden="true"
        />
        <template v-if="voyant === 'gris'">
          {{ t('budget.exercice_budgetaire.voyant.gris') }}
        </template>
        <template v-else>
          {{ t(`budget.exercice_budgetaire.voyant.${voyant}`, { ecart: formaterMontantK(ecartK ?? 0) }) }}
        </template>
      </p>
      <button
        type="button"
        class="lien"
        @click="emit('equipes')"
      >
        {{ t('budget.exercice_budgetaire.fenetre.voir_equipes') }}
      </button>
    </section>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer?.()"
      >
        {{ t('action.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
      >
        {{ t('action.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.champ { display: grid; gap: 0.25rem; max-width: 14rem; }
.champ input { font: inherit; padding: 0.4rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); text-align: right; }
.rouge { color: color-mix(in srgb, var(--statut-ecart) 75%, var(--texte)); }
.staffing { margin-top: 1rem; padding: 0.75rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); }
.staffing p { margin: 0 0 0.4rem; }
.voyant { display: flex; align-items: center; gap: 0.5rem; font-weight: 600; }
.pastille { width: 0.8rem; height: 0.8rem; border-radius: 50%; background: var(--statut-brouillon); }
.voyant--vert .pastille { background: var(--statut-conforme); }
.voyant--rouge .pastille { background: var(--statut-ecart); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
.bouton { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
</style>
