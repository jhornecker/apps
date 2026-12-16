<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { BlocQuestion } from '~/utils/chat'
import { texteRepere } from '~/utils/source'

/**
 * Question de clarification de l'assistant : les choix sont des boutons (un clic envoie le choix comme message). Le texte vient
 * du modèle : il est interpolé (échappé), jamais interprété.
 */
const props = defineProps<{ bloc: BlocQuestion; repondue: boolean; desactive: boolean }>()
const emit = defineEmits<{ choisir: [choix: string] }>()
const { t, te } = useI18n()
/** Repère de l'extrait cité (« § 2 », « Qualification · … ») ; rien pour le message en cours. */
const repere = computed(() => (props.bloc.extrait == null ? null : texteRepere(props.bloc.extrait.repere, { t: (c, p) => t(c, p ?? {}), te })))
/** Choix regroupés sous leur libellé (dans l'ordre servi) ; les choix hors groupe suivent, sans libellé. */
const groupes = computed(() => {
  const servis = props.bloc.groupes ?? []
  const dansUnGroupe = new Set(servis.flatMap((g) => g.choix))
  const autres = props.bloc.choix.filter((c) => !dansUnGroupe.has(c))
  return [...servis.map((g) => ({ libelle: g.libelle as string | null, choix: g.choix })), ...(autres.length > 0 ? [{ libelle: null, choix: autres }] : [])]
})
</script>

<template>
  <section
    class="question"
    :class="{ repondue }"
    :aria-label="t('chat.question.titre')"
  >
    <p class="enonce">
      {{ bloc.question }}
    </p>
    <p
      v-if="bloc.extrait != null"
      class="cite"
    >
      <span class="ex">{{ t('chat.source.extrait', { extrait: bloc.extrait.extrait }) }}</span>
      <span
        v-if="repere !== null"
        class="rep"
      >{{ repere }}</span>
    </p>
    <div
      v-for="(g, i) in groupes"
      :key="i"
      class="groupe"
      :role="g.libelle === null ? undefined : 'group'"
      :aria-label="g.libelle ?? undefined"
    >
      <p
        v-if="g.libelle !== null"
        class="libelle"
        aria-hidden="true"
      >
        {{ g.libelle }}
      </p>
      <ul class="choix">
        <li
          v-for="c in g.choix"
          :key="c"
        >
          <button
            type="button"
            :disabled="repondue || desactive"
            @click="emit('choisir', c)"
          >
            {{ c }}
          </button>
        </li>
      </ul>
    </div>
    <p
      v-if="!repondue && bloc.choix.length > 0"
      class="autre"
    >
      {{ t('chat.question.autre') }}
    </p>
    <p
      v-if="repondue"
      class="autre"
    >
      {{ t('chat.question.repondue') }}
    </p>
  </section>
</template>

<style scoped>
.question { margin-top: 0.6rem; padding: 0.6rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); border: 1px solid var(--bordure); }
.question.repondue { opacity: 0.75; }
.enonce { margin: 0 0 0.5rem; font-weight: 600; }
.cite { margin: 0 0 0.5rem; padding-left: 0.6rem; border-left: 3px solid var(--bordure-forte); font-size: 0.8125rem; display: grid; gap: 0.1rem; }
@media (max-width: 56.25rem) { .cite { grid-template-columns: minmax(0, 1fr); } }
.cite .ex { font-style: italic; color: var(--texte); }
.cite .rep { font-weight: 600; color: var(--texte-secondaire); }
.groupe + .groupe { margin-top: 0.5rem; }
.libelle { margin: 0 0 0.25rem; font-size: 0.78rem; color: var(--texte-secondaire); }
.choix { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.choix button { font: inherit; font-size: 0.875rem; padding: 0.4rem 0.9rem; border-radius: 999px; border: 1px solid var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.choix button:hover:not(:disabled) { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.choix button:disabled { cursor: default; border-color: var(--bordure); color: var(--texte-secondaire); }
.autre { margin: 0.5rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
