<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import type { CommentaireApi } from '~/utils/fiches/types'
import NomPersonne from '~/components/socle/NomPersonne.vue'
import { hauteurAuto, initiales, nomAffiche, type NomsApi } from '~/utils/personnes'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Fil de commentaires de la fiche. Ajouter est permis à tout rôle sauf lecteur ; le contrôle reste dans le use case.
 * La zone de saisie occupe toute la largeur, grandit avec le texte (bornée) et s'envoie par Ctrl ou Cmd + Entrée.
 */
const props = defineProps<{ id: string; commentaires: readonly CommentaireApi[]; noms?: NomsApi }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { aRole, etat } = useSession()
const api = useApiObjets()

const texte = ref('')
const envoi = ref(false)
const erreur = ref(false)
const zone = ref<HTMLTextAreaElement | null>(null)
const peutAjouter = computed(() => aRole('architecte', 'decideur', 'porteur'))
const MIN_PX = 76
const MAX_PX = 280

/** Ajuste la hauteur au contenu (CSSOM : permis par la CSP, contrairement à un attribut `style` en ligne). */
const ajuster = (): void => {
  const z = zone.value
  if (z === null) return
  z.style.height = 'auto'
  z.style.height = `${String(hauteurAuto(z.scrollHeight, MIN_PX, MAX_PX))}px`
}
watch(texte, async () => {
  await nextTick()
  ajuster()
})
onMounted(ajuster)

const ajouter = async (): Promise<void> => {
  const saisie = texte.value.trim()
  if (saisie === '' || envoi.value) return
  envoi.value = true
  erreur.value = false
  try {
    await api.ajouterCommentaire({ id: props.id, texte: saisie })
    texte.value = ''
    emit('change')
  } catch {
    erreur.value = true
  } finally {
    envoi.value = false
  }
}
const clavier = (e: KeyboardEvent): void => {
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
    e.preventDefault()
    void ajouter()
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
        <span
          class="avatar"
          role="img"
          :aria-label="t('fiche.commentaires.avatar', { auteur: nomAffiche(noms, c.auteur) })"
        >{{ initiales(nomAffiche(noms, c.auteur)) }}</span>
        <div class="bulle">
          <p class="meta">
            <strong>
              <NomPersonne
                :id="c.auteur"
                :noms="noms"
                sans-avatar
              />
            </strong> · {{ date(c.date, 'long') }} ·
            <span v-if="c.source === 'manuel'">{{ t('fiche.commentaires.source_manuel') }}</span>
            <span v-else>{{ t('fiche.commentaires.source_revue', { revue: '' }) }}<IdLink :id="c.source" /></span>
          </p>
          <TexteAvecIds :texte="c.texte" />
        </div>
      </li>
    </ul>

    <form
      v-if="peutAjouter"
      class="saisie"
      @submit.prevent="ajouter"
    >
      <span
        class="avatar"
        aria-hidden="true"
      >{{ initiales(etat.nom) }}</span>
      <div class="composeur">
        <label for="commentaire-texte">
          <span class="visuel-cache">{{ t('fiche.commentaires.champ') }}</span>
        </label>
        <textarea
          id="commentaire-texte"
          ref="zone"
          v-model="texte"
          rows="2"
          :placeholder="t('fiche.commentaires.champ')"
          :aria-describedby="erreur ? 'commentaire-erreur' : 'commentaire-astuce'"
          @keydown="clavier"
        />
        <div class="pied">
          <p
            id="commentaire-astuce"
            class="astuce"
          >
            {{ t('fiche.commentaires.astuce') }}
          </p>
          <button
            type="submit"
            :disabled="envoi || texte.trim() === ''"
          >
            {{ envoi ? t('fiche.commentaires.envoi') : t('fiche.commentaires.ajouter') }}
          </button>
        </div>
        <MessageErreur
          id="commentaire-erreur"
          :message="erreur ? t('fiche.commentaires.erreur') : ''"
        />
      </div>
    </form>
  </div>
</template>

<style scoped>
.commentaires { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .commentaires { grid-template-columns: minmax(0, 1fr); } }
.fil { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.9rem; }
@media (max-width: 56.25rem) { .fil { grid-template-columns: minmax(0, 1fr); } }
.fil li, .saisie { display: flex; align-items: flex-start; gap: 0.75rem; }
.avatar {
  display: inline-grid; place-items: center; flex: none; width: 2.25rem; height: 2.25rem; border-radius: 50%;
  background: color-mix(in srgb, var(--couleur-accent) 16%, var(--surface)); color: var(--couleur-accent); font-size: 0.8125rem; font-weight: 700;
}
.bulle { flex: 1; min-width: 0; padding: 0.65rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); overflow-wrap: anywhere; }
.meta { margin: 0 0 0.25rem; color: var(--texte-secondaire); font-size: 0.8125rem; }
.composeur { flex: 1; min-width: 0; display: grid; gap: 0.5rem; }
@media (max-width: 56.25rem) { .composeur { grid-template-columns: minmax(0, 1fr); } }
textarea {
  box-sizing: border-box; width: 100%; min-height: 76px; max-height: 280px; resize: vertical; overflow-y: auto;
  font: inherit; line-height: 1.45; padding: 0.7rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte);
}
textarea:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; border-color: var(--couleur-accent); }
.pied { display: flex; align-items: center; justify-content: space-between; gap: 1rem; flex-wrap: wrap; }
.astuce { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
button { font: inherit; padding: 0.45rem 1.1rem; border: 0; border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button:disabled { opacity: 0.55; cursor: not-allowed; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
