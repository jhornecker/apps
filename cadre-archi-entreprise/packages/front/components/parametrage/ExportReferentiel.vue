<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'

/**
 * Export complet du référentiel (L4-E06-F01, RG-TRV-02) : un clic produit une archive zip relisible sans l'outil. Le serveur la monte,
 * la journalise et la rend dans la réponse ; rien n'est stocké. Visible de l'architecte : le contrôle de rôle est dans le use case.
 */
type Resume = { nom: string; type: string; contenuBase64: string; taille: number; genereLe: string; totalObjets: number; fichiers: number; ignores: number }

const { t, te, n } = useI18n()
const api = useApi()
const occupe = ref(false)
const erreur = ref('')
const dernier = ref<Omit<Resume, 'contenuBase64'> | undefined>(undefined)

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cle = err.code === 'export_refuse' && err.raison !== undefined && te(`erreur.export.${err.raison}`) ? `erreur.export.${err.raison}` : `erreur.${err.code}`
  erreur.value = te(cle) ? t(cle) : t('erreur.generique')
}

const exporter = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    const { contenuBase64, ...resume } = await api.ecrire<Resume>('commandes/exporterReferentiel', 'POST', {})
    declencherTelechargement(resume.nom, resume.type, octetsDepuisBase64(contenuBase64))
    dernier.value = resume
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <Carte :titre="t('export.titre')">
    <p class="aide">
      {{ t('export.aide') }}
    </p>
    <ul class="contenu">
      <li
        v-for="c in ['contenu_objets', 'contenu_historique', 'contenu_pieces', 'contenu_parametrage', 'contenu_manifeste']"
        :key="c"
      >
        {{ t(`export.${c}`) }}
      </li>
    </ul>
    <p class="aide">
      {{ t('export.exclus') }}
    </p>
    <div class="actions">
      <button
        type="button"
        class="bouton principal"
        :disabled="occupe"
        @click="exporter"
      >
        {{ occupe ? t('export.en_cours') : t('export.exporter') }}
      </button>
    </div>
    <p
      v-if="dernier"
      role="status"
      class="resultat"
    >
      {{ t('export.fait', { nom: dernier.nom, objets: n(dernier.totalObjets), fichiers: n(dernier.fichiers), taille: n(Math.max(1, Math.round(dernier.taille / 1024))) }) }}
      <span v-if="dernier.ignores > 0">{{ t('export.ignores', { n: dernier.ignores }) }}</span>
    </p>
    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.contenu { margin: 0 0 0.75rem; padding-left: 1.25rem; }
.actions { display: flex; gap: 0.75rem; flex-wrap: wrap; }
.resultat { margin: 0.75rem 0 0; }
.erreur { margin: 0.75rem 0 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.bouton { font: inherit; font-size: 0.9375rem; font-weight: 500; padding: 0.45rem 0.75rem; cursor: pointer; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.bouton:disabled { opacity: 0.55; cursor: default; }
.bouton.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); border-color: var(--couleur-accent); }
</style>
