<script setup lang="ts">
import IconeExport from '~/components/socle/IconeExport.vue'
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiSchemas } from '~/api/schemas'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useGenerationFichier } from '~/composables/useGenerationFichier'

/** Dossier d'architecture complet d'une initiative : une photographie datée et versionnée, jointe aux documents. */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const api = useApiSchemas()
const FORMATS = ['pptx', 'docx'] as const
type Format = (typeof FORMATS)[number]
const occupe = ref<Format | ''>('')
const { erreur, dire } = useEnvoi()
const fichier = useGenerationFichier()
const resultat = ref<{ degrade: boolean; version: number; nom: string; format: Format } | undefined>(undefined)

const generer = async (format: Format): Promise<void> => {
  if (occupe.value !== '') return
  occupe.value = format
  erreur.value = ''
  resultat.value = undefined
  fichier.info.value = ''
  try {
    const r = await api.genererDossier({ initiative: props.id, format })
    resultat.value = { degrade: r.degrade, version: r.version, nom: r.piece.nom, format }
    await fichier.recevoir(props.id, r)
    emit('change')
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = ''
  }
}
</script>

<template>
  <Carte :titre="t('schemas.dossier.titre')">
    <p class="aide">
      {{ t('schemas.dossier.aide') }}
    </p>
    <div class="boutons">
      <button
        v-for="f in FORMATS"
        :key="f"
        type="button"
        class="bouton-export"
        :disabled="occupe !== ''"
        @click="generer(f)"
      >
        <IconeExport :format="f" />
        {{ occupe === f ? t('action.envoi') : t(`schemas.dossier.generer_${f}`) }}
      </button>
    </div>
    <MessageErreur
      :message="erreur"
    />
    <div
      v-if="resultat"
      role="status"
      class="resultat"
    >
      <p>{{ t('schemas.dossier.genere', { version: resultat.version, nom: resultat.nom }) }}</p>
      <p
        v-if="fichier.info.value"
        data-testid="fichier-joint"
      >
        {{ fichier.info.value }}
      </p>
      <p v-if="resultat.degrade">
        {{ t('schemas.dossier.degrade') }}
      </p>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.erreur { margin: 0.75rem 0 0; }
.resultat { margin-top: 0.75rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); }
.resultat p { margin: 0; }
</style>
