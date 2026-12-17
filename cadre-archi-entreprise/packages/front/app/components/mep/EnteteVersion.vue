<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import { couleurEtatRelease, heureCourte, type ReleaseApi } from '~/utils/mep'

/**
 * En-tête d'une version de la séance (UX-E37) : ▾ / ▸, version, identifiant et titre de l'initiative, bascule prévue, pastille de la checklist (servie : « Checklist 8 sur 13 · 1 N/A »)
 * et pastille du verdict. Le bouton de dépliage porte `aria-expanded` et, dépliée, `aria-controls` (le corps n'existe qu'ouvert).
 */
const props = defineProps<{ release: ReleaseApi; ouverte: boolean; controle: string }>()
const emit = defineEmits<{ bascule: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const compteur = computed(() => {
  const c = props.release.fiche?.compteurs
  if (c === undefined) return null
  return t(c.na > 0 ? 'mep.fiche.compteur_na' : 'mep.fiche.compteur', { faits: c.faits, total: c.total, na: c.na })
})
const teinte = computed(() => (props.release.fiche !== null && props.release.fiche.compteurs.faits === props.release.fiche.compteurs.total ? 'conforme' : 'attente'))
const bascule = computed(() => {
  const r = props.release
  if (r.prevue === null) return t('mep.fiche.sans_bascule')
  return r.heureBascule === null ? t('mep.fiche.bascule', { date: date(r.prevue) }) : t('mep.fiche.bascule_heure', { date: date(r.prevue), heure: heureCourte(r.heureBascule) })
})
</script>

<template>
  <div class="entete">
    <button
      type="button"
      class="bascule"
      :aria-expanded="ouverte"
      :aria-controls="ouverte ? controle : undefined"
      :aria-label="t(ouverte ? 'mep.fiche.replier' : 'mep.fiche.deplier', { version: release.version, initiative: release.initiative })"
      :data-testid="`deplier-${release.id}`"
      @click="emit('bascule')"
    >
      <span
        aria-hidden="true"
        class="fleche"
      >{{ ouverte ? '▾' : '▸' }}</span>
      <b>{{ release.version }}</b>
    </button>
    <IdLink :id="release.initiative" />
    <span class="titre">{{ release.titreInitiative }}</span>
    <span class="aide">{{ bascule }}</span>
    <span class="pastilles">
      <Pill
        v-if="compteur !== null"
        :couleur="teinte"
        :libelle="compteur"
      />
      <Pill
        v-if="release.etat !== 'a_valider'"
        :couleur="couleurEtatRelease(release.etat)"
        :libelle="t(`mep.etat.${release.etat}`)"
      />
    </span>
  </div>
</template>

<style scoped>
.entete { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem 0.9rem; }
.bascule { display: inline-flex; gap: 0.35rem; align-items: baseline; padding: 0.15rem 0.3rem; font: inherit; color: var(--texte); background: none; border: 0; cursor: pointer; }
.bascule:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 1px; }
.titre { min-width: 0; overflow-wrap: anywhere; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.pastilles { display: inline-flex; flex-wrap: wrap; gap: 0.4rem; margin-inline-start: auto; }
</style>
