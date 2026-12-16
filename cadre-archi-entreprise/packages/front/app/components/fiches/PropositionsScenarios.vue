<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ScenarioProposeApi } from '~/api/instances.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { codeLot, listeDe } from '~/utils/revues-engagement'

/**
 * Scénarios proposés par l'assistant (depuis un PPTX ou un échange) : la personne garde ou retire chacun, puis un clic les écrit (`definirOptionsDecision`, origine assistant).
 * Rien n'est écrit tant qu'elle n'a pas cliqué. Un scénario que le code a refusé est montré avec sa raison : il ne se garde pas, il ne se corrige pas.
 * Mode dégradé (assistant inactif ou en échec) : aucune proposition, on dit de saisir les scénarios à la main.
 */
const props = defineProps<{ scenarios: readonly ScenarioProposeApi[]; degrade: boolean; occupe: boolean; erreur: string }>()
const emit = defineEmits<{ ecrire: [retenus: ScenarioProposeApi[]]; ignorer: [] }>()
const { t, te, locale } = useI18n()
const { formaterMontantK } = useFormatBudget()
const gardes = ref<ReadonlySet<number>>(new Set())
watch(() => props.scenarios, (liste) => { gardes.value = new Set(liste.flatMap((s, i) => (s.refus === null ? [i] : []))) }, { immediate: true })
const basculer = (i: number, e: Event): void => {
  const suite = new Set(gardes.value)
  if ((e.target as HTMLInputElement).checked) suite.add(i)
  else suite.delete(i)
  gardes.value = suite
}
const retenus = computed(() => props.scenarios.filter((_, i) => gardes.value.has(i)))
const chiffres = (s: ScenarioProposeApi): string => [
  s.montant === null ? '' : formaterMontantK(s.montant),
  s.dureeTrimestres === null ? '' : t('revue.budget.trimestres', { n: s.dureeTrimestres }, s.dureeTrimestres),
  s.lots.length === 0 ? '' : t(s.lots.length === 1 ? 'revue.budget.lot' : 'revue.budget.lots', { liste: listeDe(s.lots.map(codeLot), locale.value) }),
].filter((x) => x !== '').join(' · ')
const raison = (refus: string): string => (te(`erreur.detail.${refus}`) ? t(`erreur.detail.${refus}`) : t('revue.dossier_decision.init.propositions.refus_generique'))
</script>

<template>
  <section
    class="propositions"
    data-testid="propositions-scenarios"
    :aria-label="t('revue.dossier_decision.init.propositions.titre')"
  >
    <h3>
      {{ t('revue.dossier_decision.init.propositions.titre') }}
      <Pill
        :libelle="t('revue.dossier_decision.init.propositions.rien_ecrit')"
        couleur="brouillon"
      />
    </h3>
    <p
      v-if="degrade"
      class="note"
      role="status"
      data-testid="propositions-degrade"
    >
      {{ t('revue.dossier_decision.init.propositions.degrade') }}
    </p>
    <p
      v-else-if="scenarios.length === 0"
      class="note"
      role="status"
    >
      {{ t('revue.dossier_decision.init.propositions.aucune') }}
    </p>
    <ul v-else>
      <li
        v-for="(s, i) in scenarios"
        :key="i"
        :class="{ refuse: s.refus !== null }"
      >
        <label>
          <input
            type="checkbox"
            :checked="gardes.has(i)"
            :disabled="s.refus !== null || occupe"
            @change="basculer(i, $event)"
          >
          <strong>{{ s.titre }}</strong>
        </label>
        <p
          v-if="s.resume"
          class="note"
        >
          {{ s.resume }}
        </p>
        <p
          v-if="chiffres(s)"
          class="note"
        >
          {{ chiffres(s) }}
        </p>
        <p
          v-if="s.refus !== null"
          class="refus"
          role="status"
        >
          {{ t('revue.dossier_decision.init.propositions.refuse', { raison: raison(s.refus) }) }}
        </p>
      </li>
    </ul>
    <MessageErreur :message="erreur" />
    <p class="actions">
      <button
        v-if="!degrade && scenarios.length > 0"
        type="button"
        class="bouton principal"
        data-testid="ecrire-scenarios"
        :disabled="occupe || retenus.length === 0"
        @click="emit('ecrire', retenus)"
      >
        {{ t('revue.dossier_decision.init.propositions.ecrire', { n: retenus.length }, retenus.length) }}
      </button>
      <button
        type="button"
        class="bouton"
        :disabled="occupe"
        @click="emit('ignorer')"
      >
        {{ t(degrade || scenarios.length === 0 ? 'revue.dossier_decision.init.propositions.fermer' : 'revue.dossier_decision.init.propositions.ignorer') }}
      </button>
    </p>
  </section>
</template>

<style scoped>
.propositions { border: 1px solid var(--couleur-accent); border-radius: var(--rayon); padding: 0.75rem 1rem; background: var(--surface); display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .propositions { grid-template-columns: minmax(0, 1fr); } }
h3 { margin: 0; font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
li { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.5rem 0.75rem; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { li { grid-template-columns: minmax(0, 1fr); } }
li.refuse { opacity: 0.8; }
label { display: flex; align-items: center; gap: 0.5rem; }
p { margin: 0; }
.note { color: var(--texte-secondaire); font-size: 0.875rem; }
.refus { color: var(--texte-ecart); font-size: 0.875rem; }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; }
</style>
