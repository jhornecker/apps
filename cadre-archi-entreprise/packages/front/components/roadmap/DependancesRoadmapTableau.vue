<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import type { CouleurStatut } from '~/utils/statuts'
import type { LienMetroApi } from '~/utils/roadmap'

/**
 * Tableau des dépendances sous le plan de métro (UX-E12-L2) : lot qui attend, ce dont il dépend, nature, état. Dans un `details` ; lecture seule, aucun
 * geste (une dépendance non tenue se corrige dans la fiche). L'état est celui du serveur ; ici, seulement son libellé et sa couleur.
 */
const props = defineProps<{ liens: readonly LienMetroApi[] }>()
const { t } = useI18n()
const colonnes = computed<Colonne[]>(() => [
  { cle: 'attend', libelle: t('roadmap.metro.lot'), tri: false, filtre: false },
  { cle: 'cible', libelle: t('roadmap.metro.depend_de'), tri: false, filtre: false },
  { cle: 'nature', libelle: t('roadmap.metro.nature'), tri: false, filtre: false },
  { cle: 'etat', libelle: t('roadmap.metro.etat'), tri: false, filtre: false },
])
const etat = (l: LienMetroApi): { libelle: string; couleur: CouleurStatut } => {
  if (l.classee) return { libelle: t('roadmap.metro.etat_classee'), couleur: 'derogation' }
  if (l.etat === 'non_tenue') return { libelle: t('roadmap.metro.etat_non_tenue'), couleur: 'ecart' }
  return l.etat === 'tenue' ? { libelle: t('roadmap.metro.etat_tenue'), couleur: 'conforme' } : { libelle: t('roadmap.metro.etat_autre'), couleur: 'attente' }
}
const lignes = computed(() => props.liens.map((l) => ({
  id: l.id, attend: l.attend, attendTitre: l.attendTitre, cible: l.cible, cibleTitre: l.cibleTitre, nature: t('roadmap.metro.nature_valeur', { nature: t(`lots.nature.${l.nature}`), criticite: t(`lots.criticite.${l.criticite}`) }), etat: etat(l),
})))
</script>

<template>
  <details
    v-if="liens.length > 0"
    class="tableau-dependances"
  >
    <summary>{{ t('roadmap.metro.tableau') }}</summary>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="id"
      lisible
      deborde
    >
      <template #cell-attend="{ ligne }">
        <IdLink
          :id="String(ligne['attend'])"
          :titre="String(ligne['attendTitre'])"
        />
      </template>
      <template #cell-cible="{ ligne }">
        <IdLink
          :id="String(ligne['cible'])"
          :titre="ligne['cibleTitre'] === null ? undefined : String(ligne['cibleTitre'])"
        />
      </template>
      <template #cell-etat="{ ligne }">
        <Pill
          :libelle="(ligne['etat'] as ReturnType<typeof etat>).libelle"
          :couleur="(ligne['etat'] as ReturnType<typeof etat>).couleur"
        />
      </template>
    </Tableau>
  </details>
</template>

<style scoped>
summary { cursor: pointer; color: var(--texte-secondaire); font-size: 0.875rem; margin-bottom: 0.5rem; }
</style>
