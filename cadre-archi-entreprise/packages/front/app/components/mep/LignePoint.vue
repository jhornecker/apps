<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { ETATS_POINT, type EtatPointApi, type LigneFicheApi } from '~/utils/mep'

/**
 * Une ligne de la fiche de passage (UX-E37) : l'état, le libellé et les mentions sont servis par le serveur (« Cadre », « marqué en séance », « ajouté en séance ») ;
 * la ligne ne calcule rien. Quand le serveur dit qu'elle est `marquable`, trois boutons (✓ fait, × manque, N/A) posent la réponse ; un second clic sur l'état
 * marqué la retire. La note courte d'un point manuel se saisit sous la ligne.
 */
const props = defineProps<{ ligne: LigneFicheApi; envoi?: boolean }>()
const emit = defineEmits<{ marquer: [etat: EtatPointApi | null, note: string | undefined]; retirer: [] }>()
const { t } = useI18n()
const noteOuverte = ref(false)
const brouillon = ref(props.ligne.note)

const modeleDocument = computed(() => props.ligne.document !== null && props.ligne.cle.includes('.'))
const texte = computed(() => {
  const l = props.ligne
  const base = modeleDocument.value ? t('mep.fiche.document_manquant', { libelle: l.libelle, document: t(`mep.documents.type.${l.document ?? 'hld'}`) }) : l.libelle
  const avecNote = l.note === '' ? base : t('mep.fiche.libelle_note', { libelle: base, note: l.note })
  return l.etat === 'na' ? t('mep.fiche.libelle_na', { libelle: avecNote }) : avecNote
})
const NC = computed(() => props.ligne.source === 'cadre' && props.ligne.etat === 'manque' && props.ligne.detail.length > 0)
const signal = computed(() => props.ligne.etat === 'signal')
const nommees = computed(() => props.ligne.detail.length + props.ligne.nonLisibles)
const detail = computed(() => {
  const l = props.ligne
  if (signal.value) {
    const noms = l.detail.join(t('mep.documents.separateur'))
    const base = t('mep.fiche.autres_versions', { n: nommees.value, noms }, nommees.value)
    return l.nonLisibles > 0 ? `${base} (${t('mep.fiche.autres_versions_masquees', { n: l.nonLisibles }, l.nonLisibles)})` : base
  }
  return NC.value ? t('mep.fiche.nc_ouvertes', { n: l.detail.length, ids: l.detail.join(t('mep.documents.separateur')) }, l.detail.length) : ''
})
const mentions = computed(() => {
  const l = props.ligne
  const m: string[] = []
  if (l.source === 'ajout') m.push(t('mep.fiche.mention_ajout'))
  else if (l.marqueEnSeance) m.push(t('mep.fiche.mention_seance'))
  else if (l.source === 'cadre') m.push(t(l.document !== null ? 'mep.fiche.mention_cadre_document' : 'mep.fiche.mention_cadre'))
  return m
})
const icone = computed(() => t(`mep.fiche.icone_${props.ligne.etat}`))
const poser = (etat: EtatPointApi): void => emit('marquer', etat === props.ligne.etat && props.ligne.marqueEnSeance ? null : etat, undefined)
const enregistrerNote = (): void => {
  emit('marquer', props.ligne.marqueEnSeance && props.ligne.etat !== 'signal' ? props.ligne.etat : 'manque', brouillon.value)
  noteOuverte.value = false
}
const peutNoter = computed(() => props.ligne.marquable && props.ligne.source === 'manuel')
</script>

<template>
  <li
    class="point"
    :class="`etat-${ligne.etat}`"
    :data-testid="`point-${ligne.cle}`"
  >
    <span class="ligne">
      <span
        class="icone"
        aria-hidden="true"
      >{{ icone }}</span>
      <span class="texte">
        <span class="libelle">{{ texte }}</span>
        <span
          v-if="detail !== ''"
          class="detail"
        >{{ detail }}</span>
        <span class="etat-texte">{{ t(`mep.fiche.etat_${ligne.etat}`) }}</span>
      </span>
      <span
        v-for="m in mentions"
        :key="m"
        class="mention"
      >{{ m }}</span>
      <a
        v-if="ligne.lien"
        class="document"
        :href="ligne.lien.url"
        target="_blank"
        rel="noopener noreferrer"
        :aria-label="t('mep.fiche.document_ouvrir', { libelle: ligne.lien.libelle })"
      >{{ t('mep.fiche.document_lien', { libelle: ligne.lien.libelle }) }}</a>
      <span
        v-if="ligne.marquable"
        class="etats"
        role="group"
        :aria-label="ligne.libelle"
      >
        <button
          v-for="e in ETATS_POINT"
          :key="e"
          type="button"
          class="etat"
          :aria-pressed="ligne.etat === e"
          :aria-label="t(`mep.fiche.marquer_${e}`, { libelle: ligne.libelle })"
          :disabled="envoi"
          :data-testid="`marquer-${ligne.cle}-${e}`"
          @click="poser(e)"
        >{{ t(`mep.fiche.bouton_${e}`) }}</button>
        <button
          v-if="peutNoter"
          type="button"
          class="etat"
          :aria-expanded="noteOuverte"
          @click="noteOuverte = !noteOuverte"
        >{{ t('mep.fiche.note') }}</button>
        <button
          v-if="ligne.source === 'ajout'"
          type="button"
          class="etat"
          :aria-label="t('mep.fiche.retirer_entree', { libelle: ligne.libelle })"
          :disabled="envoi"
          @click="emit('retirer')"
        >{{ t('mep.fiche.icone_manque') }}</button>
      </span>
    </span>
    <span
      v-if="noteOuverte"
      class="note"
    >
      <input
        v-model="brouillon"
        type="text"
        maxlength="200"
        :aria-label="t('mep.fiche.note_aria', { libelle: ligne.libelle })"
        @keydown.enter.prevent="enregistrerNote"
      >
      <button
        type="button"
        class="bouton petit"
        :disabled="envoi"
        @click="enregistrerNote"
      >{{ t('mep.fiche.note_enregistrer') }}</button>
    </span>
  </li>
</template>

<style scoped>
.point { list-style: none; padding: 0.15rem 0; }
.ligne { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem 0.6rem; }
.icone { inline-size: 1rem; font-weight: 700; text-align: center; }
.texte { flex: 1 1 14rem; min-width: 0; overflow-wrap: anywhere; }
.etat-texte { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.etat-fait { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--texte)); }
.etat-manque { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--texte)); }
.etat-na { color: var(--texte-secondaire); }
.etat-signal { color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); }
.mention { font-size: 0.8125rem; color: var(--texte-secondaire); }
.document { color: var(--couleur-accent); font-size: 0.9rem; }
.etats { display: inline-flex; gap: 0.25rem; margin-inline-start: auto; }
.etat { min-inline-size: 1.9rem; padding: 0.1rem 0.5rem; font: inherit; font-size: 0.8125rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.etat[aria-pressed='true'] { border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 700; }
.etat:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.note { display: flex; gap: 0.4rem; margin: 0.25rem 0 0.25rem 1.6rem; }
.note input { flex: 1; min-width: 0; padding: 0.3rem 0.5rem; font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.detail { font-size: 0.875rem; color: var(--texte-secondaire); }
.detail::before { content: '\00a0·\00a0'; }
</style>
