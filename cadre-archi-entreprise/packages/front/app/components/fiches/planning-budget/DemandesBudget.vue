<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { ApercuDemandeApi, DemandesInitiativeApi } from '~/api/demandes.types'
import Carte from '~/components/socle/Carte.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { lireMontantK } from '~/utils/fiches/atterrissage'

/**
 * UX-E39 : les demandes budgétaires de l'initiative et le geste « Demander un budget » (hausse ou baisse, CAPEX et OPEX dans la même demande), au comité d'investissement.
 * Le serveur sert le budget actuel, les demandes et le droit de demander ; l'accord ne change que le budget de l'initiative.
 */
const props = defineProps<{ id: string; titre: string }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiBudget()
const { formaterMontantK } = useFormatBudget()
const { erreur, executer, envoi } = useEnvoi({ generique: 'fiche.planning_budget.demandes.erreur' })

const lecture = ref<DemandesInitiativeApi | null>(null)
const apercu = ref<ApercuDemandeApi | null>(null)
const ouvert = ref(false)
const sens = ref<'hausse' | 'baisse'>('hausse')
const capex = ref('')
const opex = ref('')
const justification = ref('')
const envoye = ref(false)
const charger = async (): Promise<void> => { await executer(async () => { lecture.value = await api.lireDemandesInitiative({ id: props.id }) }) }
onMounted(charger)
const ouvrir = async (): Promise<void> => {
  sens.value = 'hausse'; capex.value = ''; opex.value = ''; justification.value = ''; envoye.value = false
  apercu.value = null
  ouvert.value = true
  await executer(async () => { apercu.value = await api.apercuDemande({ id: props.id }) })
}
/** Saisie en k€ lue en euros (`lireMontantK`). */
const k = (s: string): number => { const v = lireMontantK(s); return typeof v === 'number' && v > 0 ? v : 0 }
const total = computed(() => k(capex.value) + k(opex.value))
const invalide = computed(() => total.value <= 0 || justification.value.trim() === '')
const valider = async (): Promise<void> => {
  envoye.value = true
  if (invalide.value) return
  const ok = await executer(() => api.demanderBudget({
    id: props.id, ...(apercu.value?.exercice == null ? {} : { exercice: apercu.value.exercice }), sens: sens.value,
    capex: k(capex.value), opex: k(opex.value), justification: justification.value.trim(),
  }))
  if (ok) {
    ouvert.value = false
    await charger()
    emit('change')
  }
}
const retirer = async (decision: string): Promise<void> => {
  if (await executer(() => api.retirerDemande({ decision }))) { await charger(); emit('change') }
}
</script>

<template>
  <Carte
    :titre="t('fiche.planning_budget.demandes.titre')"
    data-testid="demandes-budget"
  >
    <template #action>
      <button
        v-if="lecture?.gestes.demander.permis === true"
        type="button"
        class="bouton principal"
        data-testid="demander-budget"
        @click="ouvrir"
      >
        {{ t('fiche.planning_budget.demandes.demander') }}
      </button>
    </template>
    <p class="aide">
      {{ t('fiche.planning_budget.demandes.aide') }}
    </p>
    <MessageErreur :message="erreur" />
    <p
      v-if="(lecture?.demandes.length ?? 0) === 0"
      class="aide"
    >
      {{ t('fiche.planning_budget.demandes.vide') }}
    </p>
    <ul
      v-else
      class="liste"
    >
      <li
        v-for="d in lecture?.demandes ?? []"
        :key="d.decision"
      >
        <NuxtLink :to="`/fiches/${d.decision}`">
          <strong>{{ d.decision }}</strong>
        </NuxtLink>
        {{ d.sens === 'baisse' ? '−' : '+' }}{{ formaterMontantK(d.montant) }} · {{ t(`comites.investissement.nature.${d.nature}`) }} · {{ t(`comites.investissement.issue.${d.statut === 'depreciee' ? 'retiree' : d.issue ?? 'soumise'}`) }}
        <button
          v-if="d.issue === null && d.statut === 'soumise' && lecture?.gestes.demander.raison !== 'role'"
          type="button"
          class="lien"
          :aria-label="t('fiche.planning_budget.demandes.retirer_aria', { id: d.decision })"
          @click="retirer(d.decision)"
        >
          {{ t('fiche.planning_budget.demandes.retirer') }}
        </button>
      </li>
    </ul>
    <Dialogue
      v-if="ouvert"
      :titre="t('fiche.planning_budget.demandes.titre_fenetre', { initiative: id, titre })"
      variante="simple"
      largeur="large"
      soumettre
      @soumet="valider"
      @ferme="ouvert = false"
    >
      <p
        v-if="apercu !== null"
        class="aide"
        data-testid="demande-apercu"
      >
        {{ t('fiche.planning_budget.demandes.actuel', { total: formaterMontantK(apercu.budget.total), capex: formaterMontantK(apercu.budget.capex), opex: formaterMontantK(apercu.budget.opex) }) }}
        <span v-if="apercu.refus !== null">· {{ t(`fiche.planning_budget.demandes.refus.${apercu.refus}`) }}</span>
      </p>
      <fieldset class="sens">
        <legend class="visuellement-cache">
          {{ t('fiche.planning_budget.demandes.sens') }}
        </legend>
        <label><input
          v-model="sens"
          type="radio"
          value="hausse"
        > {{ t('fiche.planning_budget.demandes.hausse') }}</label>
        <label><input
          v-model="sens"
          type="radio"
          value="baisse"
        > {{ t('fiche.planning_budget.demandes.baisse') }}</label>
      </fieldset>
      <label class="bloc">{{ t('fiche.planning_budget.demandes.capex') }}
        <input
          v-model="capex"
          type="text"
          inputmode="decimal"
          data-testid="demande-capex"
          :aria-invalid="envoye && total <= 0"
        ></label>
      <label class="bloc">{{ t('fiche.planning_budget.demandes.opex') }}
        <input
          v-model="opex"
          type="text"
          inputmode="decimal"
          data-testid="demande-opex"
          :aria-invalid="envoye && total <= 0"
        ></label>
      <p class="aide">
        {{ t('fiche.planning_budget.demandes.total', { montant: formaterMontantK(total) }) }}
      </p>
      <label class="bloc">{{ t('fiche.planning_budget.demandes.justification') }}
        <textarea
          v-model="justification"
          rows="4"
          data-testid="demande-justification"
          :aria-invalid="envoye && justification.trim() === ''"
        />
      </label>
      <p
        v-if="envoye && invalide"
        role="alert"
      >
        {{ t('fiche.planning_budget.demandes.invalide') }}
      </p>
      <MessageErreur :message="erreur" />
      <template #pied>
        <PiedDialogue
          :valider="t('fiche.planning_budget.demandes.envoyer')"
          :envoi="envoi"
          @annule="ouvert = false"
        />
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0; }
.liste { list-style: none; padding: 0; margin: 0.4rem 0; display: grid; gap: 0.4rem; }
.visuellement-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.sens { display: flex; gap: 1.2rem; border: 0; padding: 0; margin: 0.6rem 0; }
.bloc { display: grid; gap: 0.25rem; margin-top: 0.8rem; font-size: 0.875rem; font-weight: 600; }
.bloc input, .bloc textarea { font: inherit; font-weight: 400; width: 100%; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.bloc input[aria-invalid='true'], .bloc textarea[aria-invalid='true'] { border-color: var(--couleur-erreur, #b3261e); }
.sens label { display: inline-flex; align-items: center; gap: 0.4rem; }
[role='alert'] { color: var(--couleur-erreur, #b3261e); font-size: 0.875rem; margin: 0.5rem 0 0; }
.bouton { padding: 0.3rem 0.8rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); font: inherit; cursor: pointer; }
.bouton.principal { background: var(--couleur-accent); color: var(--surface); }
.lien { background: none; border: 0; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; font: inherit; }
</style>
