import { coutFacialTrimestriel, nomPersonneDesignee, PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT, type Exercice, type Initiative } from '@cadre/domaine'
import type { DepsPortefeuilles } from '../requetes/portefeuilles.ts'
import { lireArbreEnjeux, type ArbreEnjeuxApi } from '../requetes/arbre-enjeux.ts'
import { tousVisibles } from '../requetes/commun.ts'
import { nomsDesDesignees } from '../requetes/noms.ts'
import { enjeuxServis } from '../requetes/enjeux-servis.ts'
import { exerciceParDefaut } from '../requetes/exercice.ts'
import { lireLotsInitiative } from '../requetes/lire-lots.ts'
import type { ValidationVue } from '../requetes/validation.ts'
import type { CarteRevue } from './carte-revue.ts'
import { exigerBudget } from '../extensions.ts'
import { lectureMontants } from '../requetes/budget-initiative.ts'
import { exerciceCalcul } from '../requetes/tjm-exercice.ts'
import { lireEcartEquipes } from '../requetes/ecart-equipes.ts'
import { voyantBudget } from '../requetes/exporter-slide-budget.ts'
import { listerSynthesesCampagnes } from '../requetes/synthese-campagnes.ts'
import { BORNES_PORTE_B, type AlertePorteB, type FaitsPorteB, type SectionPorteB, type SignalEquipesPorteB, type SituationPortefeuillePorteB } from './faits-porte-b.ts'

const INACCESSIBLE = { statut: 'inaccessible' } as const
const ok = <T>(donnees: T): SectionPorteB<T> => ({ statut: 'ok', donnees })
const coupe = (texte: string | null): string | null => (texte === null ? null : texte.slice(0, BORNES_PORTE_B.note))

/**
 * Faits du deck de la porte B (LLD deck-porte-b § 3). Chaque section est lue **avec l'identité du demandeur**, par la lecture qui la sert à l'écran :
 * une lecture refusée (droit, extension inactive) rend la section `inaccessible`, sans aucune donnée, et le reste du deck est produit. Rien n'est lu
 * « en administrateur ». `vue` est la lecture de validation déjà faite par la commande (même photographie).
 */
export const assemblerFaitsPorteB = async (
  deps: DepsPortefeuilles,
  initiative: Initiative,
  vue: ValidationVue,
  porte: CarteRevue,
  photographie: { date: string; version: number },
): Promise<FaitsPorteB> => {
  const etat = await (deps.portefeuilles?.lire() ?? Promise.resolve({ parametrage: PARAMETRAGE_PORTEFEUILLES_PAR_DEFAUT }))
  const { portefeuilles, equipes } = etat.parametrage
  const portefeuille = initiative.portefeuille === null ? null : portefeuilles.find((p) => p.code === initiative.portefeuille) ?? null

  const alertes: AlertePorteB[] = vue.alertes.slice(0, BORNES_PORTE_B.alertes).map((a) => ({ ref: `alerte.${a.code}`, code: a.code, niveau: a.niveau, cible: a.cible ?? null }))

  // --- Enjeux et OKR : la lecture de l'arbre (même calcul que l'écran), restreinte aux enjeux servis par l'initiative.
  const servis = await enjeuxServis(deps)({ initiative: initiative.id })
  const arbre = servis.ok ? await lireArbreEnjeux(deps)() : null
  const enjeuxEtOkr = servis.ok && arbre !== null && arbre.ok ? sectionsEnjeux(servis.valeur.lignes, arbre.valeur, await gapsDe(deps, initiative)) : null

  // --- Trajectoire : les lots, leurs périodes et les alertes de dépendance.
  const lots = await lireLotsInitiative(deps)({ id: initiative.id })

  // --- Budget : exercice par défaut, extension Budget requise.
  const budget = await sectionBudget(deps, initiative, vue)

  // --- Porteurs : l'architecte référent est le rédacteur de la demande d'avis de la design authority (décision du porteur, Q4).
  const demande = porte.avis.demande
  const objetDemande = demande === null ? undefined : await deps.index.lire(demande.id)
  const equipe = initiative.equipe === null ? undefined : equipes.find((e) => e.code === initiative.equipe)

  return {
    garde: {
      initiative: { id: initiative.id, titre: initiative.titre, validation: vue.validation, complexite: vue.complexite.valeur },
      portefeuille: portefeuille === null ? null : { code: portefeuille.code, libelle: portefeuille.libelle },
      porte: { code: 'b', libelle: porte.libelle, etat: porte.etat, issue: porte.issue, prevue: porte.prevue, instance: porte.instance },
      score: porte.score,
      photographie,
    },
    enjeux: enjeuxEtOkr === null ? INACCESSIBLE : ok(enjeuxEtOkr.enjeux),
    okr: enjeuxEtOkr === null ? INACCESSIBLE : ok({ resultats: enjeuxEtOkr.resultats }),
    budget,
    porteurs: ok({
      porteurIt: nomPersonneDesignee(initiative.porteur, await nomsDesDesignees(deps, [initiative.porteur])),
      sponsor: initiative.sponsor,
      architecteReferent: objetDemande === undefined || objetDemande === null ? null : objetDemande.creePar,
      avis: porte.avis.requis ? { requis: porte.avis.requis, avis: porte.avis.avis, decision: porte.avis.decision, seance: porte.avis.seance } : null,
      equipe: equipe === undefined
        ? null
        : { ref: `equipe.${equipe.code}`, code: equipe.code, libelle: equipe.libelle, personnes: equipe.personnes, internes: equipe.internes ?? null, externes: equipe.externes ?? null, debut: equipe.debut ?? null, fin: equipe.fin ?? null, coutTrimestre: coutFacialTrimestriel(equipe) },
    }),
    trajectoire: lots.ok
      ? ok({
          lots: lots.valeur.lots.slice(0, BORNES_PORTE_B.lots).map((l) => ({ ref: `lot.${l.id}`, id: l.id, titre: l.titre, statut: l.statut, debut: l.periode?.debut ?? null, fin: l.periode?.fin ?? null })),
          alertes: alertes.filter((a) => a.code.startsWith('lot_') || a.code.includes('depend') || a.code.includes('chevauch')),
        })
      : INACCESSIBLE,
    decision: {
      attendus: porte.attendus.slice(0, BORNES_PORTE_B.attendus).map((a) => ({ ref: `attendu.${a.code}`, code: a.code, statut: a.statut, source: a.calcule ? 'calcule' : 'declare', note: coupe(a.note) })),
      alertes,
    },
  }
}

const gapsDe = async (deps: DepsPortefeuilles, initiative: Initiative) => {
  const visees = new Set(initiative.liens.filter((l) => l.type === 'vise').map((l) => l.cible as string))
  return (await tousVisibles(deps, 'gap')).filter((g) => visees.has(g.id) && g.statut !== 'abandonne')
}

type Gaps = Awaited<ReturnType<typeof gapsDe>>

const sectionsEnjeux = (
  lignes: readonly { id: string; code: string | null; titre: string; niveau: string; lien: 'direct' | 'via_gap' }[],
  arbre: ArbreEnjeuxApi,
  gaps: Gaps,
) => {
  const operationnels = new Map(arbre.strategiques.flatMap((s) => s.operationnels.map((o) => [o.id, { o, s }] as const)))
  const strategiques = new Map(arbre.strategiques.map((s) => [s.id, s]))
  const nonRattaches = new Map(arbre.nonRattaches.map((o) => [o.id, o]))
  const servis = lignes.slice(0, BORNES_PORTE_B.enjeux).map((l) => {
    const op = operationnels.get(l.id)
    const nr = nonRattaches.get(l.id)
    const st = strategiques.get(l.id)
    return {
      ref: `enjeu.${l.id}`, id: l.id, code: l.code, titre: l.titre, niveau: l.niveau, lien: l.lien,
      porteur: nomPersonneDesignee(op?.o.porteur ?? nr?.porteur ?? st?.porteur ?? null, arbre.noms),
      strategique: op === undefined ? null : { code: op.s.code, titre: op.s.titre },
    }
  })
  const touches = new Set<string>()
  for (const l of lignes) {
    const op = operationnels.get(l.id)
    if (op !== undefined) touches.add(op.s.id)
    else if (strategiques.has(l.id)) touches.add(l.id)
  }
  const resultats = lignes
    .flatMap((l) => (operationnels.get(l.id)?.o ?? nonRattaches.get(l.id))?.resultatsCles.map((r) => ({
      ref: `okr.${l.id}.${r.id}`, enjeu: l.id, libelle: r.libelle, mode: r.mode, unite: r.unite, depart: r.depart, actuel: r.actuel, cible: r.cible, progression: r.progression,
    })) ?? [])
    .slice(0, BORNES_PORTE_B.resultatsCles)
  return {
    enjeux: {
      lignes: servis,
      gaps: gaps.slice(0, BORNES_PORTE_B.gaps).map((g) => ({ ref: `gap.${g.id}`, id: g.id, titre: g.titre, echeance: g.echeance })),
      strategiquesTotal: arbre.strategiques.length,
      strategiquesTouches: touches.size,
    },
    resultats,
  }
}

const sectionBudget = async (deps: DepsPortefeuilles, initiative: Initiative, vue: ValidationVue): Promise<FaitsPorteB['budget']> => {
  if (!exigerBudget(deps).ok) return INACCESSIBLE
  const exercice = exerciceParDefaut(await tousVisibles(deps, 'exercice'))
  const utilisateur = deps.identite.utilisateur()
  if (exercice === undefined || utilisateur === undefined) return INACCESSIBLE
  const lu = lectureMontants(deps, initiative, await exerciceCalcul(deps, exercice), utilisateur)
  const enveloppe = exercice.portefeuilles.find((p) => p.portefeuille === initiative.portefeuille)?.enveloppe ?? null
  const trimestres = lu.montants.trimestresExercice.slice(0, BORNES_PORTE_B.trimestres).map((t) => ({ ref: `budget.${t.trimestre}`, trimestre: t.trimestre, build: t.build, run: t.run, total: t.total }))
  const dontInitiative = lu.montants.trimestresExercice.reduce((s, t) => s + t.total, 0)
  return ok({
    exercice: exercice.id,
    maturite: vue.maturite,
    coutTotalAlloue: lu.montants.coutTotalAlloue,
    trimestres,
    enveloppePortefeuille: enveloppe,
    situation: await situationPortefeuille(deps, initiative, exercice, dontInitiative),
    equipes: await signalEquipes(deps, initiative, exercice),
  })
}

/** Enveloppe, arbitré (retenu + projeté), consommé (retenu), disponible et voyant : la lecture de l'écran Budget, avec ses droits. Refusée : nulle. */
const situationPortefeuille = async (deps: DepsPortefeuilles, initiative: Initiative, exercice: Exercice, dontInitiative: number): Promise<SituationPortefeuillePorteB | null> => {
  if (initiative.portefeuille === null) return null
  const lu = await listerSynthesesCampagnes(deps)({ exercice: exercice.id })
  if (!lu.ok) return null
  const p = lu.valeur.portefeuilles.find((x) => x.portefeuille === initiative.portefeuille)
  if (p === undefined) return null
  // « Arbitré » : le chiffre de la synthèse budgétaire unique (le même que le bandeau, le Flash et la slide), pas une somme refaite ici.
  const arbitre = lu.valeur.budget.portefeuilles.find((x) => x.portefeuille === initiative.portefeuille)?.arbitre ?? p.retenu + p.projete
  return {
    enveloppe: p.enveloppe, arbitre, consomme: p.retenu, dontInitiative,
    disponible: p.enveloppe === null ? null : p.enveloppe - arbitre,
    voyant: voyantBudget({ enveloppe: p.enveloppe, arbitre }),
  }
}

/** Trimestre de référence du signal des équipes : celui du jour s'il est dans l'exercice, sinon le premier de l'exercice. */
export const trimestreDeReference = (aujourdhui: string, annee: number): string => {
  const [a, m] = aujourdhui.split('-').map(Number)
  return a === annee && m !== undefined ? `${String(annee)}-T${String(Math.floor((m - 1) / 3) + 1)}` : `${String(annee)}-T1`
}

/** Capacité fixée par l'exercice comparée au coût annuel des équipes du portefeuille (`lireEcartEquipes`, mêmes droits). Refusée : nulle. */
const signalEquipes = async (deps: DepsPortefeuilles, initiative: Initiative, exercice: Exercice): Promise<SignalEquipesPorteB | null> => {
  if (initiative.portefeuille === null) return null
  const trimestre = trimestreDeReference(deps.horloge.aujourdhui(), exercice.annee)
  const lu = await lireEcartEquipes(deps)({ trimestre })
  if (!lu.ok) return null
  const l = lu.valeur.portefeuilles.find((x) => x.portefeuille === initiative.portefeuille)
  return l === undefined ? null : { trimestre, coutAnnuel: l.coutAnnuel, capaciteAnnuelle: l.capaciteAnnuelle, ecartAnnuel: l.ecartAnnuel, statut: l.statut }
}
