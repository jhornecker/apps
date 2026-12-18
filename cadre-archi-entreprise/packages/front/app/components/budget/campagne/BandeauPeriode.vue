<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Les quatre cases du bandeau d'une campagne de période (UX-E04-F21, V5), alignées sur celles de l'annuelle : budget de la période, retenus sur la période, reste
 * à affecter sur la période (ou dépassement, en rouge, sans signe), puis l'atterrissage annuel à cadence constante, qui tient compte des budgets des périodes
 * précédentes. Tout vient du serveur (`bandeau.ventilationPeriode`, `synthese`, `atterrissage`) : montants arrondis, état `dedans` / `depasse`, valeurs absolues ;
 * le front n'additionne rien. Sans ventilation (option désactivée, période clôturée, serveur d'avant) : les totaux seuls, sans lignes CAPEX / OPEX.
 */
const props = defineProps<{ synthese: SyntheseCampagnePeriodeApi; portee?: string; compact?: boolean }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()
const k = (v: number | null): string => (v === null ? t('socle.cellule.vide') : formaterK(v))
const court = computed(() => t(`budget.periode_campagne.${props.synthese.synthese.periode}`))

type LigneCase = { nature: 'capex' | 'opex'; libelle: string; montant: string; rouge: boolean }
type CaseBandeau = { cle: string; titre: string; total: string; rouge: boolean; douce: boolean; lignes: readonly LigneCase[]; note: string | null }

const lignes = (c: { capex: number | null; opex: number | null } | null | undefined): readonly LigneCase[] =>
  c === null || c === undefined || c.capex === null || c.opex === null ? [] : [
    { nature: 'capex', libelle: t('budget_ventile.nature.capex'), montant: formaterK(c.capex), rouge: false },
    { nature: 'opex', libelle: t('budget_ventile.nature.opex'), montant: formaterK(c.opex), rouge: false },
  ]

const cases = computed<readonly CaseBandeau[]>(() => {
  const { synthese: s, bandeau: b, atterrissage: a } = props.synthese
  const v = b.ventilationPeriode ?? null
  // Sans bloc serveur : l'écart de la synthèse porte le signe (retenu − base) ; sa valeur absolue est montrée, le rouge vient de son sens.
  const depasse = v === null ? (s.ecart ?? 0) > 0 : v.ecart.etat === 'depasse'
  const reste = v === null ? (s.ecart === null ? null : Math.abs(s.ecart)) : v.ecart.total
  const ligneReste = (n: 'capex' | 'opex'): readonly LigneCase[] => {
    const l = v?.ecart[n]
    return l === null || l === undefined ? [] : [{ nature: n, libelle: l.etat === 'depasse' ? t(`budget_ventile.bandeau.${n}_depasse`) : t(`budget_ventile.nature.${n}`), montant: formaterK(l.montant), rouge: l.etat === 'depasse' }]
  }
  const atterrissageDepasse = (a.ecart ?? 0) > 0
  return [
    { cle: 'budget', titre: t('budget_ventile.bandeau.periode.budget', { periode: court.value }), total: k(v === null ? s.base : v.base.total), rouge: false, douce: true, lignes: lignes(v?.base), note: t('budget.arbitrer.bandeau.mois', { n: b.mois, portee: props.portee ?? '' }).trim() },
    { cle: 'retenus', titre: t('budget_ventile.bandeau.periode.retenus', { periode: court.value }), total: k(v === null ? s.retenu : v.retenu.total), rouge: depasse, douce: false, lignes: lignes(v?.retenu), note: null },
    {
      cle: 'reste', titre: t(depasse ? 'budget_ventile.bandeau.periode.depassement' : 'budget_ventile.bandeau.periode.reste', { periode: court.value }), total: k(reste), rouge: depasse, douce: false,
      lignes: [...ligneReste('capex'), ...ligneReste('opex')], note: null,
    },
    {
      cle: 'atterrissage', titre: t('budget_ventile.bandeau.periode.atterrissage'), total: k(a.total), rouge: atterrissageDepasse, douce: true, lignes: [],
      note: t('budget.arbitrer.bandeau.atterrissage_detail', { ecart: formaterK(Math.abs(a.ecart ?? 0)), disponible: k(a.disponible) }),
    },
  ]
})
</script>

<template>
  <div
    class="cartouche"
    :class="{ compact }"
  >
    <div
      v-for="c in cases"
      :key="c.cle"
      class="case"
      :class="{ douce: c.douce }"
      :data-testid="`case-${c.cle}`"
    >
      <span class="k">{{ c.titre }}</span>
      <p
        class="grand"
        :class="{ rouge: c.rouge }"
        data-testid="total"
      >
        {{ c.total }} <small>{{ t('budget.arbitrer.unite') }}</small>
      </p>
      <p
        v-if="compact && (c.lignes.length > 0 || c.note)"
        class="sous"
        data-testid="sous"
      >
        {{ c.lignes.length > 0 ? c.lignes.map((l) => `${l.libelle} ${l.montant}`).join(' · ') : c.note }}
      </p>
      <p
        v-for="l in c.lignes"
        :key="l.nature"
        class="nature"
        :class="{ rouge: l.rouge }"
        :data-testid="`ligne-${l.nature}`"
      >
        <span>{{ l.libelle }}</span>
        <span class="montant">{{ l.montant }}</span>
      </p>
      <p
        v-if="c.note !== null"
        class="note"
        data-testid="note"
      >
        {{ c.note }}
      </p>
    </div>
  </div>
</template>

<style scoped>
.cartouche { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 12rem), 1fr)); }
.case { padding: 0.75rem 1.1rem 0.9rem; border-left: 1px solid var(--bordure); min-width: 0; }
.case:first-child { border-left: 0; }
.douce { background: var(--surface-douce); }
.k { display: block; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.grand { margin: 0.15rem 0 0.6rem; font-size: 1.6rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.grand small { font-size: 0.85rem; font-weight: 500; color: var(--texte-secondaire); }
.nature { display: flex; justify-content: space-between; gap: 1rem; margin: 0.3rem 0; font-size: 0.95rem; color: var(--texte-secondaire); }
.montant { font-variant-numeric: tabular-nums; }
.rouge { color: var(--graphe-alerte); }
.compact .case { padding: 0.55rem 1rem 0.6rem; }
.compact .grand { margin: 0.1rem 0 0.15rem; font-size: 1.5rem; }
.compact .nature, .compact .note { display: none; }
.compact .sous { margin: 0; font-size: 0.78rem; line-height: 1.3; color: var(--texte-secondaire); }
.note { margin: 0.4rem 0 0; font-size: 0.78rem; color: var(--texte-secondaire); }
</style>
