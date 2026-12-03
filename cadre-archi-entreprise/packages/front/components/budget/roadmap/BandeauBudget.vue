<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { budgetDe, type BudgetRoadmapApi } from '~/utils/budget-roadmap'
import { formaterMontant, pourcentEntier } from '~/utils/budget'

/**
 * Bandeau récapitulatif du budget (maquettes 21 et 22), en haut de la roadmap et de la page d'un portefeuille. Sans `portefeuille` :
 * capex, opex, revex (global), total de l'exercice, charge. Avec : capex et son dépassement, opex, run annuel en régime, charge. Les
 * montants viennent du serveur ; ici, de la mise en forme. Sans enveloppe saisie, aucune comparaison ni pourcentage n'est affiché.
 */
const props = defineProps<{ budget: BudgetRoadmapApi; portefeuille?: string | undefined }>()
const { t, n } = useI18n()

type Case = { cle: string; titre: string; valeur: string; note: string; ton: 'alerte' | 'ok' | 'neutre' }
const m = (v: number): string => formaterMontant(v, props.budget.devise)
const exercice = computed(() => t('budget.roadmap.exercice', { annee: props.budget.exercice }))
const charge = (v: number | null): string => (v === null ? '' : t('budget.roadmap.charge_unite', { n: n(v) }))
const enveloppe = (env: number | null, part: number | null): string =>
  env === null ? '' : part === null ? t('budget.roadmap.bandeau.enveloppe_seule', { montant: m(env) }) : t('budget.roadmap.bandeau.enveloppe', { montant: m(env), pourcent: pourcentEntier(part) })
const coutMoyen = computed(() => t('budget.roadmap.cout_moyen', { cout: n(props.budget.global.coutJourSquad) }))

const cases = computed<Case[]>(() => {
  const b = props.budget
  if (props.portefeuille === undefined) {
    const g = b.global
    return [
      { cle: 'capex', titre: t('budget.roadmap.bandeau.capex'), valeur: m(g.capex), note: enveloppe(g.enveloppe.capex, g.partCapex), ton: g.depasseCapex ? 'alerte' : g.enveloppe.capex === null ? 'neutre' : 'ok' },
      { cle: 'opex', titre: t('budget.roadmap.bandeau.opex'), valeur: m(g.opex), note: enveloppe(g.enveloppe.opex, g.partOpex), ton: g.depasseOpex ? 'alerte' : g.enveloppe.opex === null ? 'neutre' : 'ok' },
      { cle: 'revex', titre: t('budget.roadmap.bandeau.revex'), valeur: g.revex === null ? '—' : m(g.revex), note: g.revex === null ? t('budget.roadmap.bandeau.revex_absent') : t('budget.roadmap.bandeau.revex_note'), ton: 'neutre' },
      { cle: 'total', titre: t('budget.roadmap.bandeau.total', { exercice: exercice.value }), valeur: m(g.total), note: g.enveloppe.total === null ? '' : t('budget.roadmap.bandeau.enveloppe_seule', { montant: m(g.enveloppe.total) }), ton: 'neutre' },
      { cle: 'charge', titre: t('budget.roadmap.bandeau.charge'), valeur: charge(g.chargeJh), note: coutMoyen.value, ton: 'neutre' },
    ].filter((c) => c.valeur !== '') as Case[]
  }
  const p = budgetDe(b, props.portefeuille)
  if (p === undefined) return []
  const liste: Case[] = [{ cle: 'capex', titre: t('budget.portefeuille_budget.recap.capex', { exercice: exercice.value }), valeur: m(p.capex), note: p.enveloppeCapex === null ? '' : t('budget.roadmap.bandeau.enveloppe_seule', { montant: m(p.enveloppeCapex) }), ton: p.depasseCapex ? 'alerte' : p.enveloppeCapex === null ? 'neutre' : 'ok' }]
  if (p.ecartCapex !== null && p.depasseCapex) liste.push({ cle: 'depassement', titre: t('budget.portefeuille_budget.recap.depassement'), valeur: m(p.ecartCapex), note: t('budget.portefeuille_budget.recap.depassement_note'), ton: 'alerte' })
  liste.push({ cle: 'opex', titre: t('budget.portefeuille_budget.recap.opex', { exercice: exercice.value }), valeur: m(p.opex), note: p.enveloppeOpex === null ? '' : t('budget.roadmap.bandeau.enveloppe_seule', { montant: m(p.enveloppeOpex) }), ton: p.depasseOpex ? 'alerte' : p.enveloppeOpex === null ? 'neutre' : 'ok' })
  liste.push({ cle: 'run', titre: t('budget.portefeuille_budget.recap.run'), valeur: t('budget.portefeuille_budget.recap.run_unite', { montant: m(p.runAnnuel) }), note: t('budget.portefeuille_budget.recap.run_note'), ton: 'neutre' })
  if (p.chargeJh !== null) liste.push({ cle: 'charge', titre: t('budget.portefeuille_budget.recap.charge'), valeur: charge(p.chargeJh), note: coutMoyen.value, ton: 'neutre' })
  return liste
})
</script>

<template>
  <div
    v-if="cases.length > 0"
    class="bandeau-budget"
    role="group"
    :aria-label="t('budget.roadmap.bandeau.aria', { exercice })"
    data-testid="bandeau-budget"
  >
    <div
      v-for="c in cases"
      :key="c.cle"
      class="case"
      :class="`ton--${c.ton}`"
      :data-case="c.cle"
    >
      <small>{{ c.titre }}</small>
      <b>{{ c.valeur }}</b>
      <em v-if="c.note">{{ c.note }}</em>
    </div>
  </div>
</template>

<style scoped>
.bandeau-budget { --fond-bandeau: var(--texte); --sur-bandeau: var(--surface); display: flex; flex-wrap: wrap; overflow: hidden; border-radius: var(--rayon); background: var(--fond-bandeau); color: var(--sur-bandeau); }
.case { display: grid; gap: 0.1rem; align-content: start; padding: 0.7rem 1.2rem; border-right: 1px solid color-mix(in srgb, var(--sur-bandeau) 22%, var(--fond-bandeau)); }
.case:last-child { border-right: 0; }
small { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; color: color-mix(in srgb, var(--sur-bandeau) 70%, var(--fond-bandeau)); }
b { font-size: 1.5rem; font-weight: 700; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; }
em { font-style: normal; font-size: 0.78rem; color: color-mix(in srgb, var(--sur-bandeau) 70%, var(--fond-bandeau)); }
.ton--alerte b { color: color-mix(in srgb, var(--statut-ecart) 55%, var(--sur-bandeau)); }
.ton--ok b { color: color-mix(in srgb, var(--statut-conforme) 55%, var(--sur-bandeau)); }
</style>
