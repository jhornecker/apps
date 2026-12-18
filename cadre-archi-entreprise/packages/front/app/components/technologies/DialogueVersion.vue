<script setup lang="ts">
import { useApiTechnologies } from '~/api/technologies'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnvoi } from '~/composables/useEnvoi'
import { useFormat } from '~/composables/useFormat'
import { lienSource, type VersionApi } from '~/utils/technologies'

/**
 * Saisie à la main des dates d'une version (`enregistrerVersion`) : la valeur de la source reste affichée à côté ; corriger une version
 * synchronisée exige un motif (le serveur le revalide). « Revenir à la source » rend la version à endoflife.date. La source des dates est rappelée en tête ;
 * le focus va pourtant au premier champ de date (`autofocus`), pas au lien externe « Voir la source ».
 */
const props = withDefaults(defineProps<{ technologie: string; titre: string; version: VersionApi; produitEndoflife?: string | null; produitPropose?: string | null; synchroniseeLe?: string | null; nouvelle?: boolean }>(), { produitEndoflife: null, produitPropose: null, synchroniseeLe: null, nouvelle: false })
const emit = defineEmits<{ ferme: []; enregistre: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const api = useApiTechnologies()
// `champ` (lu au moment de l'erreur) : le numéro saisi, cité par « La version 1.0 existe déjà. ».
const { envoi, erreur, executer } = useEnvoi({ get champ() { return cycle.value.trim() } })
const CHAMPS = ['sortie', 'finSupportActif', 'finSecurite', 'supportEtendu'] as const
const saisie = ref<Record<(typeof CHAMPS)[number], string>>(Object.fromEntries(CHAMPS.map((c) => [c, props.version[c] ?? ''])) as Record<(typeof CHAMPS)[number], string>)
const sansCalendrier = ref(props.version.sansCalendrier)
const lts = ref(props.version.lts)
const motif = ref(props.version.motif ?? '')
/** Numéro de version : saisi à l'ajout (B4), figé à la correction. */
const cycle = ref(props.version.cycle)
const source = computed(() => props.version.source === 'endoflife' ? props.version : props.version.valeurSource)
const etat = computed(() => [
  props.version.supportActifTermine ? t('technologie.ecran.etat_version.actif_termine') : null,
  props.version.finAtteinte ? t('technologie.ecran.etat_version.fin_atteinte') : null,
  props.version.sansCalendrier ? t('technologie.ecran.etat_version.sans_calendrier') : null,
  props.version.finSecurite !== null ? t('technologie.ecran.etat_version.securite', { date: date(props.version.finSecurite) }) : null,
  props.version.lts ? t('technologie.ecran.etat_version.lts') : null,
].filter((x): x is string => x !== null).join(t('technologie.ecran.symbole.virgule')))
const motifRequis = computed(() => source.value !== null)
const enregistrer = async (): Promise<void> => {
  if (props.nouvelle && cycle.value.trim() === '') return void (erreur.value = t('technologie.ecran.version.cycle_requis'))
  const dates = { ...Object.fromEntries(CHAMPS.map((c) => [c, saisie.value[c] === '' ? null : saisie.value[c]])), sansCalendrier: sansCalendrier.value, lts: lts.value }
  const m = motif.value.trim()
  if (await executer(() => api.enregistrerVersion({ id: props.technologie, cycle: cycle.value.trim(), ...(props.nouvelle ? { ajout: true } : {}), dates, motif: m === '' ? null : m }))) emit('enregistre')
}
const revenir = async (): Promise<void> => {
  if (await executer(() => api.enregistrerVersion({ id: props.technologie, cycle: props.version.cycle, suivreSource: true }))) emit('enregistre')
}
</script>

<template>
  <Dialogue
    :titre="nouvelle ? t('technologie.ecran.version.titre_ajout', { titre }) : t(source ? 'technologie.ecran.version.titre' : 'technologie.ecran.version.titre_saisie', { titre, cycle: version.cycle })"
    soumettre
    @ferme="emit('ferme')"
    @soumet="enregistrer"
  >
    <section
      class="source"
      :aria-label="t('technologie.ecran.detail.dates')"
    >
      <p v-if="produitEndoflife">
        <span class="prov">{{ t('technologie.source.endoflife') }}</span>
        {{ synchroniseeLe ? t('technologie.ecran.detail.produit', { produit: produitEndoflife, le: date(synchroniseeLe) }) : t('technologie.ecran.detail.produit_jamais', { produit: produitEndoflife }) }}
        <a
          :href="lienSource(produitEndoflife)"
          target="_blank"
          rel="noopener noreferrer"
        >{{ t('technologie.ecran.detail.voir_source') }}</a>
      </p>
      <p v-else>
        {{ t('technologie.ecran.detail.produit_absent') }}
        <span v-if="produitPropose">{{ t('technologie.ecran.detail.produit_propose', { produit: produitPropose }) }}</span>
      </p>
      <p v-if="!nouvelle">
        {{ t('technologie.ecran.detail.resume', { cycle: version.cycle, etat: etat || t('technologie.ecran.source.vide') }) }}
        <span
          v-if="version.source === 'manuelle' && version.motif"
          class="discret"
        >{{ t('technologie.ecran.detail.correction', { motif: version.motif }) }}</span>
      </p>
    </section>
    <div class="champs">
      <label v-if="nouvelle">
        {{ t('technologie.ecran.version.cycle') }}
        <input
          v-model="cycle"
          type="text"
          maxlength="40"
          :placeholder="t('technologie.ecran.version.cycle_exemple')"
          autofocus
        >
      </label>
      <label
        v-for="c in CHAMPS"
        :key="c"
      >
        {{ t(`technologie.champ.${c}`) }}
        <input
          v-model="saisie[c]"
          type="date"
          min="1900-01-01"
          max="9999-12-31"
          :autofocus="c === CHAMPS[0]"
        >
        <small v-if="source">{{ t('technologie.ecran.version.source', { valeur: source[c] ? date(source[c]) : t('technologie.ecran.source.vide') }) }}</small>
      </label>
      <label class="case"><input
        v-model="sansCalendrier"
        type="checkbox"
      > {{ t('technologie.champ.sansCalendrier') }}</label>
      <label class="case"><input
        v-model="lts"
        type="checkbox"
      > {{ t('technologie.champ.lts') }}</label>
      <label class="motif">
        {{ t('technologie.ecran.version.motif') }}
        <small v-if="motifRequis">{{ t('technologie.ecran.version.motif_requis') }}</small>
        <textarea
          v-model="motif"
          maxlength="500"
        />
      </label>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        v-if="!nouvelle && version.source === 'manuelle' && version.valeurSource"
        type="button"
        class="bouton"
        :disabled="envoi"
        @click="revenir"
      >
        {{ t('technologie.ecran.version.revenir') }}
      </button>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('technologie.ecran.version.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi"
      >
        {{ t('technologie.ecran.version.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.source { margin: 0 0 0.75rem; padding-bottom: 0.5rem; border-bottom: 1px solid var(--bordure); }
.source p { margin: 0 0 0.35rem; font-size: 0.86rem; }
.discret { color: var(--texte-secondaire); font-size: 0.82rem; }
.prov { padding: 0.05rem 0.45rem; border-radius: 99px; font-size: 0.75rem; background: var(--provenance-importe-fond); color: var(--provenance-importe-texte); }
.champs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr)); gap: 0.75rem; }
label { display: grid; gap: 0.25rem; font-weight: 600; font-size: 0.88rem; }
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
label.case { display: flex; gap: 0.4rem; align-items: center; font-weight: 400; }
label.motif { grid-column: 1 / -1; }
small { font-weight: 400; color: var(--texte-secondaire); }
input[type='date'], input[type='text'], textarea { font: inherit; font-weight: 400; padding: 0.35rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
textarea { min-height: 4rem; resize: vertical; }
</style>
