import { comparerIds, err, evaluerPaireInitiatives, IniId, ok, optionsArbitrage, type Initiative, type PieceJointe, type Result } from '@cadre/domaine'
import { joindrePiecesGenerees } from '../documents/pieces-generees.ts'
import type { DonneesNoteArbitrage } from '../ports/rendu-documents.ts'
import { chargerAdherences } from '../requetes/adherences.ts'
import { autoriser } from '../securite/autoriser.ts'
import { charger, validation, type ErreurCommande } from './commun.ts'
import type { DepsAdherences } from './qualifier-adherence.ts'
import type { DepsRendu } from './rendu.ts'

export const MAX_VERSIONS_NOTE_ARBITRAGE = 99

/** Nom d'une note d'arbitrage : `note-arbitrage-<A>-<B>-v<N>.pptx`, jamais remplacé. */
export const nomNoteArbitrage = (a: string, b: string, version: number): string => `note-arbitrage-${a}-${b}-v${String(version)}.pptx`

/** Prochain numéro de version d'une note, d'après les pièces déjà jointes (0 si aucune). */
export const versionSuivanteNoteArbitrage = (pieces: readonly { nom: string }[], a: string, b: string): number => {
  const motif = new RegExp(String.raw`^note-arbitrage-${a}-${b}-v(\d+)\.pptx$`)
  return pieces.reduce((max, p) => Math.max(max, Number(motif.exec(p.nom)?.[1] ?? 0)), 0) + 1
}

const ecartDe = (i: Initiative) => ({ id: i.id, titre: i.titre, statut: i.statut, portefeuille: i.portefeuille })

/** Valide les deux identifiants et les ordonne (la plus petite d'abord) : la note est la même quel que soit l'ordre demandé. */
const ordonnerPaire = (entreeA: string, entreeB: string): Result<readonly [IniId, IniId], ErreurCommande> => {
  const a = IniId.safeParse(entreeA)
  const b = IniId.safeParse(entreeB)
  if (!a.success) return err(validation('a', 'id_invalide'))
  if (!b.success) return err(validation('b', 'id_invalide'))
  if (a.data === b.data) return err(validation('b', 'initiatives_identiques'))
  return ok(comparerIds(a.data, b.data) <= 0 ? [a.data, b.data] : [b.data, a.data])
}

/** Décision liée à la paire par le lien d'adhérence de la plus petite initiative vers la plus grande (`null` si aucune). */
const decisionDeLaPaire = async (deps: DepsAdherences, liens: Initiative['liens'], idGrande: IniId) => {
  const lien = liens.find((l) => l.type === 'adherence' && l.cible === idGrande)
  const decisionId = lien?.type === 'adherence' ? lien.decision : null
  return decisionId === null ? null : await deps.index.lire(decisionId)
}

/**
 * « Note d'arbitrage » d'une adhérence (L4-E03-F03) : pptx pour la revue, **faits calculés par le code** (score, signaux, qualification,
 * dépendances entre les deux initiatives, décision d'arbitrage ouverte, options calculées), sans aucune rédaction par l'IA. Photographie
 * datée et versionnée, jointe à l'initiative de plus petit ID (comme le lien d'adhérence), jamais remplacée. Rien n'est bloqué : une
 * paire sans signal ni qualification peut être présentée.
 */
export const genererNoteArbitrage =
  (deps: DepsRendu & DepsAdherences) =>
  async (entree: { a: string; b: string }): Promise<Result<{ version: number; piece: PieceJointe }, ErreurCommande>> => {
    const acces = autoriser(deps, 'genererNoteArbitrage', entree.a)
    if (!acces.ok) return acces
    const paire = ordonnerPaire(entree.a, entree.b)
    if (!paire.ok) return paire
    const [idPetite, idGrande] = paire.valeur
    const petite = await charger(deps.depot, idPetite, 'initiative')
    if (!petite.ok) return petite
    const grande = await charger(deps.depot, idGrande, 'initiative')
    if (!grande.ok) return grande
    const version = versionSuivanteNoteArbitrage(petite.valeur.piecesJointes, idPetite, idGrande)
    if (version > MAX_VERSIONS_NOTE_ARBITRAGE) return err(validation('version', 'trop_de_versions'))

    const donnees = await chargerAdherences(deps, { parmi: idPetite })
    if (!donnees.ok) return donnees
    const { initiatives, adherences, contexte, parametrage, dependances } = donnees.valeur
    const adherence = adherences.find((r) => r.a === idPetite && r.b === idGrande)
    const evaluation = adherence === undefined ? evaluerPaireInitiatives(initiatives, idPetite, idGrande, contexte) : null
    const decision = await decisionDeLaPaire(deps, petite.valeur.liens, idGrande)
    const entre = dependances.resultat.dependances.filter((d) => (d.sourceInitiative === idPetite && d.cibleInitiative === idGrande) || (d.sourceInitiative === idGrande && d.cibleInitiative === idPetite))
    const options = optionsArbitrage(
      'adherence_conflit',
      [
        { id: petite.valeur.id, statut: petite.valeur.statut, nombreLots: petite.valeur.lots.length },
        { id: grande.valeur.id, statut: grande.valeur.statut, nombreLots: grande.valeur.lots.length },
      ],
      null,
    )

    const faits: DonneesNoteArbitrage = {
      a: ecartDe(petite.valeur), b: ecartDe(grande.valeur), photographie: { date: deps.horloge.aujourdhui(), version },
      score: adherence?.score ?? evaluation?.score ?? 0, seuil: parametrage.seuil, etat: adherence?.etat ?? null,
      qualification: adherence?.qualification ?? null,
      signaux: (adherence?.signaux ?? evaluation?.signaux ?? []).map((s) => ({ code: s.code, poids: s.poids, elements: s.elements })),
      dependances: entre.map((d) => ({ source: d.source, cible: d.cible, nature: d.nature, criticite: d.criticite, etat: d.etat })),
      decision: decision?.type === 'decision' ? { id: decision.id, statut: decision.statut } : null,
      options: options.map((o) => ({ code: o.code, initiative: o.initiative })),
    }
    const rendu = await deps.rendu.noteArbitrage(faits)
    if (!rendu.ok) return rendu
    const nom = nomNoteArbitrage(idPetite, idGrande, version)
    const jointes = await joindrePiecesGenerees(
      deps, idPetite, 'initiative', [{ nom, extension: '.pptx', contenu: rendu.valeur }], acces.valeur.id,
      // Deux notes simultanées ne partagent jamais un numéro de version.
      (objet) => (objet.piecesJointes.some((p) => p.nom === nom) ? err({ code: 'conflit_modification', id: objet.id }) : ok(null)),
    )
    if (!jointes.ok) return jointes
    const piece = jointes.valeur[0]
    return piece === undefined ? err(validation('piece', 'piece_absente')) : ok({ version, piece })
  }
