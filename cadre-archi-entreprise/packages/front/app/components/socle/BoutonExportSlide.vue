<script setup lang="ts">
import IconeExport from '~/components/socle/IconeExport.vue'
import { ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import type { FichierBase64Api } from '~/api/objets.types'
import { messageErreur } from '~/utils/erreurs'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'

/**
 * Export pptx d'une slide par objet : un clic appelle la commande d'export, le serveur rend les mêmes faits que l'écran par le service de rendu
 * et renvoie le fichier en base64 ; le navigateur le télécharge. Rien n'est stocké. Les droits sont ceux de la commande, appliqués par le serveur.
 */
const props = defineProps<{ commande: string; libelle: string; corps?: Record<string, unknown>; testid?: string; precision?: string; /** Change quand un autre export a démarré : le retour de celui-ci s'efface (un seul retour d'export à l'écran). */ reinitialiser?: number }>()
const emit = defineEmits<{ debut: [] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const occupe = ref(false)
const erreur = ref('')
const info = ref('')
watch(() => props.reinitialiser, () => { info.value = '' })

const exporter = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  emit('debut')
  try {
    const f = await api.executerCommande<FichierBase64Api>(props.commande, props.corps ?? {})
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('export.slide_fait', { nom: f.nom })
  } catch (e) {
    erreur.value = messageErreur(e, t, te)
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <span class="export-slide">
    <button
      type="button"
      class="bouton-export"
      :disabled="occupe"
      :title="libelle"
      :aria-label="libelle"
      :data-testid="testid"
      @click="exporter"
    >
      <IconeExport />
      {{ occupe ? t('export.slide_en_cours') : precision ? t('export.slide_precis', { precision }) : t('export.slide_court') }}
    </button>
    <span
      v-if="info"
      role="status"
    > {{ info }}</span>
    <span
      v-if="erreur"
      role="alert"
    > {{ erreur }}</span>
  </span>
</template>
