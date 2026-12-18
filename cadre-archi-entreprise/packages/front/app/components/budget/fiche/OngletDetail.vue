<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { FicheArbitrageApi } from '~/utils/fiche-arbitrage'
import { lienFiche } from '~/utils/ids'
import { couleurStatutLot } from '~/utils/lots'
import { AXES_VALEUR } from '~/utils/valeur'

/**
 * Détail de la fiche latérale (UX-E04-F20, maquette `fiche.js`) : le résumé des montants de l'initiative (coût demandé et alloué, « dont années précédentes » si
 * non nul, build de l'exercice, report, durée de référence et effective, F17 Q1), le lien vers la fiche complète (nouvel onglet, où se chiffrent les sous-enveloppes et s'ajuste le coût), puis les lots.
 * Lecture seule : les montants viennent du serveur.
 */
const props = defineProps<{ fiche: FicheArbitrageApi }>()
const { t, n } = useI18n()
const { formaterK } = useFormatBudget()
const lots = computed(() => props.fiche.lots)
const m = computed(() => props.fiche.budget.montants)
const annee = computed(() => props.fiche.exercice.slice(-4))
// Ligne « Valeur » (UX-E08-F04, RG-CXV-14) : composée de la valeur rendue par le serveur.
const valeur = computed(() => {
  const v = props.fiche.valeur
  if (v.valeur === null) return t('valeur.detail.non_notee')
  return t('valeur.detail.valeur', { valeur: n(v.valeur, 'dixieme'), notes: t('valeur.notes_sur', { n: v.comptees, total: v.total }, v.comptees) })
})
const notes = computed(() => AXES_VALEUR.map((a) => t('valeur.detail.note_axe', { axe: t(`valeur.axe.${a}.court`), note: props.fiche.valeur.notes[a] ?? t('valeur.detail.sans_note') })).join(t('valeur.detail.separateur')))
const colonnes: readonly Colonne[] = [
  { cle: 'id', libelle: t('lots.colonne.id'), entete: true },
  { cle: 'titre', libelle: t('lots.colonne.titre') },
  { cle: 'statut', libelle: t('lots.colonne.statut') },
  { cle: 'duree', libelle: t('budget.grille.colonne.duree') },
]
</script>

<template>
  <div
    class="detail"
    data-testid="onglet-detail"
  >
    <dl class="calc">
      <dt>{{ t('budget.fiche.cout_demande') }}</dt><dd>{{ formaterK(m.coutTotalDemande) }}</dd>
      <dt>{{ t('budget.fiche.cout_alloue') }}</dt><dd>{{ formaterK(m.coutTotalAlloue) }}</dd>
      <template v-if="m.partAnterieure > 0">
        <dt>{{ t('budget.fiche.dont_anterieures') }}</dt><dd>{{ formaterK(m.partAnterieure) }}</dd>
      </template>
      <dt>{{ t('budget.fiche.dont_exercice', { annee }) }}</dt><dd>{{ formaterK(m.buildExercice) }}</dd>
      <dt>{{ t('budget.fiche.dont_suivantes') }}</dt><dd>{{ formaterK(fiche.arbitrage.report) }}</dd>
      <dt>{{ t('budget.fiche.duree_detail') }}</dt>
      <dd data-testid="fiche-duree">
        {{ t('budget.fiche.duree_valeur', { n: fiche.arbitrage.dureeReference, effective: fiche.arbitrage.dureeEffective }) }}
      </dd>
      <dt>{{ t('valeur.detail.libelle') }}</dt>
      <dd data-testid="fiche-valeur">
        {{ valeur }}
        <span
          v-if="fiche.valeur.valeur !== null"
          class="notes"
        >{{ notes }}</span>
      </dd>
    </dl>
    <a
      :href="`${lienFiche(fiche.initiative)}?onglet=budget`"
      target="_blank"
      rel="noopener"
      class="complete"
      data-testid="fiche-complete"
    >{{ t('budget.fiche.ouvrir_complete', { id: fiche.initiative }) }}<span class="visuel-cache"> {{ t('budget.arbitrer.nouvel_onglet') }}</span></a>
    <section
      class="lots"
      data-testid="fiche-lots"
    >
      <h4>{{ t('budget.fiche.lots') }}</h4>
      <p
        v-if="lots.length === 0"
        class="discret"
      >
        {{ t('budget.fiche.aucun_lot') }}
      </p>
      <Tableau
        v-else
        :colonnes="colonnes"
        :lignes="lots.map((l) => ({ ...l }))"
        cle-ligne="id"
        lisible
        dense
      >
        <template #cell-statut="{ ligne }">
          <Pill
            :couleur="couleurStatutLot(String(ligne['statut']))"
            :libelle="t(`lots.statut.${String(ligne['statut'])}`)"
          />
        </template>
        <template #cell-duree="{ ligne }">
          {{ ligne['dureeTrimestres'] === null ? '—' : t('budget.fiche.lot_duree', { n: Number(ligne['dureeTrimestres']) }) }}
        </template>
      </Tableau>
    </section>
  </div>
</template>

<style scoped>
.detail { display: grid; gap: 1.1rem; min-width: 0; }
@media (max-width: 56.25rem) { .detail { grid-template-columns: minmax(0, 1fr); } }
.lots h4 { margin: 0 0 0.4rem; }
.calc { display: grid; grid-template-columns: 1fr auto; gap: 0.4rem 1rem; margin: 0; padding: 0.7rem 0.9rem; background: var(--surface-douce); border-radius: var(--rayon); font-variant-numeric: tabular-nums; }
.calc dt { color: var(--texte-secondaire); } .calc dd { margin: 0; text-align: right; }
.calc .notes { display: block; color: var(--texte-secondaire); font-size: 0.82rem; }
.complete { color: var(--couleur-accent); font-size: 0.9rem; }
.discret { margin: 0; color: var(--texte-secondaire); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
