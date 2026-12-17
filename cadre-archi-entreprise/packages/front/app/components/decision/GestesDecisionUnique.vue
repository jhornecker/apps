<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiRevues } from '~/api/revues'
import type { GesteDecisionApi } from '~/api/instances.types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Gestes de la décision unique (UX-E36) : « Rouvrir » une décision acceptée (ADR, arbitrage) et « Rattacher à une revue » une porte créée sans revue. Les droits et les revues
 * proposées viennent du serveur (`gestes` de `GET decisions/:id/geste`) ; le front n'en déduit rien. Rouvrir crée la décision qui remplacera celle en vigueur.
 */
const props = defineProps<{ decision: string; gestes: GesteDecisionApi['gestes'] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiRevues()
const { envoi, erreur, executer } = useEnvoi({ generique: 'geste_decision.unique.erreur' })
const message = ref('')
const ouvrirMotif = ref(false)
const motif = ref('')
const revue = ref('')
const nouvelle = ref<string | undefined>(undefined)
const rouvrir = async (): Promise<void> => {
  if (motif.value.trim() === '') return
  if (await executer(async () => { nouvelle.value = (await api.rouvrirDecision({ decision: props.decision, motif: motif.value.trim() })).id })) {
    message.value = t('geste_decision.unique.rouverte', { id: nouvelle.value ?? '' })
    ouvrirMotif.value = false
    motif.value = ''
    emit('change')
  }
}
const rattacher = async (): Promise<void> => {
  const choisie = props.gestes.rattacher.revues.find((r) => r.revue === revue.value)
  if (choisie === undefined) return
  if (await executer(() => api.rattacherDecisionRevue({ decision: props.decision, id: choisie.initiative, revue: choisie.revue }))) {
    message.value = t('geste_decision.unique.rattachee', { revue: choisie.revue })
    emit('change')
  }
}
</script>

<template>
  <section
    v-if="gestes.rouvrir.permis || gestes.rattacher.permis || message !== ''"
    class="carte"
    data-testid="gestes-decision-unique"
  >
    <p
      v-if="message !== ''"
      role="status"
      class="aide"
      data-testid="message-gestes"
    >
      {{ message }}
      <NuxtLink
        v-if="nouvelle !== undefined"
        :to="`/fiches/${nouvelle}`"
      >
        {{ t('geste_decision.unique.ouvrir_nouvelle') }}
      </NuxtLink>
    </p>
    <div
      v-if="gestes.rouvrir.permis"
      class="geste"
    >
      <button
        v-if="!ouvrirMotif"
        type="button"
        class="bouton"
        data-testid="rouvrir-decision"
        @click="ouvrirMotif = true"
      >
        {{ t('geste_decision.unique.rouvrir') }}
      </button>
      <form
        v-else
        class="motif"
        @submit.prevent="rouvrir"
      >
        <label>
          {{ t('geste_decision.unique.motif') }}
          <textarea
            v-model="motif"
            required
            maxlength="4000"
            data-testid="motif-rouvrir-decision"
          />
        </label>
        <span class="actions">
          <button
            type="button"
            class="bouton"
            @click="ouvrirMotif = false"
          >{{ t('geste_decision.unique.annuler') }}</button>
          <button
            type="submit"
            class="bouton principal"
            :disabled="envoi || motif.trim() === ''"
            data-testid="valider-rouvrir-decision"
          >{{ t('geste_decision.unique.rouvrir_valider') }}</button>
        </span>
      </form>
    </div>
    <div
      v-if="gestes.rattacher.permis"
      class="geste"
    >
      <label>
        {{ t('geste_decision.unique.rattacher_aide') }}
        <select
          v-model="revue"
          data-testid="revue-a-rattacher"
        >
          <option value="">{{ t('geste_decision.unique.choisir_revue') }}</option>
          <option
            v-for="r in gestes.rattacher.revues"
            :key="r.revue"
            :value="r.revue"
          >{{ t(`geste_decision.unique.revue_${r.type}`, { id: r.revue }) }}</option>
        </select>
      </label>
      <button
        type="button"
        class="bouton principal"
        :disabled="envoi || revue === ''"
        data-testid="rattacher-revue"
        @click="rattacher"
      >
        {{ t('geste_decision.unique.rattacher') }}
      </button>
    </div>
    <MessageErreur :message="erreur" />
  </section>
</template>

<style scoped>
.carte { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .carte { grid-template-columns: minmax(0, 1fr); } }
.geste { display: flex; flex-wrap: wrap; gap: 0.6rem; align-items: end; }
.motif { display: grid; gap: 0.5rem; width: 100%; font-weight: 600; }
@media (max-width: 56.25rem) { .motif { grid-template-columns: minmax(0, 1fr); } }
.motif label { display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .motif label { grid-template-columns: minmax(0, 1fr); } }
.motif textarea { width: 100%; box-sizing: border-box; font: inherit; font-weight: 400; min-height: 4rem; padding: 0.45rem 0.6rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.actions { display: flex; gap: 0.5rem; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.9rem; }
</style>
