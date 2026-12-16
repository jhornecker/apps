<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireMontantK } from '~/utils/fiches/atterrissage'

/**
 * UX-E36 : demande de rallonge au comité d'investissement. Le montant proposé est le dépassement projeté (modifiable, en k€) ;
 * la justification est obligatoire. L'envoi crée la décision d'arbitrage (serveur) ; l'aperçu à la saisie est local (seule exception : aucun calcul ne fait foi, le serveur recalcule).
 */
const props = defineProps<{ initiative: string; titre: string; budget: number; ecart: number; atterrissage: number; peutModuler: boolean }>()
const emit = defineEmits<{ moduler: []; valider: [saisie: { montant: number; justification: string; ventilation: { capex: number; opex: number } }]; ferme: [] }>()
const { t } = useI18n()
const { formaterK, formaterMontantK } = useFormatBudget()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
const montantSaisi = ref(String(Math.max(0, Math.round(props.ecart / 1_000))))
const justification = ref('')
const capex = ref('')
const nombre = (s: string): number | null => {
  const v = lireMontantK(s)
  return typeof v === 'number' ? v : null
}
const montant = computed(() => nombre(montantSaisi.value))
const montantInvalide = computed(() => montant.value === null || montant.value <= 0)
const sansJustification = computed(() => justification.value.trim() === '')
const envoye = ref(false)
const valider = (): void => {
  envoye.value = true
  if (montantInvalide.value || sansJustification.value || montant.value === null) return
  const c = Math.min(montant.value, nombre(capex.value) ?? montant.value)
  emit('valider', { montant: montant.value, justification: justification.value.trim(), ventilation: { capex: c, opex: montant.value - c } })
  emit('ferme')
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="t('fiche.planning_budget.consomme.ral_titre', { initiative, titre })"
    variante="simple"
    largeur="large"
    soumettre
    @soumet="valider"
    @ferme="emit('ferme')"
  >
    <p class="aide">
      {{ t('fiche.planning_budget.consomme.ral_aide') }}
    </p>
    <div class="trois">
      <div class="case">
        <span class="lib">{{ t('fiche.planning_budget.consomme.ral_actuel') }}</span>
        <strong>{{ formaterMontantK(budget) }}</strong>
      </div>
      <label class="case">
        <span class="lib">{{ t('fiche.planning_budget.consomme.ral_montant') }}</span>
        <input
          v-model="montantSaisi"
          type="text"
          inputmode="decimal"
          class="champ-k"
          data-testid="rallonge-montant"
          :aria-invalid="envoye && montantInvalide"
        >
        <small>{{ t('fiche.planning_budget.consomme.ral_propose') }}</small>
      </label>
      <div class="case">
        <span class="lib">{{ t('fiche.planning_budget.consomme.ral_nouveau') }}</span>
        <strong data-testid="rallonge-nouveau">{{ montant === null ? '—' : formaterMontantK(budget + montant) }}</strong>
        <small>{{ t('fiche.planning_budget.consomme.ral_si_accordee') }}</small>
      </div>
    </div>
    <p
      v-if="envoye && montantInvalide"
      role="alert"
      class="rouge"
    >
      {{ t('fiche.planning_budget.consomme.ral_montant_invalide') }}
    </p>
    <label class="bloc">
      <span class="lib">{{ t('fiche.planning_budget.consomme.ral_justification') }}</span>
      <textarea
        v-model="justification"
        rows="4"
        data-testid="rallonge-justification"
        :aria-invalid="envoye && sansJustification"
      />
    </label>
    <p
      v-if="envoye && sansJustification"
      role="alert"
      class="rouge"
    >
      {{ t('fiche.planning_budget.consomme.ral_justification_vide') }}
    </p>
    <label class="bloc ventilation">
      <span class="lib">{{ t('fiche.planning_budget.consomme.ral_ventilation') }}</span>
      <span>
        {{ t('fiche.planning_budget.consomme.ral_capex') }}
        <input
          v-model="capex"
          type="text"
          inputmode="decimal"
          class="champ-k"
          :placeholder="montant === null ? '' : formaterK(montant)"
        >
        · {{ t('fiche.planning_budget.consomme.ral_opex') }} {{ montant === null ? '—' : formaterK(montant - Math.min(montant, nombre(capex) ?? montant)) }}
      </span>
    </label>
    <p class="aide">
      {{ t('fiche.planning_budget.consomme.ral_joint', { atterrissage: formaterMontantK(atterrissage) }) }}
      <i18n-t
        v-if="peutModuler"
        keypath="fiche.planning_budget.consomme.ral_plutot"
        tag="span"
      >
        <template #lien>
          <button
            type="button"
            class="lien"
            data-testid="rallonge-vers-modulation"
            @click="emit('moduler')"
          >
            {{ t('fiche.planning_budget.consomme.ral_plutot_lien') }}
          </button>
        </template>
      </i18n-t>
    </p>
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="dialogue?.fermer?.()"
      >
        {{ t('fiche.planning_budget.consomme.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
      >
        {{ t('fiche.planning_budget.consomme.ral_envoyer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.aide { margin: 0.5rem 0; color: var(--texte-secondaire); font-size: 0.9rem; }
.trois { display: grid; grid-template-columns: repeat(3, 1fr); gap: 0.8rem; }
.case { display: grid; gap: 0.2rem; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); align-content: start; }
@media (max-width: 56.25rem) { .case { grid-template-columns: minmax(0, 1fr); } }
.case strong { font-size: 1.4rem; font-variant-numeric: tabular-nums; }
.case small { color: var(--texte-secondaire); }
.lib { font-size: 0.78rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); font-weight: 600; }
.bloc { display: grid; gap: 0.3rem; margin-top: 0.8rem; }
@media (max-width: 56.25rem) { .bloc { grid-template-columns: minmax(0, 1fr); } }
textarea { font: inherit; padding: 0.5rem 0.7rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); resize: vertical; }
.champ-k { width: 6rem; font: inherit; text-align: right; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.rouge { color: var(--texte-ecart); font-weight: 600; margin: 0.3rem 0 0; }
.lien { font: inherit; padding: 0; border: 0; background: none; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
</style>
