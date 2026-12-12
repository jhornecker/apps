import type { DateIso } from '@cadre/domaine'

// Faits du deck de la porte B (LLD docs/lld/deck-porte-b.md § 3). Tout est calculé par le code, lu avec les droits du demandeur ; l'assistant ne reçoit
// que ces faits et ne les cite que par **référence** (`ref`), jamais par valeur. Codes neutres : le service de rendu traduit.

export const ORIGINES_FAIT = ['validation', 'enjeux', 'okr', 'budget', 'equipe', 'roadmap', 'instance', 'avis'] as const
export type OrigineFait = (typeof ORIGINES_FAIT)[number]

/** Bornes du contrat (LLD § 3) : corps ≤ 64 Ko vers l'assistant comme vers le rendu. */
export const BORNES_PORTE_B = { enjeux: 10, resultatsCles: 20, trimestres: 12, lots: 20, attendus: 50, alertes: 50, note: 1000, gaps: 10 } as const

/** Une section est lue avec les droits du demandeur ; refusée ou hors extension, elle ne porte aucune donnée (LLD § 3). */
export type SectionPorteB<T> = { readonly statut: 'ok'; readonly donnees: T } | { readonly statut: 'inaccessible' }

export type EnjeuServiPorteB = {
  readonly ref: string
  readonly id: string
  readonly code: string | null
  readonly titre: string
  readonly niveau: string
  readonly lien: 'direct' | 'via_gap'
  readonly porteur: string | null
  /** Enjeu stratégique dont il dépend (un opérationnel) ; nul pour un stratégique. */
  readonly strategique: { readonly code: string; readonly titre: string } | null
}

export type GapPorteB = { readonly ref: string; readonly id: string; readonly titre: string; readonly echeance: DateIso | null }

export type ResultatClePorteB = {
  readonly ref: string
  readonly enjeu: string
  readonly libelle: string
  readonly mode: string
  readonly unite: string
  readonly depart: number | null
  readonly actuel: number | null
  readonly cible: number | null
  readonly progression: number | null
}

export type TrimestreBudgetPorteB = { readonly ref: string; readonly trimestre: string; readonly build: number; readonly run: number; readonly total: number }

export type EquipePorteB = {
  readonly ref: string
  readonly code: string
  readonly libelle: string
  readonly personnes: number
  readonly internes: number | null
  readonly externes: number | null
  readonly debut: string | null
  readonly fin: string | null
  /** Coût facial trimestriel de l'équipe (euros) ; nul si son coût n'est pas renseigné. Un signal, pas une affectation. */
  readonly coutTrimestre: number | null
}

/** Situation du portefeuille sur l'exercice, lue comme l'écran Budget (`listerSynthesesCampagnes`) : euros ; « arbitré » = retenu + projeté. */
export type SituationPortefeuillePorteB = {
  readonly enveloppe: number | null
  readonly arbitre: number
  readonly consomme: number
  /** Part de l'exercice de l'initiative (somme de ses trimestres de l'exercice). */
  readonly dontInitiative: number
  /** Enveloppe moins arbitré ; nul sans enveloppe. */
  readonly disponible: number | null
  readonly voyant: 'dans_enveloppe' | 'proche_plafond' | 'depassement' | 'sans_enveloppe'
}

/** Signal des équipes du portefeuille (`lireEcartEquipes`) : capacité fixée par l'exercice comparée au coût facial annuel des équipes, en euros. */
export type SignalEquipesPorteB = {
  readonly trimestre: string
  readonly coutAnnuel: number | null
  readonly capaciteAnnuelle: number | null
  readonly ecartAnnuel: number | null
  readonly statut: string
}

export type LotPorteB = { readonly ref: string; readonly id: string; readonly titre: string; readonly statut: string; readonly debut: string | null; readonly fin: string | null }

export type AttenduPorteB = { readonly ref: string; readonly code: string; readonly statut: string; readonly source: 'declare' | 'calcule'; readonly note: string | null }
export type AlertePorteB = { readonly ref: string; readonly code: string; readonly niveau: string; readonly cible: string | null }

export type FaitsPorteB = {
  readonly garde: {
    readonly initiative: { readonly id: string; readonly titre: string; readonly validation: string; readonly complexite: string | null }
    readonly portefeuille: { readonly code: string; readonly libelle: string } | null
    readonly porte: { readonly code: 'b'; readonly libelle: string; readonly etat: string; readonly issue: string | null; readonly prevue: DateIso | null; readonly instance: string }
    readonly score: { readonly fournis: number; readonly total: number; readonly pourcent: number }
    readonly photographie: { readonly date: DateIso; readonly version: number }
  }
  readonly enjeux: SectionPorteB<{ readonly lignes: readonly EnjeuServiPorteB[]; readonly gaps: readonly GapPorteB[]; readonly strategiquesTotal: number; readonly strategiquesTouches: number }>
  readonly okr: SectionPorteB<{ readonly resultats: readonly ResultatClePorteB[] }>
  readonly budget: SectionPorteB<{
    readonly exercice: string
    readonly maturite: string
    readonly coutTotalAlloue: number
    readonly trimestres: readonly TrimestreBudgetPorteB[]
    readonly enveloppePortefeuille: number | null
    /** Nulle si la lecture est refusée ou si l'initiative n'a pas de portefeuille de l'exercice. */
    readonly situation: SituationPortefeuillePorteB | null
    readonly equipes: SignalEquipesPorteB | null
  }>
  readonly porteurs: SectionPorteB<{
    readonly porteurIt: string | null
    readonly sponsor: string | null
    /** Rédacteur de la demande d'avis de la design authority (Q4) ; nul sans demande. */
    readonly architecteReferent: string | null
    readonly avis: { readonly requis: boolean; readonly avis: string | null; readonly decision: string | null; readonly seance: DateIso | null } | null
    readonly equipe: EquipePorteB | null
  }>
  readonly trajectoire: SectionPorteB<{ readonly lots: readonly LotPorteB[]; readonly alertes: readonly AlertePorteB[] }>
  readonly decision: { readonly attendus: readonly AttenduPorteB[]; readonly alertes: readonly AlertePorteB[] }
}

const ke = (euros: number): number => Math.round(euros / 1000)

export type FaitRef = { readonly ref: string; readonly libelle: string; readonly valeur: string | number | null; readonly origine: OrigineFait }

type Poser = (ref: string, libelle: string, valeur: string | number | null, origine: OrigineFait) => void

const poserEnjeux = (s: FaitsPorteB['enjeux'], poser: Poser): void => {
  if (s.statut !== 'ok') return
  poser('enjeux.total', 'Enjeux servis', s.donnees.lignes.length, 'enjeux')
  poser('enjeux.strategiques', 'Enjeux stratégiques touchés', s.donnees.strategiquesTouches, 'enjeux')
  for (const e of s.donnees.lignes) poser(e.ref, e.titre, e.lien, 'enjeux')
  for (const g of s.donnees.gaps) poser(g.ref, g.titre, g.echeance, 'enjeux')
}

const poserSituationBudget = (p: NonNullable<Extract<FaitsPorteB['budget'], { statut: 'ok' }>['donnees']['situation']>, poser: Poser): void => {
  poser('budget.arbitre', 'Arbitré du portefeuille (k€)', ke(p.arbitre), 'budget')
  poser('budget.consomme', 'Consommé du portefeuille (k€)', ke(p.consomme), 'budget')
  poser('budget.dont_initiative', 'Dont l\'initiative (k€)', ke(p.dontInitiative), 'budget')
  if (p.disponible !== null) poser('budget.disponible', 'Disponible après l\'initiative (k€)', ke(p.disponible), 'budget')
  poser('budget.voyant', 'Voyant de l\'enveloppe', p.voyant, 'budget')
}

const poserEquipesBudget = (e: NonNullable<Extract<FaitsPorteB['budget'], { statut: 'ok' }>['donnees']['equipes']>, poser: Poser): void => {
  if (e.coutAnnuel !== null) poser('equipes.cout_annuel', 'Coût annuel des équipes du portefeuille (k€)', ke(e.coutAnnuel), 'equipe')
  if (e.capaciteAnnuelle !== null) poser('equipes.capacite_annuelle', 'Capacité fixée par l\'exercice (k€)', ke(e.capaciteAnnuelle), 'equipe')
  if (e.ecartAnnuel !== null) poser('equipes.ecart_annuel', 'Écart capacité moins coût des équipes (k€)', ke(e.ecartAnnuel), 'equipe')
  poser('equipes.statut', 'Signal des équipes', e.statut, 'equipe')
}

const poserBudget = (s: FaitsPorteB['budget'], poser: Poser): void => {
  if (s.statut !== 'ok') return
  const b = s.donnees
  // Montants en k€ dans l'index (libellé « (k€) ») : une slide libre les affiche tels quels, comme le reste du deck.
  poser('budget.total', 'Coût total alloué (k€)', ke(b.coutTotalAlloue), 'budget')
  poser('budget.maturite', 'Nature du chiffrage', b.maturite, 'budget')
  if (b.enveloppePortefeuille !== null) poser('budget.enveloppe', 'Enveloppe du portefeuille (k€)', ke(b.enveloppePortefeuille), 'budget')
  for (const t of b.trimestres) poser(t.ref, `${t.trimestre} (k€)`, ke(t.total), 'budget')
  if (b.situation !== null) poserSituationBudget(b.situation, poser)
  if (b.equipes !== null) poserEquipesBudget(b.equipes, poser)
}

const poserPorteurs = (s: FaitsPorteB['porteurs'], poser: Poser): void => {
  if (s.statut !== 'ok') return
  const p = s.donnees
  if (p.equipe !== null) poser(p.equipe.ref, `${p.equipe.libelle} (ETP)`, p.equipe.personnes, 'equipe')
  if (p.avis?.avis != null) poser('avis.avis', 'Avis de la design authority', p.avis.avis, 'avis')
}

/**
 * Index à plat des faits citables (`ref` → libellé, valeur, origine) : c'est la seule source des valeurs que l'assistant peut citer dans ses slides
 * libres. Une section inaccessible n'ajoute rien. Pure.
 */
export const indexerFaitsPorteB = (f: FaitsPorteB): ReadonlyMap<string, FaitRef> => {
  const index = new Map<string, FaitRef>()
  const poser: Poser = (ref, libelle, valeur, origine) => void index.set(ref, { ref, libelle, valeur, origine })
  poser('garde.etat', 'État de la porte', f.garde.porte.etat, 'validation')
  poser('garde.seance', 'Séance prévue', f.garde.porte.prevue, 'instance')
  poser('garde.score', 'Attendus fournis (%)', f.garde.score.pourcent, 'validation')
  poserEnjeux(f.enjeux, poser)
  if (f.okr.statut === 'ok') for (const r of f.okr.donnees.resultats) poser(r.ref, r.libelle, r.progression, 'okr')
  poserBudget(f.budget, poser)
  poserPorteurs(f.porteurs, poser)
  if (f.trajectoire.statut === 'ok') {
    for (const l of f.trajectoire.donnees.lots) poser(l.ref, l.titre, l.statut, 'roadmap')
    for (const a of f.trajectoire.donnees.alertes) poser(a.ref, a.code, a.niveau, 'roadmap')
  }
  for (const a of f.decision.attendus) {
    poser(a.ref, a.code, a.statut, 'validation')
    if (a.note !== null) poser(`${a.ref}.note`, a.code, a.note, 'validation')
  }
  for (const a of f.decision.alertes) poser(a.ref, a.code, a.niveau, 'validation')
  return index
}
