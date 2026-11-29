<script setup lang="ts">
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'

/** Dossier d'architecture complet d'une initiative : une photographie datée et versionnée, jointe aux documents. */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApi()
const FORMATS = ['pptx', 'docx'] as const
type Format = (typeof FORMATS)[number]
const occupe = ref<Format | ''>('')
const erreur = ref('')
const resultat = ref<{ degrade: boolean; version: number; nom: string; format: Format } | undefined>(undefined)

const generer = async (format: Format): Promise<void> => {
  if (occupe.value !== '') return
  occupe.value = format
  erreur.value = ''
  resultat.value = undefined
  try {
    const r = await api.ecrire<{ degrade: boolean; version: number; piece: { nom: string } }>('commandes/genererDossier', 'POST', { initiative: props.id, format })
    resultat.value = { degrade: r.degrade, version: r.version, nom: r.piece.nom, format }
    emit('change')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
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
        :disabled="occupe !== ''"
        @click="generer(f)"
      >
        {{ occupe === f ? t('action.envoi') : t(`schemas.dossier.generer_${f}`) }}
      </button>
    </div>
    <p
      v-if="erreur"
      role="alert"
      class="erreur"
    >
      {{ erreur }}
    </p>
    <div
      v-if="resultat"
      role="status"
      class="resultat"
    >
      <p>{{ t('schemas.dossier.genere', { version: resultat.version, nom: resultat.nom }) }}</p>
      <p v-if="resultat.degrade">
        {{ t('schemas.dossier.degrade') }}
      </p>
    </div>
  </Carte>
</template>

<style scoped>
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.erreur { margin: 0.75rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.resultat { margin-top: 0.75rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-conforme) 14%, var(--surface)); }
.resultat p { margin: 0; }
</style>
