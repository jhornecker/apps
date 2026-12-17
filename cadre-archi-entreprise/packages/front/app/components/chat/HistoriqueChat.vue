<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { ResumeConversationApi } from '~/utils/chat'

/** Liste des conversations de l'utilisateur (elles ne sont visibles que de lui) : ouvrir, supprimer. */
defineProps<{ conversations: readonly ResumeConversationApi[]; courante: string | null }>()
const emit = defineEmits<{ ouvrir: [id: string]; supprimer: [id: string] }>()
const { t, d } = useI18n()
</script>

<template>
  <div class="historique">
    <EtatVide
      v-if="conversations.length === 0"
      :titre="t('chat.historique')"
      :texte="t('chat.historique_vide')"
    />
    <ul v-else>
      <li
        v-for="c in conversations"
        :key="c.id"
        :class="{ courante: c.id === courante }"
      >
        <button
          type="button"
          class="ouvrir"
          :aria-current="c.id === courante ? 'true' : undefined"
          @click="emit('ouvrir', c.id)"
        >
          <span class="titre">{{ c.titre === '' ? t('chat.sans_titre') : c.titre }}</span>
          <span class="meta">{{ d(new Date(c.modifieLe), 'court') }} · {{ t('chat.nb_messages', { n: c.messages }) }}</span>
        </button>
        <button
          type="button"
          class="suppr"
          :aria-label="t('chat.supprimer_libelle', { titre: c.titre === '' ? t('chat.sans_titre') : c.titre })"
          @click="emit('supprimer', c.id)"
        >
          {{ t('chat.supprimer') }}
        </button>
      </li>
    </ul>
  </div>
</template>

<style scoped>
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
li { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.4rem; align-items: center; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
li.courante { border-color: var(--couleur-accent); }
.ouvrir { display: grid; text-align: left; gap: 0.1rem; padding: 0.55rem 0.8rem; font: inherit; color: var(--texte); background: none; border: 0; cursor: pointer; min-width: 0; }
@media (max-width: 56.25rem) { .ouvrir { grid-template-columns: minmax(0, 1fr); } }
.titre { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.meta { font-size: 0.75rem; color: var(--texte-secondaire); }
.suppr { margin-right: 0.5rem; font: inherit; font-size: 0.8125rem; padding: 0.25rem 0.6rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte-secondaire); cursor: pointer; }
.suppr:hover { border-color: var(--statut-ecart); color: var(--texte-ecart); }
</style>
