<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import type { PieceJointeApi } from '~/utils/fiches/types'

/** Documents joints : liste, téléchargement (en pièce jointe, via le proxy du BFF) et dépôt pour l'architecte et le porteur. */
const props = defineProps<{ id: string; pieces: readonly PieceJointeApi[] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { aRole } = useSession()
const api = useApi()

const envoi = ref(false)
const erreur = ref(false)
const peutJoindre = computed(() => aRole('architecte', 'porteur'))
const lien = (chemin: string): string => `/api/objets/${encodeURIComponent(props.id)}/documents?chemin=${encodeURIComponent(chemin)}`

const octetsVersBase64 = (octets: Uint8Array): string => {
  let binaire = ''
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCharCode(...octets.subarray(i, i + 0x8000))
  return btoa(binaire)
}
const choisir = async (e: Event): Promise<void> => {
  const champ = e.target as HTMLInputElement
  const fichier = champ.files?.[0]
  if (!fichier || envoi.value) return
  envoi.value = true
  erreur.value = false
  try {
    const contenuBase64 = octetsVersBase64(new Uint8Array(await fichier.arrayBuffer()))
    await api.ecrire('commandes/joindreDocument', 'POST', { id: props.id, nom: fichier.name, contenuBase64 })
    emit('change')
  } catch {
    erreur.value = true
  } finally {
    envoi.value = false
    champ.value = ''
  }
}
</script>

<template>
  <div class="documents">
    <EtatVide
      v-if="pieces.length === 0"
      :titre="t('fiche.documents.aucun_titre')"
      :texte="t('fiche.documents.aucun_texte')"
    />
    <ul
      v-else
      class="liste"
    >
      <li
        v-for="p in pieces"
        :key="p.chemin"
      >
        <a
          :href="lien(p.chemin)"
          :aria-label="t('fiche.documents.telecharger', { nom: p.nom })"
        >{{ p.nom }}</a>
        <span class="meta">{{ t('fiche.documents.ajoute', { auteur: p.ajoutePar, date: date(p.date, 'long') }) }}</span>
      </li>
    </ul>
    <div
      v-if="peutJoindre"
      class="depot"
    >
      <label>
        <span>{{ envoi ? t('fiche.documents.envoi') : t('fiche.documents.joindre') }}</span>
        <input
          type="file"
          :disabled="envoi"
          @change="choisir"
        >
      </label>
      <p
        v-if="erreur"
        role="alert"
        class="erreur"
      >
        {{ t('fiche.documents.erreur') }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.liste { list-style: none; margin: 0 0 1.25rem; padding: 0; display: grid; gap: 0.6rem; }
li { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: baseline; }
.meta { color: var(--texte-secondaire); font-size: 0.875rem; }
.depot label { display: grid; gap: 0.4rem; justify-items: start; }
.erreur { margin: 0.5rem 0 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
