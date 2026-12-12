<script setup lang="ts">
import { computed } from 'vue'
import Pill from '~/components/socle/Pill.vue'
import { useI18n } from 'vue-i18n'
import type { QuestionTableauApi } from '~/utils/chat'
import { libelleChoix, phraseQuestion } from '~/utils/source-tableau'
import { libelleChampSaisie, type FormateurSaisie } from '~/utils/saisie'

/**
 * Question directe sur un tableau (UX-E13-L5, D-L5-9) : une phrase en clair et des boutons, une à la fois. Phrase et boutons viennent des clés de
 * `chat.question.*` (le code et les clés de choix sont posés par le serveur), jamais d'un texte du modèle ; un en-tête, une cellule ou un titre cité
 * est interpolé, donc échappé. Un clic envoie la clé choisie (`reponseQuestion`) ; une question réglée montre le choix retenu, boutons figés.
 */
const props = defineProps<{ question: QuestionTableauApi; desactive: boolean }>()
const emit = defineEmits<{ choisir: [cle: string, texte: string] }>()
const { t, te, n, d } = useI18n()
const { libelle } = useParametrage()
const f = computed<FormateurSaisie>(() => ({ t: (c, p) => t(c, p ?? {}), te, n, d, portefeuille: libelle }))
const traducteur = computed(() => ({ t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te, champ: (c: string) => libelleChampSaisie(c, f.value) }))
const phrase = computed(() => phraseQuestion(props.question, traducteur.value))
const choix = computed(() => props.question.choix.map((c) => ({ cle: c.cle, texte: libelleChoix(c, traducteur.value) })))
const reglee = computed(() => props.question.reponse !== null)
</script>

<template>
  <section
    class="question"
    :class="{ reglee }"
    :aria-label="t('chat.question.titre')"
  >
    <p class="enonce">
      {{ phrase }}
    </p>
    <ul class="choix">
      <li
        v-for="c in choix"
        :key="c.cle"
      >
        <button
          type="button"
          :aria-pressed="reglee ? question.reponse === c.cle : undefined"
          :class="{ retenu: question.reponse === c.cle }"
          :disabled="reglee || desactive"
          @click="emit('choisir', c.cle, c.texte)"
        >
          {{ c.texte }}
        </button>
      </li>
    </ul>
    <p
      v-if="reglee"
      class="etat"
    >
      <Pill
        :libelle="t('chat.question.reglee')"
        couleur="conforme"
      />
    </p>
  </section>
</template>

<style scoped>
.question { min-width: 0; overflow-wrap: anywhere; margin-top: 0.6rem; padding: 0.6rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); border: 1px solid var(--bordure); }
.question.reglee { opacity: 0.85; }
.enonce { margin: 0 0 0.5rem; font-weight: 600; }
.choix { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.choix { min-width: 0; }
.choix button { max-width: 100%; text-align: left; font: inherit; font-size: 0.875rem; padding: 0.4rem 0.9rem; border-radius: 999px; border: 1px solid var(--couleur-accent); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.choix button:hover:not(:disabled) { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.choix button:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.choix button:disabled { cursor: default; border-color: var(--bordure); color: var(--texte-secondaire); }
.choix button.retenu:disabled { border-color: var(--statut-conforme); color: var(--texte); background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); font-weight: 600; }
.etat { margin: 0.5rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
</style>
