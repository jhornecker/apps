import { ok, nomPersonneDesignee, type Decision, type DecisionId, type Objet, type PieceJointe, type Result, type Instance, type InstanceId } from '@cadre/domaine'
import { charger, enEcriture, enregistrer, type DepsEcriture, type ErreurCommande } from './commun.ts'
import { TYPES_AUTORISES } from '../documents/pieces-jointes.ts'
import type { DonneesAdr, DonneesPackRevue, RenduDocuments } from '../ports/rendu-documents.ts'
import type { StockageDocuments } from '../ports/stockage-documents.ts'
import { autoriser } from '../securite/autoriser.ts'
import { nomsDesDesignees, type DepsNoms } from '../requetes/noms.ts'

export type DepsRendu = DepsEcriture & DepsNoms & { rendu: RenduDocuments; documents: StockageDocuments }

const EXTENSION = '.pptx'

/** Sections `## Titre` du corps d'un ADR, par titre normalisé (sans accent ni casse). */
const sections = (corps: string): Map<string, string> => {
  const resultat = new Map<string, string>()
  let courante: string | undefined
  let lignes: string[] = []
  const clore = (): void => {
    if (courante !== undefined) resultat.set(courante, lignes.join('\n').trim())
  }
  for (const ligne of corps.split('\n')) {
    const titre = /^##\s/.test(ligne) ? ligne.slice(2).trim() : ''
    if (titre === '') lignes.push(ligne)
    else {
      clore()
      courante = titre.normalize('NFD').replaceAll(/\p{M}/gu, '').toLowerCase()
      lignes = []
    }
  }
  clore()
  return resultat
}

/** Faits d'un ADR : sections du corps, initiative décidée, règles évaluées en écart sur cette initiative. */
const donneesAdr = async (deps: DepsEcriture & DepsNoms, adr: Decision): Promise<DonneesAdr> => {
  const lien = adr.liens.find((l) => l.type === 'decide_pour')
  let initiative: string | undefined
  let regles: { id: string; titre: string }[] = []
  if (lien !== undefined) {
    const ini = await deps.depot.lire(lien.cible)
    if (ini.ok && ini.valeur.type === 'initiative') {
      initiative = `${ini.valeur.id} · ${ini.valeur.titre}`
      for (const l of ini.valeur.liens) {
        if (l.type !== 'evaluee_sur' || l.evaluation !== 'ecart') continue
        const regle = await deps.depot.lire(l.cible)
        if (regle.ok) regles = [...regles, { id: regle.valeur.id, titre: regle.valeur.titre }]
      }
    }
  }
  const s = sections(adr.corps)
  return {
    id: adr.id, titre: adr.titre, statut: adr.statut, decideur: nomPersonneDesignee(adr.decideur, await nomsDesDesignees(deps, [adr.decideur])) ?? '', initiative,
    contexte: s.get('contexte') ?? '', options: s.get('options') ?? '', decision: s.get('decision') ?? '', consequences: s.get('consequences') ?? '',
    reglesEnEcart: regles,
  }
}

/**
 * Joint le fichier rendu à l'objet. Une pièce de même nom est remplacée (l'ancien fichier part une fois l'écriture réussie).
 * L'objet est relu sous verrou : le rendu, lent, se fait avant.
 */
const joindre = async (deps: DepsRendu, id: DecisionId | InstanceId, type: 'decision' | 'instance', nom: string, contenu: Uint8Array, auteur: string): Promise<Result<PieceJointe, ErreurCommande>> =>
  enEcriture(async () => {
    const objet = await charger(deps.depot, id, type)
    if (!objet.ok) return objet
    const ancienne = objet.valeur.piecesJointes.find((p) => p.nom === nom)
    const chemin = await deps.documents.deposer(id, EXTENSION, contenu)
    const piece: PieceJointe = { nom, chemin, type: TYPES_AUTORISES[EXTENSION] ?? 'application/octet-stream', ajoutePar: auteur, date: deps.horloge.aujourdhui() }
    const autres = objet.valeur.piecesJointes.filter((p) => p !== ancienne)
    const ecrit = await enregistrer(deps, { ...objet.valeur, piecesJointes: [...autres, piece] } satisfies Objet, auteur)
    if (!ecrit.ok) {
      await deps.documents.supprimer(chemin)
      return ecrit
    }
    if (ancienne !== undefined) await deps.documents.supprimer(ancienne.chemin)
    return ok(piece)
  })

/** Slide de décision d'un ADR (contexte, options, décision proposée, conséquences, règles en écart), jointe à l'ADR. */
export const genererSlideDecision =
  (deps: DepsRendu) =>
  async (entree: { adr: DecisionId }): Promise<Result<PieceJointe, ErreurCommande>> => {
    const acces = autoriser(deps, 'genererSlideDecision', entree.adr)
    if (!acces.ok) return acces
    const adr = await charger(deps.depot, entree.adr, 'decision')
    if (!adr.ok) return adr
    const rendu = await deps.rendu.slideDecision({ adr: await donneesAdr(deps, adr.valeur) })
    if (!rendu.ok) return rendu
    return joindre(deps, adr.valeur.id, 'decision', `decision-${adr.valeur.id}.pptx`, rendu.valeur, acces.valeur.id)
  }

/**
 * « Télécharger seulement » (rejeu 19/12, E5/H6) : la même slide de décision, rendue et renvoyée dans la réponse, **sans rien écrire** (aucune pièce jointe).
 * Lecture : tout rôle qui voit l'ADR, un lecteur compris.
 */
export const exporterSlideDecision =
  (deps: DepsRendu) =>
  async (entree: { adr: DecisionId }): Promise<Result<{ nom: string; contenu: Uint8Array }, ErreurCommande>> => {
    const acces = autoriser(deps, 'exporterSlideDecision', entree.adr)
    if (!acces.ok) return acces
    const adr = await charger(deps.depot, entree.adr, 'decision')
    if (!adr.ok) return adr
    const rendu = await deps.rendu.slideDecision({ adr: await donneesAdr(deps, adr.valeur) })
    if (!rendu.ok) return rendu
    return ok({ nom: `decision-${adr.valeur.id}.pptx`, contenu: rendu.valeur })
  }

/**
 * Pack d'une revue : ordre du jour (ADR inscrits à la séance et initiatives traitées, dans l'ordre) et une slide par ADR
 * inscrit. Joint à la revue. Les ADR sortis de l'ordre du jour (refusés, remplacés…) restent listés avec leur statut.
 */
export const genererPackRevue =
  (deps: DepsRendu) =>
  async (entree: { revue: InstanceId }): Promise<Result<PieceJointe, ErreurCommande>> => {
    const acces = autoriser(deps, 'genererPackRevue', entree.revue)
    if (!acces.ok) return acces
    const revue = await charger(deps.depot, entree.revue, 'instance')
    if (!revue.ok) return revue
    const r: Instance = revue.valeur

    const inscrits: { adr: Decision; ordre: number; dureeMin: number | null }[] = []
    for (const o of await deps.depot.lister('decision')) {
      if (o.type !== 'decision') continue
      const lien = o.liens.find((l) => l.type === 'inscrit_a' && l.cible === r.id)
      if (lien?.type === 'inscrit_a') inscrits.push({ adr: o, ordre: lien.ordre ?? 0, dureeMin: lien.dureeMin })
    }
    inscrits.sort((a, b) => a.ordre - b.ordre || a.adr.id.localeCompare(b.adr.id))
    const adrs = await Promise.all(inscrits.map((i) => donneesAdr(deps, i.adr)))

    // Rang continu : les ADR dans leur ordre inscrit, puis les initiatives traitées.
    const noms = await nomsDesDesignees(deps, [...inscrits.map((i) => i.adr.decideur), ...r.membres])
    const sujets: DonneesPackRevue['sujets'][number][] = inscrits.map((i, n) => ({
      ordre: n + 1, id: i.adr.id, type: 'decision', titre: i.adr.titre, dureeMin: i.dureeMin ?? undefined, decideur: nomPersonneDesignee(i.adr.decideur, noms) ?? undefined, statut: i.adr.statut,
    }))
    for (const l of r.liens) {
      if (l.type !== 'traite') continue
      const ini = await deps.depot.lire(l.cible)
      if (ini.ok) sujets.push({ ordre: sujets.length + 1, id: ini.valeur.id, type: 'initiative', titre: ini.valeur.titre })
    }

    const rendu = await deps.rendu.packRevue({
      revue: { id: r.id, titre: r.titre, instance: r.organe ?? r.typeInstance, date: r.date, dureeMin: r.dureeMin, membres: r.membres.map((m) => nomPersonneDesignee(m, noms) ?? '') },
      sujets,
      adrs,
    })
    if (!rendu.ok) return rendu
    return joindre(deps, r.id, 'instance', `pack-${r.id}.pptx`, rendu.valeur, acces.valeur.id)
  }
