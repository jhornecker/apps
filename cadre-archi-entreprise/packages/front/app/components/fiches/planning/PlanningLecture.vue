<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { lirePlanning, type LigneTableau } from '~/composables/planning/contexte'
import type { DependanceApi } from '~/utils/dependances'
import type { Ligne } from '~/utils/tableau'
import { couleurNiveauAlerte } from '~/utils/statuts'

/** Lecture des dépendances de l'initiative en tableau (équivalent textuel du graphique), avec « Retirer » quand l'écran est modifiable. */
const { t, te } = useI18n()
const { tableau, modifiable, occupe, libelleLot, retirer } = lirePlanning()

const ligneTableau = (l: Ligne): LigneTableau => l as LigneTableau
const colonnesLecture: readonly Colonne[] = [
  { cle: 'sens', libelle: t('planning.col.sens'), tri: false },
  { cle: 'lot', libelle: t('planning.col.lot'), tri: false },
  { cle: 'projet', libelle: t('planning.col.projet'), tri: false },
  { cle: 'nature', libelle: t('planning.col.nature'), tri: false },
  { cle: 'criticite', libelle: t('planning.col.criticite'), tri: false },
  { cle: 'etat', libelle: t('planning.col.etat'), tri: false },
  { cle: 'actions', libelle: '', tri: false },
]
const autreProjet = (l: LigneTableau): { id: string; titre: string | null } =>
  l.sens === 'depend' ? { id: l.d.cibleResolue ?? l.d.cible, titre: l.d.cibleTitre } : { id: l.d.source, titre: l.d.sourceTitre }
const etatLibelle = (d: DependanceApi): string => (te(`dependances.etat.${d.etat}`) ? t(`dependances.etat.${d.etat}`) : d.etat)
const couleurEtat = (d: DependanceApi) => (d.alerte === null ? (d.etat === 'tenue' ? 'conforme' : 'brouillon') : couleurNiveauAlerte(d.alerte.niveau))
</script>

<template>
  <Carte :titre="t('planning.lecture')">
    <EtatVide
      v-if="tableau.length === 0"
      :texte="t('planning.aucune_dependance')"
    />
    <Tableau
      v-else
      class="lecture"
      :colonnes="colonnesLecture"
      :lignes="tableau"
      cle-ligne="cle"
      lisible
    >
      <template #cell-sens="{ ligne }">
        <strong>{{ t(`planning.sens.${ligneTableau(ligne).sens}`) }}</strong>
      </template>
      <template #cell-lot="{ ligne }">
        <IdLink :id="ligneTableau(ligne).lot" /> {{ libelleLot(ligneTableau(ligne).lot) }}
      </template>
      <template #cell-projet="{ ligne }">
        <IdLink :id="autreProjet(ligneTableau(ligne)).id" /> {{ autreProjet(ligneTableau(ligne)).titre ?? '' }}
      </template>
      <template #cell-nature="{ ligne }">
        {{ t(`lots.nature.${ligneTableau(ligne).d.nature}`) }}
      </template>
      <template #cell-criticite="{ ligne }">
        {{ t(`lots.criticite.${ligneTableau(ligne).d.criticite}`) }}
      </template>
      <template #cell-etat="{ ligne }">
        <Pill
          :couleur="couleurEtat(ligneTableau(ligne).d)"
          :libelle="etatLibelle(ligneTableau(ligne).d)"
        />
      </template>
      <template #cell-actions="{ ligne }">
        <button
          v-if="modifiable"
          type="button"
          class="lien"
          :disabled="occupe"
          @click="retirer(ligneTableau(ligne).d)"
        >
          {{ t('dependances.retirer') }}
        </button>
      </template>
    </Tableau>
  </Carte>
</template>

<style scoped>
.lecture :deep(td:nth-child(1)), .lecture :deep(td:nth-child(4)) { white-space: nowrap; }
</style>
