<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import PastilleEtatChamp from '~/components/fiches/PastilleEtatChamp.vue'
import Carte from '~/components/socle/Carte.vue'
import Markdown from '~/components/socle/Markdown.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ZoneMarkdown from '~/components/socle/ZoneMarkdown.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { compteRenduSimule, type CompteRenduSimule } from '~/utils/assistant-d-abord'

/**
 * Compte rendu de séance proposé depuis la transcription (UX-E32-F05) : un seul geste « Proposer avec l'assistant » propose le compte rendu, les issues et les actions,
 * chacun avec le passage cité. Valider écrit le compte rendu (vraie commande `redigerCompteRendu`), un compte rendu déjà saisi n'est jamais écrasé sans geste.
 * SIMULÉ en maquette : la transcription importée, le texte proposé, les issues et les actions (non écrites : seul le compte rendu l'est). Voir `utils/assistant-d-abord.ts`.
 */
const props = defineProps<{ revue: string; titre: string; corps: string | null | undefined; sujets: readonly { id: string; titre: string }[]; peutGerer: boolean }>()
const emit = defineEmits<{ change: []; main: [] }>()
const { t } = useI18n()
const api = useApiInstances()
const { erreur, envoi, executer } = useEnvoi()
const propose = ref<CompteRenduSimule | null>(null)
const texte = ref('')
const correction = ref(false)
const dejaSaisi = computed(() => (props.corps ?? '').trim() !== '')
const proposer = (): void => {
  propose.value = compteRenduSimule(props.titre, props.sujets)
  texte.value = propose.value.markdown
  correction.value = false
}
const ecarter = (): void => { propose.value = null; correction.value = false }
const valider = async (): Promise<void> => {
  if (await executer(() => api.redigerCompteRendu({ revue: props.revue, compteRendu: texte.value }))) {
    propose.value = null
    emit('change')
  }
}
</script>

<template>
  <Carte
    :titre="t('assistant_d_abord.seance.titre')"
    data-testid="compte-rendu-propose"
  >
    <p class="aide simule">
      {{ t('assistant_d_abord.simule') }}
    </p>
    <p class="etape">
      {{ t('assistant_d_abord.seance.etape_transcription') }} · <small>{{ t('assistant_d_abord.seance.transcription_importee', { nom: 'Transcription Teams', duree: 47 }) }}</small>
    </p>
    <template v-if="!propose">
      <p class="aide">
        {{ t('assistant_d_abord.seance.aide') }}
      </p>
      <p
        v-if="dejaSaisi"
        class="aide"
      >
        {{ t('assistant_d_abord.seance.deja_saisi') }}
      </p>
      <div class="gestes">
        <button
          v-if="peutGerer"
          type="button"
          class="bouton principal"
          @click="proposer"
        >
          {{ t('assistant.bandeau.demander') }}
        </button>
        <button
          v-if="peutGerer"
          type="button"
          class="lien"
          @click="emit('main')"
        >
          {{ t('assistant_d_abord.seance.main') }}
        </button>
      </div>
    </template>
    <template v-else>
      <div class="entete">
        <strong>{{ t('assistant_d_abord.seance.propose_titre') }}</strong>
        <PastilleEtatChamp etat="propose" />
      </div>
      <ZoneMarkdown
        v-if="correction"
        id="compte-rendu-propose"
        v-model="texte"
        :libelle="t('assistant_d_abord.seance.propose_titre')"
      />
      <Markdown
        v-else
        :source="texte"
      />
      <h4>{{ t('assistant_d_abord.seance.issues') }}</h4>
      <ul>
        <li
          v-for="i in propose.issues"
          :key="i.sujet"
        >
          {{ i.sujet }} · <strong>{{ i.issue }}</strong> <small>({{ t('assistant_d_abord.seance.segment', { n: i.segment }) }})</small>
        </li>
      </ul>
      <h4>{{ t('assistant_d_abord.seance.actions') }}</h4>
      <ul>
        <li
          v-for="a in propose.actions"
          :key="a.libelle"
        >
          {{ a.libelle }} <small>({{ t('assistant_d_abord.seance.segment', { n: a.segment }) }})</small>
        </li>
      </ul>
      <div class="gestes">
        <button
          type="button"
          class="bouton principal"
          :disabled="envoi || texte.trim() === ''"
          @click="valider"
        >
          {{ t('assistant_d_abord.seance.valider') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="correction = !correction"
        >
          {{ t('assistant_d_abord.seance.corriger') }}
        </button>
        <button
          type="button"
          class="bouton"
          @click="ecarter"
        >
          {{ t('assistant_d_abord.seance.ecarter') }}
        </button>
      </div>
      <p
        v-if="dejaSaisi"
        class="aide"
      >
        {{ t('assistant_d_abord.seance.deja_saisi') }}
      </p>
    </template>
    <MessageErreur :message="erreur" />
  </Carte>
</template>

<style scoped>
.etape { margin: 0 0 0.6rem; font-weight: 600; }
.etape small { font-weight: 400; color: var(--texte-secondaire); }
.simule { font-style: italic; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.88rem; }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-bottom: 0.5rem; }
h4 { margin: 0.9rem 0 0.3rem; font-size: 0.9rem; }
ul { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.3rem; }
small { color: var(--provenance-assistant-texte); }
.gestes { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; margin-top: 0.9rem; }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); text-decoration: underline; cursor: pointer; }
</style>
