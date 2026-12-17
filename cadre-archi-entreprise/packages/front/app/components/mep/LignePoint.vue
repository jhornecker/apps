<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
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
const idNote = `note-${useId()}`
const champNote = ref<HTMLInputElement | null>(null)
const boutonNote = ref<HTMLButtonElement | null>(null)
/** Ouvrir la note place le focus dans le champ ; la fermer le rend au bouton. */
const basculerNote = async (): Promise<void> => {
  noteOuverte.value = !noteOuverte.value
  await nextTick()
  ;(noteOuverte.value ? champNote.value : boutonNote.value)?.focus()
}

const modeleDocument = computed(() => props.ligne.document !== null && props.ligne.cle.includes('.'))
/** Un point à plusieurs documents : une ligne par document, libellée du nom du document ; un point à un seul document garde le libellé du point. */
const nom = computed(() => (modeleDocument.value ? t(`mep.fiche.document_nom.${props.ligne.document ?? 'hld'}`) : props.ligne.libelle))
const texte = computed(() => {
  const l = props.ligne
  const avecNote = l.note === '' ? nom.value : t('mep.fiche.libelle_note', { libelle: nom.value, note: l.note })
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
const mention = computed(() => {
  const l = props.ligne
  if (l.source === 'ajout') return ''
  if (l.marqueEnSeance && (l.source === 'cadre' || l.etat === 'na')) return t('mep.fiche.mention_seance')
  return l.source === 'cadre' ? t(l.document !== null ? 'mep.fiche.mention_cadre_document' : 'mep.fiche.mention_cadre') : ''
})
const icone = computed(() => t(`mep.fiche.icone_${props.ligne.etat}`))
const poser = (etat: EtatPointApi): void => emit('marquer', etat === props.ligne.etat && props.ligne.marqueEnSeance ? null : etat, undefined)
const enregistrerNote = (): void => {
  emit('marquer', props.ligne.marqueEnSeance && props.ligne.etat !== 'signal' ? props.ligne.etat : 'manque', brouillon.value)
  void basculerNote()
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
        <span class="libelle">{{ signal ? detail : texte }}</span>
        <span
          v-if="!signal && detail !== ''"
          class="detail"
        >{{ detail }}</span>
        <span
          v-if="mention !== ''"
          class="mention"
        >{{ mention }}</span>
        <Pill
          v-if="ligne.source === 'ajout'"
          couleur="brouillon"
          :libelle="t('mep.fiche.mention_ajout')"
        />
        <a
          v-if="ligne.lien"
          class="document"
          :href="ligne.lien.url"
          target="_blank"
          rel="noopener noreferrer"
          :aria-label="t('mep.fiche.document_ouvrir', { libelle: ligne.lien.libelle })"
        >{{ t('mep.fiche.document_lien', { libelle: t(`mep.fiche.document_court.${ligne.document ?? 'hld'}`) }) }}</a>
        <span class="etat-texte">{{ t(`mep.fiche.etat_${ligne.etat}`) }}</span>
      </span>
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
          ref="boutonNote"
          type="button"
          class="etat"
          :aria-expanded="noteOuverte"
          :aria-controls="noteOuverte ? idNote : undefined"
          @click="basculerNote"
        >{{ t('mep.fiche.bouton_note') }}</button>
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
      :id="idNote"
      class="note"
    >
      <input
        ref="champNote"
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
.ligne { display: grid; grid-template-columns: 1rem minmax(0, 1fr) auto; align-items: start; gap: 0.25rem 0.5rem; }
.icone { font-weight: 700; text-align: center; }
.texte { min-width: 0; overflow-wrap: anywhere; }
.texte > * + * { margin-inline-start: 0.4rem; }
.etat-texte { position: absolute; inline-size: 1px; block-size: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.etat-fait { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--texte)); }
.etat-manque { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--texte)); }
.etat-na { color: var(--texte-secondaire); }
.etat-signal { color: color-mix(in srgb, var(--statut-attente) 55%, var(--texte)); }
.mention { font-size: 0.8125rem; color: var(--texte-secondaire); }
.document { color: var(--couleur-accent); font-size: 0.9rem; }
.etats { display: inline-flex; gap: 0.2rem; }
.etat { min-inline-size: 1.6rem; padding: 0 0.4rem; font: inherit; font-size: 0.75rem; line-height: 1.5; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); cursor: pointer; }
.etat[aria-pressed='true'] { border-color: var(--couleur-accent); color: var(--couleur-accent); font-weight: 700; }
.etat:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
@media (max-width: 30rem) { .etats { grid-column: 2 / -1; justify-self: end; } }
.note { display: flex; gap: 0.4rem; margin: 0.25rem 0 0.25rem 1.5rem; }
.note input { flex: 1; min-width: 0; padding: 0.3rem 0.5rem; font: inherit; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.detail { font-size: 0.875rem; color: var(--texte-secondaire); }
.detail::before { content: '·\00a0'; }
</style>
