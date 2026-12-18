<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import InfoCalcul from '~/components/socle/InfoCalcul.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { SyntheseCampagnePeriodeApi } from '~/utils/grille-campagne'

/**
 * Les quatre cases du bandeau de l'annuelle (UX-E04-F21, PNG `arbitrage-bandeau/proposition-mixte-v2.png` et `q3-une-nature-depasse.png`) : Budget de l'exercice,
 * Retenus, Reste à affecter (ou Dépassement), Atterrissage (15 déc. : remplace « Initiatives non retenues » à la demande du porteur) ; le total en gros, puis CAPEX et OPEX
 * (la quatrième case : l'atterrissage de l'exercice et son écart à l'enveloppe, en rouge au-delà). Tout vient de `bandeau.ventilation` : montants arrondis
 * au millier par le serveur, états `dedans` / `depasse` (jamais déduits d'un signe), montants de dépassement en valeur absolue. Le front n'additionne rien.
 * Sans ventilation (option désactivée), les lignes CAPEX / OPEX sont absentes ; sans bloc (ancien serveur), les totaux de la synthèse.
 */
/** `compact` (haut de l'Arbitrage, E3/E4) : une rangée basse, une ligne de précision et une définition en une ligne par case ; les lignes CAPEX / OPEX passent en précision. */
const props = defineProps<{ synthese: SyntheseCampagnePeriodeApi; compact?: boolean; libelle?: (code: string) => string }>()
const { t } = useI18n()
const { formaterK } = useFormatBudget()
const engageProjete = computed(() => t('budget.roadmap.entete.engage') + ' ' + formaterK(props.synthese.entete.engage) + ' · ' + t('budget.roadmap.entete.projete') + ' ' + formaterK(props.synthese.entete.projete))
const k = (v: number | null): string => (v === null ? t('socle.cellule.vide') : formaterK(v))
const ligneInfo = (cle: string, v: number | null): { libelle: string; valeur: string } => ({ libelle: t(`definitions_budget.ligne.${cle}`), valeur: k(v) })
/** Définition d'une phrase et calcul en détail de chaque case, avec les montants du serveur (le front n'additionne rien : chaque ligne est un montant servi). */
const infos = computed(() => {
  const { synthese: s, bandeau } = props.synthese
  const v = bandeau.ventilation ?? null
  const enveloppe = v?.budget.total ?? s.base
  const retenus = v?.retenus.total ?? s.retenu
  const reste = v?.reste.total ?? s.annuelle?.resteAAffecter ?? null
  const e = props.synthese.entete
  return {
    budget: { definition: t('definitions_budget.enveloppe'), lignes: v === null ? [] : [...(v.budget.capex === null ? [] : [ligneInfo('capex', v.budget.capex)]), ...(v.budget.opex === null ? [] : [ligneInfo('opex', v.budget.opex)])] },
    retenus: { definition: t('definitions_budget.retenus'), lignes: [ligneInfo('engage', e.engage), ligneInfo('plus_projete', e.projete), ligneInfo('egal_retenus', retenus)] },
    reste: { definition: t('definitions_budget.reste'), lignes: [ligneInfo('enveloppe', enveloppe), ligneInfo('moins_retenus', retenus), ligneInfo('egal_reste', reste)] },
    atterrissage: { definition: t('definitions_budget.atterrissage'), lignes: [] },
  } as Record<string, { definition: string; lignes: readonly { libelle: string; valeur: string }[] }>
})

/**
 * C1 (5e passe) : après un geste de l'arbitrage (retenir, décaler, retirer), dire ce qu'il a fait sur l'atterrissage, avec les montants du serveur avant et après.
 * Un portefeuille sous son enveloppe y est compté à son enveloppe : décaler une de ses initiatives ne bouge alors pas l'atterrissage, et la ligne le dit.
 */
const releve = computed(() => ({ retenus: props.synthese.bandeau.ventilation?.retenus.total ?? props.synthese.synthese.retenu, total: props.synthese.atterrissage.total, ecart: props.synthese.atterrissage.ecart ?? 0 }))
const effet = ref<{ texte: string } | null>(null)
watch(releve, (n, a) => {
  if (a === undefined || n.retenus === a.retenus) return
  if (n.total === a.total) { effet.value = { texte: t('budget.arbitrer.bandeau.effet_nul') }; return }
  const cle = a.ecart > 0 && n.ecart <= 0 ? 'effet_resorbe' : 'effet_bouge'
  effet.value = { texte: t(`budget.arbitrer.bandeau.${cle}`, { avant: k(a.total), apres: k(n.total) }) }
})
const levier = computed(() => {
  const a = props.synthese.atterrissage
  if ((a.ecart ?? 0) <= 0) return null
  const ptf = a.portefeuilles.filter((p) => p.portefeuille !== null && (p.ecart ?? 0) > 0).map((p) => (props.libelle ?? ((c: string) => c))(p.portefeuille ?? '')).join(', ')
  return t('budget.arbitrer.bandeau.levier', { portefeuilles: ptf })
})

type LigneCase = { nature: 'capex' | 'opex'; libelle: string; montant: string; rouge: boolean }
type CaseBandeau = { cle: string; titre: string; total: string; rouge: boolean; douce: boolean; lignes: readonly LigneCase[]; note: string | null; detail?: string; sous?: string | null; definition?: string; rougeSous?: boolean; enveloppes?: string }

const ligne = (nature: 'capex' | 'opex', montant: number | null, rouge = false, libelle = t(`budget_ventile.nature.${nature}`)): readonly LigneCase[] =>
  montant === null ? [] : [{ nature, libelle, montant: formaterK(montant), rouge }]

/** E5 : une ligne sous « Budget de l'exercice » qui dit pourquoi les enveloppes des portefeuilles ne font pas le budget (somme et écart rendus par le serveur). */
const phraseEnveloppes = computed((): string | undefined => {
  const e = props.synthese.bandeau.enveloppesPortefeuilles ?? null
  if (e === null) return undefined
  const cle = e.ecart === 0 ? 'zero' : e.ecart > 0 ? 'non_reparti' : 'au_dela'
  return t(`budget.arbitrer.bandeau.enveloppes.${cle}`, { somme: formaterK(e.somme), ecart: formaterK(Math.abs(e.ecart)) })
})

const cases = computed<readonly CaseBandeau[]>(() => {
  const { synthese: s, bandeau, atterrissage: a } = props.synthese
  // Quatrième case : l'atterrissage de l'exercice, calculé par le serveur ; rouge quand il dépasse le disponible (le même sens que la ligne de pilotage).
  const caseAtterrissage: CaseBandeau = {
    cle: 'atterrissage', titre: t('budget_ventile.bandeau.periode.atterrissage'), total: k(a.total), rouge: (a.ecart ?? 0) > 0, douce: false, lignes: [],
    note: t('budget.arbitrer.bandeau.atterrissage_detail', { ecart: formaterK(Math.abs(a.ecart ?? 0)), disponible: k(a.disponible) }),
    definition: t('budget.arbitrer.bandeau.def_atterrissage'), rougeSous: (a.ecart ?? 0) > 0,
    sous: (a.ecart ?? 0) > 0
      ? t('budget.arbitrer.bandeau.atterrissage_depasse', { ecart: formaterK(Math.abs(a.ecart ?? 0)), portefeuilles: a.portefeuilles.filter((p) => p.portefeuille !== null && (p.ecart ?? 0) > 0).map((p) => (props.libelle ?? ((c: string) => c))(p.portefeuille ?? '')).join(', ') })
      : t('budget.arbitrer.bandeau.atterrissage_dedans', { ecart: formaterK(Math.abs(a.ecart ?? 0)) }),
  }
  const nbIni = t('budget.roadmap.entete.initiatives', { n: props.synthese.entete.initiatives }, props.synthese.entete.initiatives)
  const v = bandeau.ventilation ?? null
  if (v === null) {
    return [
      { cle: 'budget', titre: t('budget_ventile.bandeau.budget'), total: k(s.base), rouge: false, douce: true, lignes: [], note: null, sous: t('budget.arbitrer.bandeau.def_budget') },
      { cle: 'retenus', titre: t('budget_ventile.bandeau.retenus'), total: k(s.retenu), rouge: false, douce: false, lignes: [], note: null, sous: `${nbIni} · ${engageProjete.value}` },
      { cle: 'reste', titre: t('budget_ventile.bandeau.reste'), total: k(s.annuelle?.resteAAffecter ?? null), rouge: false, douce: false, lignes: [], note: null, sous: t('budget.arbitrer.bandeau.def_reste') },
      caseAtterrissage,
    ]
  }
  const depasse = v.reste.etat === 'depasse'
  const reste = (nature: 'capex' | 'opex'): readonly LigneCase[] => {
    const l = v.reste[nature]
    return l === null ? [] : ligne(nature, l.montant, l.etat === 'depasse', l.etat === 'depasse' ? t(`budget_ventile.bandeau.${nature}_depasse`) : undefined)
  }
  return [
    { cle: 'budget', titre: t('budget_ventile.bandeau.budget'), total: k(v.budget.total), rouge: false, douce: true, lignes: [...ligne('capex', v.budget.capex), ...ligne('opex', v.budget.opex)], note: null, sous: [...ligne('capex', v.budget.capex), ...ligne('opex', v.budget.opex)].map((l) => `${l.libelle} ${l.montant}`).join(' · ') || t('budget.arbitrer.bandeau.def_budget'), ...(phraseEnveloppes.value === undefined ? {} : { enveloppes: phraseEnveloppes.value }) },
    {
      cle: 'retenus', titre: t('budget_ventile.bandeau.retenus'), total: k(v.retenus.total), rouge: depasse, douce: false,
      lignes: [...ligne('capex', v.retenus.capex, v.reste.capex?.etat === 'depasse'), ...ligne('opex', v.retenus.opex, v.reste.opex?.etat === 'depasse')], note: null, detail: engageProjete.value, sous: `${nbIni} · ${engageProjete.value}`,
    },
    { cle: 'reste', titre: t(depasse ? 'budget_ventile.bandeau.depassement' : 'budget_ventile.bandeau.reste'), total: k(v.reste.total), rouge: depasse, douce: false, lignes: [...reste('capex'), ...reste('opex')], note: null, sous: t('budget.arbitrer.bandeau.def_reste') },
    caseAtterrissage,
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
      :class="{ douce: c.douce, 'filet-rouge': compact && c.cle === 'atterrissage' && c.rougeSous }"
      :data-testid="`case-${c.cle}`"
    >
      <span class="k">{{ c.titre }}
        <InfoCalcul
          :definition="infos[c.cle]?.definition ?? ''"
          :lignes="infos[c.cle]?.lignes"
          :etiquette="t('definitions_budget.etiquette', { terme: c.titre })"
          :alignement="c.cle === 'atterrissage' ? 'droite' : 'gauche'"
          :data-testid="c.cle === 'reste' ? 'reste-info' : undefined"
        />
      </span>
      <p
        class="grand"
        :class="{ rouge: c.rouge }"
        data-testid="total"
      >
        {{ c.total }} <small>{{ t('budget.arbitrer.unite') }}</small>
      </p>
      <p
        v-if="compact && c.sous"
        class="sous"
        :class="{ rouge: c.rougeSous }"
        data-testid="sous"
      >
        {{ c.sous }}
      </p>
      <p
        v-if="compact && c.cle === 'atterrissage' && levier"
        class="sous levier"
        data-testid="levier"
      >
        {{ levier }}
      </p>
      <p
        v-if="c.cle === 'atterrissage' && effet"
        class="sous effet"
        role="status"
        data-testid="effet"
      >
        {{ effet.texte }}
      </p>
      <p
        v-if="compact && c.definition"
        class="sous"
        data-testid="definition"
      >
        {{ c.definition }}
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
        v-if="c.detail"
        class="note"
        data-testid="engage-projete"
      >
        {{ c.detail }}
      </p>
      <p
        v-if="c.enveloppes"
        class="note"
        data-testid="ecart-enveloppes"
      >
        {{ c.enveloppes }}
      </p>
      <p
        v-if="c.note !== null"
        class="note"
        data-testid="non-chiffrees"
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
.compact .sous.rouge { color: var(--graphe-alerte); font-weight: 600; }
.compact .filet-rouge { border-left: 3px solid var(--graphe-alerte); }
.effet { margin: 0.15rem 0; font-size: 0.78rem; font-weight: 600; color: var(--texte); }
.levier { font-style: normal; }
.note { margin: 0.4rem 0 0; font-size: 0.72rem; font-style: italic; opacity: 0.75; color: var(--texte-secondaire); }
</style>
