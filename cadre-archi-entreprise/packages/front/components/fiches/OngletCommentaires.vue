<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { CommentaireApi } from '~/utils/fiches/types'

/** Fil de commentaires de la fiche. Ajouter est permis à tout rôle sauf lecteur ; le contrôle reste dans le use case. */
const props = defineProps<{ id: string; commentaires: readonly CommentaireApi[] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { aRole } = useSession()
const api = useApi()

const texte = ref('')
const envoi = ref(false)
const erreur = ref(false)
const peutAjouter = computed(() => aRole('architecte', 'decideur', 'porteur'))

const ajouter = async (): Promise<void> => {
  const saisie = texte.value.trim()
  if (saisie === '' || envoi.value) return
  envoi.value = true
  erreur.value = false
  try {
    await api.ecrire('commandes/ajouterCommentaire', 'POST', { id: props.id, texte: saisie })
    texte.value = ''
    emit('change')
  } catch {
    erreur.value = true
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <div class="commentaires">
    <EtatVide
      v-if="commentaires.length === 0"
      :titre="t('fiche.commentaires.aucun_titre')"
      :texte="t('fiche.commentaires.aucun_texte')"
    />
    <ul
      v-else
      class="fil"
    >
      <li
        v-for="(c, i) in commentaires"
        :key="i"
      >
        <p class="meta">
          <strong>{{ c.auteur }}</strong> · {{ date(c.date, 'long') }} ·
          <span v-if="c.source === 'manuel'">{{ t('fiche.commentaires.source_manuel') }}</span>
          <span v-else>{{ t('fiche.commentaires.source_revue', { revue: '' }) }}<IdLink :id="c.source" /></span>
        </p>
        <TexteAvecIds :texte="c.texte" />
      </li>
    </ul>
    <form
      v-if="peutAjouter"
      class="saisie"
      @submit.prevent="ajouter"
    >
      <label>
        <span class="visuel-cache">{{ t('fiche.commentaires.champ') }}</span>
        <textarea
          v-model="texte"
          rows="3"
          :placeholder="t('fiche.commentaires.champ')"
        />
      </label>
      <p
        v-if="erreur"
        role="alert"
        class="erreur"
      >
        {{ t('fiche.commentaires.erreur') }}
      </p>
      <button
        type="submit"
        :disabled="envoi || texte.trim() === ''"
      >
        {{ envoi ? t('fiche.commentaires.envoi') : t('fiche.commentaires.ajouter') }}
      </button>
    </form>
  </div>
</template>

<style scoped>
.fil { list-style: none; margin: 0 0 1.25rem; padding: 0; display: grid; gap: 1rem; }
.meta { margin: 0 0 0.25rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.saisie { display: grid; gap: 0.6rem; justify-items: start; }
textarea { font: inherit; width: min(40rem, 100%); padding: 0.5rem 0.7rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
button { font: inherit; padding: 0.45rem 1.1rem; border: 0; border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
