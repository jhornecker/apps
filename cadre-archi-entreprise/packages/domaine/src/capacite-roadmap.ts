import { arrondi2 } from './capacite.ts'
import type { VueCapacite } from './capacite-moteur.ts'
import type { RepartitionSquads } from './capacite-squads.ts'

// Lectures calculées des vues capacitaires (L5-E01b) : phrases de « Lecture du scénario » (planification) et de « Lecture du capacitaire »
// (roadmap), rendues comme les insights existants : **un code et des paramètres** (jamais une phrase), le texte est composé par l'écran ou
// le service de rendu. Fonctions pures, déterministes, sans IA. Aucun chiffre n'est calculé ailleurs que dans le moteur.

export type InsightCapacite = {
  readonly code: string
  readonly ton: 'ok' | 'neutre' | 'info' | 'alerte'
  readonly params: Readonly<Record<string, string | number | readonly string[]>>
}

/** Lecture d'un scénario par squad : squads pleines, relais, ce qui est hors capacité, squads sans charge. */
export const insightsSquads = (r: RepartitionSquads): readonly InsightCapacite[] => {
  const sortie: InsightCapacite[] = []
  const portes = r.lignes.reduce((s, l) => s + l.blocs.length, 0)
  if (r.horsCapacite.length === 0 && portes > 0) sortie.push({ code: 'tout_rentre', ton: 'ok', params: { n: portes } })
  for (const l of r.lignes) {
    if (l.pic !== null && l.pic >= 1 - 1e-9 && l.blocs.length > 0) sortie.push({ code: 'squad_pleine', ton: 'alerte', params: { squad: l.code, pourcentage: Math.round(l.pic * 100) } })
  }
  if (r.horsCapacite.length > 0) {
    sortie.push({
      code: 'hors_capacite', ton: 'alerte',
      params: { n: r.horsCapacite.length, initiatives: [...new Set(r.horsCapacite.map((b) => b.initiative))].toSorted((x, y) => Number(x > y) - Number(x < y)), fragmentes: r.horsCapacite.filter((b) => b.cause === 'fragmentation').length },
    })
  }
  if (r.relais > 0) sortie.push({ code: 'relais', ton: 'info', params: { n: r.relais } })
  const vides = r.lignes.filter((l) => l.blocs.length === 0).map((l) => l.code)
  if (vides.length > 0) sortie.push({ code: 'squads_sans_charge', ton: 'neutre', params: { squads: vides } })
  return sortie
}

/** Bandeau de la planification : verdict du moteur, propositions nommées dans l'ordre de la spec, coût projeté du scénario. Aucun calcul ici : les chiffres sont ceux de `VueCapacite`. */
export const bandeauSquads = (vue: VueCapacite, r: RepartitionSquads): readonly InsightCapacite[] => {
  const sortie: InsightCapacite[] = []
  const params = { squads: r.lignes.length, n: r.horsCapacite.length }
  if (vue.verdict === 'ne_rentre_pas') sortie.push({ code: 'bandeau_ne_rentre_pas', ton: 'alerte', params })
  else if (vue.verdict === 'etendu') sortie.push({ code: 'bandeau_etendu', ton: 'info', params })
  else sortie.push({ code: 'bandeau_nominal', ton: 'ok', params })
  for (const p of vue.propositions) {
    if (p.type === 'ajouter_squad') sortie.push({ code: 'bandeau_ajouter_squad', ton: 'info', params: { nombre: p.squads?.nombre ?? 1, debut: p.squads?.debut ?? '' } })
    else sortie.push({ code: p.type === 'allonger' ? 'bandeau_allonger' : 'bandeau_decaler', ton: 'info', params: { initiatives: p.cibles.map((c) => c.initiative) } })
  }
  sortie.push({ code: 'bandeau_cout', ton: 'neutre', params: { cout: vue.cout.total.total } })
  return sortie
}

export type BandeCapacitaire = {
  readonly portefeuille: string
  /** `souhaite` : portefeuille non arbitré, besoin estimé sur les dates souhaitées ; `initiatives` : sur les dates des initiatives (UX-E12-F01). */
  readonly source: 'scenario' | 'souhaite' | 'initiatives'
  readonly elu: boolean
  readonly vue: VueCapacite
}

/** Lecture d'un portefeuille de la roadmap : verdict, propositions nommées (dans l'ordre de la spec), squads libérables, état d'arbitrage. */
export const lectureCapacitaire = (b: BandeCapacitaire): readonly InsightCapacite[] => {
  const p = b.portefeuille
  const v = b.vue
  const sortie: InsightCapacite[] = []
  const trimestres = (etat: 'etendu' | 'ne_rentre_pas'): readonly string[] => v.trimestres.filter((t) => t.etat === etat).map((t) => t.trimestre)
  if (b.source === 'souhaite') sortie.push({ code: 'capa_non_arbitre', ton: 'info', params: { portefeuille: p } })
  if (v.alertes.some((a) => a.code === 'enveloppe_manquante' || a.code === 'gabarit_manquant')) sortie.push({ code: 'capa_enveloppe_manquante', ton: 'alerte', params: { portefeuille: p } })
  if (v.verdict === 'nominal') sortie.push({ code: 'capa_nominal', ton: 'ok', params: { portefeuille: p } })
  if (v.verdict === 'etendu') sortie.push({ code: 'capa_etendu', ton: 'info', params: { portefeuille: p, trimestres: trimestres('etendu'), pic: arrondi2(Math.max(0, ...v.trimestres.map((t) => t.besoin))) } })
  if (v.verdict === 'ne_rentre_pas') {
    sortie.push({ code: 'capa_ne_rentre_pas', ton: 'alerte', params: { portefeuille: p, trimestres: trimestres('ne_rentre_pas'), pic: arrondi2(Math.max(0, ...v.trimestres.map((t) => t.besoin))) } })
    for (const pr of v.propositions) {
      if (pr.type === 'ajouter_squad') sortie.push({ code: 'capa_ajouter_squad', ton: 'info', params: { portefeuille: p, nombre: pr.squads?.nombre ?? 1, debut: pr.squads?.debut ?? '' } })
      else sortie.push({ code: pr.type === 'allonger' ? 'capa_allonger' : 'capa_decaler', ton: 'info', params: { portefeuille: p, initiatives: pr.cibles.map((c) => c.initiative) } })
    }
    if (!b.elu && b.source !== 'initiatives' && v.nouvellesSquads.length > 0) sortie.push({ code: 'capa_proposee_decision', ton: 'neutre', params: { portefeuille: p } })
  }
  for (const s of v.squads) if (s.liberable !== null) sortie.push({ code: 'capa_liberable', ton: 'info', params: { portefeuille: p, squad: s.code, trimestre: s.liberable } })
  if (v.nonChiffres.length > 0) sortie.push({ code: 'capa_non_chiffres', ton: 'neutre', params: { portefeuille: p, n: v.nonChiffres.length } })
  return sortie
}

export type ResumeCapacitaire = {
  /** Squads de la roadmap : enveloppes et squads de scénario. */
  readonly squads: number
  /** Squads-années sur la fenêtre affichée (somme des squads par trimestre ÷ 4). */
  readonly squadsAn: number
  readonly coutTotal: number
}

export const resumeCapacitaire = (bandes: readonly BandeCapacitaire[]): ResumeCapacitaire => ({
  squads: bandes.reduce((s, b) => s + (b.vue.enveloppe ?? 0) + b.vue.squads.length, 0),
  squadsAn: arrondi2(bandes.reduce((s, b) => s + b.vue.trimestres.reduce((t, q) => t + q.squads, 0), 0) / 4),
  coutTotal: bandes.reduce((s, b) => s + b.vue.cout.total.total, 0),
})
