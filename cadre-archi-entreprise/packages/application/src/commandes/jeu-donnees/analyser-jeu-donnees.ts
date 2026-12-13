import { ok, type ApercuChargement, type Result } from '@cadre/domaine'
import { autoriser } from '../../securite/autoriser.ts'
import type { ErreurCommande } from '../commun.ts'
import { analyser } from './analyse.ts'
import { chargementEnCours } from './charger-jeu-donnees.ts'
import { EntreeAnalyserJeuDonnees, erreurEntree, maintenantMs, tracerRefus, type DepsJeuDonnees } from './commun.ts'

export type DepsAnalyserJeuDonnees = DepsJeuDonnees

/**
 * Aperçu d'un jeu de données (LLD chargement-jeu-donnees § 5) : **architecte seul**, aucune écriture (le dossier de préparation éventuel est abandonné
 * avant le retour). Un jeu avec rejets rend un aperçu `valide: false`, pas une erreur. Journal `analyse`, sans contenu.
 */
export const analyserJeuDonnees =
  (deps: DepsAnalyserJeuDonnees) =>
  async (entree: EntreeAnalyserJeuDonnees): Promise<Result<ApercuChargement, ErreurCommande>> => {
    const acces = autoriser(deps, 'analyserJeuDonnees')
    if (!acces.ok) return acces
    const lue = EntreeAnalyserJeuDonnees.safeParse(entree)
    if (!lue.success) return { ok: false, erreur: erreurEntree(lue.error) }
    const { nom, octets } = lue.data
    const ctx = { utilisateur: acces.valeur.id, octets: octets.length, debutMs: maintenantMs(deps.horloge), sauvegarde: false }
    const { lecteurArchive: lecteur, remplacementReferentiel: remplacement } = deps
    if (lecteur === undefined || remplacement === undefined) return tracerRefus(deps, ctx, { raison: 'indisponible', sha256: '' })
    if (chargementEnCours()) return tracerRefus(deps, ctx, { raison: 'en_cours', sha256: '' })

    const analyse = await analyser({ lecteur, remplacement }, octets, nom)
    if (!analyse.ok) return tracerRefus(deps, ctx, analyse.erreur)
    const a = analyse.valeur
    // Un aperçu n'a aucun effet : la préparation est abandonnée avant de rendre la main.
    await remplacement.abandonner(a.jeu)
    deps.journalChargement?.trace({
      etape: 'analyse',
      utilisateur: ctx.utilisateur,
      instant: deps.horloge.maintenant(),
      octets: ctx.octets,
      sha256: a.sha256,
      avant: a.avant,
      apres: a.apres,
      rejets: a.rejets,
      raison: null,
      sauvegarde: false,
      dureeMs: maintenantMs(deps.horloge) - ctx.debutMs,
    })
    return ok(a.apercu)
  }
