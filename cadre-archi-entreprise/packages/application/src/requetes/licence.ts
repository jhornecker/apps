import { auteurEligible, composerVueLicence, ok, ecritureQualifiante, horizonLecture, objetVisible, PALIERS_LICENCE_PAR_DEFAUT, TYPES_OBJET, DateIso, type EcritureContribution, type Objet, type Result, type VueLicence } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { extensionsActives } from '../extensions.ts'
import type { DepotObjets } from '../ports/depot-objets.ts'
import { autoriser } from '../securite/autoriser.ts'
import type { DepsRequete } from './commun.ts'

export type DepsLicence = DepsRequete & { paliersLicence?: readonly number[] | undefined }

const jourDe = (instant: string): string | undefined => {
  const jour = instant.slice(0, 10)
  return DateIso.safeParse(jour).success ? jour : undefined
}

/**
 * Écritures qualifiantes d'un objet depuis `horizon` (RG-LIC-01) : sa création (créateur, jour de création), puis chaque version
 * historisée. Une entrée d'historique porte l'**état d'avant** et l'auteur de l'écriture qui l'a remplacé : on la compare à l'état
 * suivant (l'entrée suivante, ou l'objet courant) pour écarter les écritures qui n'ont touché que les commentaires.
 * Ne rend que des couples (auteur, jour) : ils servent au comptage et ne sortent jamais du use case.
 */
const ecrituresDeLObjet = async (depot: DepotObjets, objet: Objet, horizon: string): Promise<{ ecritures: EcritureContribution[]; lisible: boolean }> => {
  const ecritures: EcritureContribution[] = []
  let lisible = true
  if (auteurEligible(objet.creePar) && objet.creeLe >= horizon) ecritures.push({ auteur: objet.creePar.trim(), jour: objet.creeLe })
  const versions = [...(await depot.versions(objet.id))].sort((a, b) => a.date.localeCompare(b.date) || a.ref.localeCompare(b.ref))
  for (const [i, v] of versions.entries()) {
    const jour = jourDe(v.date)
    if (jour === undefined || jour < horizon || !auteurEligible(v.auteur, v.horsApplication)) continue
    const avant = await depot.lireVersion(objet.id, v.ref)
    const suivante = versions[i + 1]
    const apres = suivante === undefined ? { ok: true as const, valeur: objet } : await depot.lireVersion(objet.id, suivante.ref)
    let qualifiante = true
    if (avant.ok && apres.ok) qualifiante = ecritureQualifiante(avant.valeur, apres.valeur)
    else lisible = false
    if (qualifiante) ecritures.push({ auteur: v.auteur.trim(), jour })
  }
  return { ecritures, lisible }
}

/**
 * Comptage des contributeurs actifs pour la licence (L6-E01-F01, RG-TRV-01) : lecture seule, réservée à l'administrateur (l'architecte).
 * Un contributeur actif a créé ou modifié au moins un objet sur 90 jours glissants ; commentaires et lecture ne comptent pas. Le
 * nombre, le palier et l'historique mensuel sont calculés par le domaine ; la vue ne porte aucun identifiant de personne (RG-LIC-08).
 * Les objets d'une extension inactive ne sont pas examinés : aucune trace (RG-LIC-09). Rien ne bloque : un écart lève une alerte.
 */
export const lireLicence =
  (deps: DepsLicence) =>
  async (): Promise<Result<VueLicence, ErreurCommande>> => {
    const acces = autoriser(deps, 'lireLicence')
    if (!acces.ok) return acces
    const jour = deps.horloge.aujourdhui()
    const horizon = horizonLecture(jour)
    const extensions = extensionsActives(deps)
    const ecritures: EcritureContribution[] = []
    let examines = 0
    let illisibles = 0
    // UX-E17 (Q5) : une idée ne compte pas (l'idéation est ouverte à tous, un dépôt ne ferait pas d'un métier un contributeur payant).
    for (const type of TYPES_OBJET.filter((t) => t !== 'idee')) {
      for (const objet of await deps.depot.lister(type)) {
        if (!objetVisible(objet as { type: string; typeDecision?: string; typeInstance?: string }, extensions)) continue
        examines += 1
        try {
          const lu = await ecrituresDeLObjet(deps.depot, objet, horizon)
          ecritures.push(...lu.ecritures)
          if (!lu.lisible) illisibles += 1
        } catch {
          illisibles += 1
        }
      }
    }
    return ok(composerVueLicence({ ecritures, jour, paliers: deps.paliersLicence ?? PALIERS_LICENCE_PAR_DEFAUT, objetsExamines: examines, objetsIllisibles: illisibles }))
  }
