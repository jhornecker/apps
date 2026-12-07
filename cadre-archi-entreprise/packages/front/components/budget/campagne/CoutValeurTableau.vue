<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { CoutValeurApi, NonPlaceeCoutValeurApi, PointCoutValeurApi } from '~/utils/cout-valeur'
import type { Ligne } from '~/utils/tableau'
import { AXES_VALEUR } from '~/utils/valeur'

/**
 * Tableau équivalent du nuage Coût × valeur (UX-E08-F04, accessibilité) : une ligne par initiative affichée, points et non placées, par ID croissant ; coût
 * total, valeur, quadrant, quatre notes et plein / creux, tels que le serveur les rend. L'ID ouvre la fiche latérale, comme un point.
 */
const props = defineProps<{ donnees: CoutValeurApi; libelle: (code: string) => string }>()
const emit = defineEmits<{ ouvrir: [id: string] }>()
const { t, n } = useI18n()
const { formaterK } = useFormatBudget()
type LigneCv = Ligne & { _point: PointCoutValeurApi | null; _ligne: NonPlaceeCoutValeurApi }
const lignes = computed<LigneCv[]>(() => [
  ...props.donnees.points.map((p) => ({ initiative: p.initiative, _point: p, _ligne: p })),
  ...props.donnees.nonPlacees.map((p) => ({ initiative: p.initiative, _point: null, _ligne: p })),
].sort((a, b) => a.initiative.localeCompare(b.initiative)))
const vide = (): string => t('valeur.detail.sans_note')
const colonnes: readonly Colonne[] = [
  { cle: 'initiative', libelle: t('valeur.cout_valeur.tableau.initiative'), entete: true },
  { cle: 'portefeuille', libelle: t('valeur.cout_valeur.tableau.portefeuille') },
  { cle: 'cout', libelle: t('valeur.cout_valeur.tableau.cout'), aligne: 'droite' },
  { cle: 'valeur', libelle: t('valeur.cout_valeur.tableau.valeur'), aligne: 'droite' },
  { cle: 'quadrant', libelle: t('valeur.cout_valeur.tableau.quadrant') },
  { cle: 'notes', libelle: t('valeur.cout_valeur.tableau.notes'), aligne: 'droite' },
  { cle: 'dedans', libelle: t('valeur.cout_valeur.tableau.dedans') },
]
const de = (l: Ligne): LigneCv => l as LigneCv
const notes = (p: PointCoutValeurApi | null): string =>
  p === null ? t('valeur.cout_valeur.tableau.notes_valeur', Object.fromEntries(AXES_VALEUR.map((a) => [a, vide()]))) : t('valeur.cout_valeur.tableau.notes_valeur', Object.fromEntries(AXES_VALEUR.map((a) => [a, p.notes[a] ?? vide()])))
</script>

<template>
  <details class="carte-details">
    <summary>{{ t('valeur.cout_valeur.tableau.titre') }}</summary>
    <Tableau
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="initiative"
      dense
    >
      <template #cell-initiative="{ ligne }">
        <button
          type="button"
          class="id"
          @click="emit('ouvrir', de(ligne)._ligne.initiative)"
        >
          {{ de(ligne)._ligne.initiative }}
        </button>
        {{ de(ligne)._ligne.titre }}
      </template>
      <template #cell-portefeuille="{ ligne }">
        {{ de(ligne)._ligne.portefeuille === null ? t('valeur.cout_valeur.sans_portefeuille') : libelle(de(ligne)._ligne.portefeuille ?? '') }}
      </template>
      <template #cell-cout="{ ligne }">
        {{ formaterK(de(ligne)._ligne.cout) }}
      </template>
      <template #cell-valeur="{ ligne }">
        {{ de(ligne)._point === null ? vide() : n(de(ligne)._point?.valeur ?? 0, 'dixieme') }}
      </template>
      <template #cell-quadrant="{ ligne }">
        {{ de(ligne)._point === null ? t('valeur.cout_valeur.tableau.non_placee') : t(`valeur.cout_valeur.quadrant.${de(ligne)._point?.quadrant}`) }}
      </template>
      <template #cell-notes="{ ligne }">
        {{ notes(de(ligne)._point) }}
      </template>
      <template #cell-dedans="{ ligne }">
        {{ t(de(ligne)._ligne.dedans ? 'valeur.cout_valeur.tableau.oui' : 'valeur.cout_valeur.tableau.non') }}
      </template>
    </Tableau>
  </details>
</template>

<style scoped>
.carte-details { background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); }
.carte-details > summary { padding: 0.75rem 1.1rem; cursor: pointer; font-weight: 600; }
.carte-details[open] > summary { border-bottom: 1px solid var(--bordure); }
.id { font: inherit; border: 0; background: none; padding: 0; margin-right: 0.3rem; cursor: pointer; color: var(--couleur-accent); font-weight: 600; text-decoration: underline; white-space: nowrap; }
</style>
