<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import GenererDossier from '~/components/fiches/GenererDossier.vue'
import ZoneDepot from '~/components/socle/ZoneDepot.vue'
import { EXTENSIONS_ACCEPTEES, extensionDe, familleDe } from '~/utils/depot'
import type { PieceJointeApi } from '~/utils/fiches/types'

/** Documents joints : liste, téléchargement (en pièce jointe, via le proxy du BFF) et dépôt (glisser-déposer) pour l'architecte et le porteur. */
const props = defineProps<{ id: string; pieces: readonly PieceJointeApi[] }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { aRole } = useSession()
const api = useApi()

type Envoi = { cle: number; nom: string; etat: 'attente' | 'envoi' | 'ok' | 'erreur' }
const envois = ref<Envoi[]>([])
const refus = ref<string[]>([])
const enCours = ref(false)
let compteur = 0
const peutJoindre = computed(() => aRole('architecte', 'porteur'))
const peutGenererDossier = computed(() => props.id.startsWith('INI-') && aRole('architecte'))
const lien = (chemin: string): string => `/api/objets/${encodeURIComponent(props.id)}/documents?chemin=${encodeURIComponent(chemin)}`

const octetsVersBase64 = (octets: Uint8Array): string => {
  let binaire = ''
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCodePoint(...octets.subarray(i, i + 0x8000))
  return btoa(binaire)
}

/** Dépose les fichiers un par un (l'API en prend un par appel) ; la fiche est rechargée une fois, à la fin. */
const deposer = async (fichiers: File[]): Promise<void> => {
  refus.value = []
  const lot = fichiers.map((fichier) => ({ fichier, envoi: { cle: ++compteur, nom: fichier.name, etat: 'attente' } as Envoi }))
  envois.value = [...envois.value.filter((e) => e.etat === 'erreur'), ...lot.map((l) => l.envoi)]
  const maj = (cle: number, etat: Envoi['etat']): void => {
    envois.value = envois.value.map((e) => (e.cle === cle ? { ...e, etat } : e))
  }
  enCours.value = true
  let reussis = 0
  for (const { fichier, envoi: { cle } } of lot) {
    maj(cle, 'envoi')
    try {
      const contenuBase64 = octetsVersBase64(new Uint8Array(await fichier.arrayBuffer()))
      await api.ecrire('commandes/joindreDocument', 'POST', { id: props.id, nom: fichier.name, contenuBase64 })
      maj(cle, 'ok')
      reussis++
    } catch {
      maj(cle, 'erreur')
    }
  }
  enCours.value = false
  if (reussis > 0) emit('change')
  // Les envois réussis disparaissent de la file (ils sont dans la liste) ; les échecs restent, lisibles.
  envois.value = envois.value.filter((e) => e.etat === 'erreur')
}
const masquer = (cle: number): void => {
  envois.value = envois.value.filter((e) => e.cle !== cle)
}
</script>

<template>
  <div class="documents">
    <GenererDossier
      v-if="peutGenererDossier"
      :id="id"
      @change="emit('change')"
    />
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
        <span
          class="type"
          :class="`type--${familleDe(extensionDe(p.nom))}`"
          aria-hidden="true"
        >{{ extensionDe(p.nom) }}</span>
        <span class="texte">
          <a
            :href="lien(p.chemin)"
            :aria-label="t('fiche.documents.telecharger', { nom: p.nom })"
          >{{ p.nom }}</a>
          <span class="meta">{{ t('fiche.documents.ajoute', { auteur: p.ajoutePar, date: date(p.date, 'long') }) }}</span>
        </span>
      </li>
    </ul>

    <div
      v-if="peutJoindre"
      class="depot"
    >
      <ZoneDepot
        :acceptees="EXTENSIONS_ACCEPTEES"
        :occupe="enCours"
        multiple
        @fichiers="deposer"
        @refus="refus = $event"
      />
      <p
        v-if="refus.length > 0"
        role="alert"
        class="erreur"
      >
        {{ t('depot.refuses', { noms: refus.join(', ') }) }}
      </p>
      <ul
        v-if="envois.length > 0"
        class="envois"
        :aria-label="t('depot.envois')"
      >
        <li
          v-for="e in envois"
          :key="e.cle"
          :class="`envoi--${e.etat}`"
          :role="e.etat === 'erreur' ? 'alert' : 'status'"
        >
          <span class="nom">{{ e.nom }}</span>
          <span class="etat">{{ t(`depot.etat.${e.etat}`) }}</span>
          <button
            v-if="e.etat === 'erreur'"
            type="button"
            class="lien"
            @click="masquer(e.cle)"
          >
            {{ t('depot.retirer') }}
          </button>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.documents { display: grid; gap: 1.25rem; }
.liste { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
.liste li { display: flex; align-items: center; gap: 0.85rem; padding: 0.6rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.type {
  display: inline-grid; place-items: center; flex: none; min-width: 2.6rem; height: 2.1rem; padding: 0 0.4rem; border-radius: var(--rayon-petit);
  font-size: 0.6875rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase;
  background: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)); color: var(--couleur-accent);
}
.type--tableur { background: color-mix(in srgb, var(--statut-conforme) 16%, var(--surface)); color: color-mix(in srgb, var(--statut-conforme) 75%, var(--texte)); }
.type--presentation { background: color-mix(in srgb, var(--statut-attente) 18%, var(--surface)); color: color-mix(in srgb, var(--statut-attente) 70%, var(--texte)); }
.type--image { background: color-mix(in srgb, var(--statut-derogation) 16%, var(--surface)); color: color-mix(in srgb, var(--statut-derogation) 75%, var(--texte)); }
.type--texte { background: var(--surface-douce); color: var(--texte-secondaire); }
.texte { display: grid; min-width: 0; }
.texte a { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.meta { color: var(--texte-secondaire); font-size: 0.8125rem; }
.depot { display: grid; gap: 0.6rem; }
.envois { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.35rem; }
.envois li { display: flex; align-items: baseline; gap: 0.75rem; font-size: 0.875rem; }
.envois .nom { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.envois .etat { color: var(--texte-secondaire); }
.envoi--erreur .etat { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.lien { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
</style>
