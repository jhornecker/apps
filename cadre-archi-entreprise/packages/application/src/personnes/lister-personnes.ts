import type { Result } from '@cadre/domaine'
import { err, ok } from '@cadre/domaine'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { composerLecture, idAnnuaireDe, type AccesPersonnes, type DepsPersonnes, type LecturePersonnes } from './commun.ts'

/** Personnes du client (UX-E15-F07, RG-USR-01 à 03) : rôle architecte exigé, contrôlé ici. Lecture seule des domaines. */
export const listerPersonnes =
  (deps: DepsPersonnes) =>
  async (): Promise<Result<LecturePersonnes, ErreurCommande>> => {
    const acces = autoriser(deps, 'listerPersonnes')
    if (!acces.ok) return acces
    if (!deps.annuaire.actif) return err({ code: 'annuaire_indisponible' })
    const lues = await deps.annuaire.lister()
    if (!lues.ok) return lues
    return ok(composerLecture(lues.valeur, idAnnuaireDe(acces.valeur), deps))
  }

/** Annonce de l'onglet « Utilisateurs » : le serveur dit s'il existe pour l'appelant ; ni refus ni journal (c'est une question, pas un accès). */
export const accesPersonnes =
  (deps: Pick<DepsPersonnes, 'identite' | 'annuaire'>) =>
  async (): Promise<Result<AccesPersonnes, ErreurCommande>> =>
    ok({ ouvert: deps.annuaire.actif && (deps.identite.utilisateur()?.roles.includes('architecte') ?? false) })
