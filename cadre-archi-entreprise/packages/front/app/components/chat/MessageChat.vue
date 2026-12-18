<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MessageVueApi } from '~/utils/chat'

/**
 * Un message du chat. Le texte de l'utilisateur est du texte brut (échappé, les ID cités deviennent des liens) ; celui de
 * l'assistant passe par `Markdown` (markdown-it sans HTML, puis liste blanche) : aucun HTML brut ici.
 */
const props = defineProps<{ message: MessageVueApi }>()
const { t } = useI18n()
const assistant = computed(() => props.message.role === 'assistant')
const outils = computed(() => (props.message.role === 'assistant' ? props.message.outils : []))
const libelleOutils = computed(() => outils.value.map((o) => t(`chat.outils.${o}`, o)).join(', '))
</script>

<template>
  <article
    class="message"
    :class="{ assistant, utilisateur: !assistant }"
  >
    <p class="auteur">
      {{ assistant ? t('chat.assistant') : t('chat.vous') }}
    </p>
    <div class="bulle">
      <template v-if="message.role === 'assistant'">
        <Markdown
          v-if="message.texte.trim() !== ''"
          :source="message.texte"
        />
        <p
          v-if="message.coupee"
          class="coupee"
        >
          {{ t('chat.coupee') }}
        </p>
        <slot name="blocs" />
      </template>
      <template v-else>
        <TexteAvecIds
          class="brut"
          :texte="message.texte"
        />
        <p
          v-if="message.tableauMasque"
          class="masque"
        >
          {{ t('chat.saisie_tableau_masque') }}
        </p>
      </template>
    </div>
    <p
      v-if="outils.length > 0"
      class="consulte"
    >
      {{ t('chat.consulte', { liste: libelleOutils }) }}
    </p>
  </article>
</template>

<style scoped>
.message { display: grid; gap: 0.2rem; max-width: 100%; min-width: 0; }
@media (max-width: 56.25rem) { .message { grid-template-columns: minmax(0, 1fr); } }
.message.utilisateur { justify-items: end; }
.auteur { margin: 0; font-size: 0.75rem; color: var(--texte-secondaire); }
.bulle { max-width: min(46rem, 100%); padding: 0.55rem 0.85rem; border-radius: var(--rayon); border: 1px solid var(--bordure); min-width: 0; overflow-wrap: anywhere; }
.utilisateur .bulle { background: color-mix(in srgb, var(--couleur-accent) 12%, var(--surface)); border-color: color-mix(in srgb, var(--couleur-accent) 30%, var(--bordure)); }
.assistant .bulle { background: var(--surface); }
.brut { white-space: pre-wrap; }
.bulle :deep(.markdown > :first-child) { margin-top: 0; }
.bulle :deep(.markdown > :last-child) { margin-bottom: 0; }
.bulle :deep(table) { display: block; overflow-x: auto; max-width: 100%; }
/* Tableaux de l'assistant (E14) : la table défile dans la bulle, les mots ne se coupent pas (retour à la ligne aux espaces seulement), colonnes d'au moins 6 rem. */
.bulle :deep(th), .bulle :deep(td) { overflow-wrap: normal; word-break: normal; hyphens: none; min-width: 6rem; padding: 0.25rem 0.6rem; vertical-align: top; }
.bulle :deep(th:first-child), .bulle :deep(td:first-child) { min-width: 4rem; }
.bulle :deep(a) { white-space: nowrap; }
.masque { margin: 0.35rem 0 0; font-size: 0.75rem; color: var(--texte-secondaire); }
.coupee { margin: 0.5rem 0 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.consulte { margin: 0; font-size: 0.75rem; color: var(--texte-secondaire); }
</style>
