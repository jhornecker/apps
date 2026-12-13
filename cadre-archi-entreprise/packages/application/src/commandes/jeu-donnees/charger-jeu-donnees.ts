import { LIMITES_CHARGEMENT, nomSauvegardeAvantChargement, ok, TYPES_OBJET, type Objet, type Result } from '@cadre/domaine'
import type { CacheReferentiel } from '../../ports/cache-referentiel.ts'
import type { ExportReferentiel } from '../../ports/export-referentiel.ts'
import type { JournalExport } from '../../ports/journal-export.ts'
import { autoriser } from '../../securite/autoriser.ts'
import type { DepsEcriture, ErreurCommande } from '../commun.ts'
import type { ResultatExportReferentiel } from '../exporter-referentiel.ts'
import { enEcriture } from '../verrou.ts'
import { analyser } from './analyse.ts'
import { EntreeChargerJeuDonnees, erreurEntree, maintenantMs, tracerRefus, type DepsJeuDonnees } from './commun.ts'

export type DepsChargerJeuDonnees = DepsJeuDonnees & Pick<DepsEcriture, 'depot' | 'index'> & {
  exportReferentiel?: ExportReferentiel | undefined
  journalExport?: JournalExport | undefined
  /** Caches dérivés du référentiel, vidés après un chargement réussi. */
  cachesReferentiel?: readonly CacheReferentiel[] | undefined
}

export type ResultatChargementJeu = { charges: number; supprimes: number; sauvegarde: ResultatExportReferentiel | null }

/** Un seul chargement à la fois : l'échange remplace tout le référentiel. Portée : un processus (l'API en est un seul), comme l'export. */
let enCours = false

/** Vrai pendant un chargement : l'API refuse alors toute autre route (`referentiel_en_chargement`). */
export const chargementEnCours = (): boolean => enCours

const reconstruireIndex = async (deps: Pick<DepsChargerJeuDonnees, 'depot' | 'index'>): Promise<void> => {
  const objets: Objet[] = []
  for (const type of TYPES_OBJET) objets.push(...(await deps.depot.lister(type)))
  await deps.index.reconstruire(objets)
}

/**
 * Charge un jeu de données : remplace **tout** le référentiel par le contenu d'un zip (LLD chargement-jeu-donnees § 5). **Architecte seul.**
 * L'analyse est refaite en entier (rien n'est repris de l'aperçu) ; sous le verrou d'écriture, la sauvegarde demandée est montée **avant toute écriture**
 * et rendue, puis les dossiers sont échangés et l'index reconstruit ; en cas d'échec le référentiel d'avant est rétabli. Journal sans contenu.
 */
export const chargerJeuDonnees =
  (deps: DepsChargerJeuDonnees) =>
  async (entree: EntreeChargerJeuDonnees): Promise<Result<ResultatChargementJeu, ErreurCommande>> => {
    const acces = autoriser(deps, 'chargerJeuDonnees')
    if (!acces.ok) return acces
    const lue = EntreeChargerJeuDonnees.safeParse(entree)
    if (!lue.success) return { ok: false, erreur: erreurEntree(lue.error) }
    const { nom, octets, sauvegarde } = lue.data
    const debutMs = maintenantMs(deps.horloge)
    const ctx = { utilisateur: acces.valeur.id, octets: octets.length, debutMs, sauvegarde }
    const { lecteurArchive: lecteur, remplacementReferentiel: remplacement } = deps
    if (lecteur === undefined || remplacement === undefined) return tracerRefus(deps, ctx, { raison: 'indisponible', sha256: '' })
    if (enCours) return tracerRefus(deps, ctx, { raison: 'en_cours', sha256: '' })

    const analyse = await analyser({ lecteur, remplacement }, octets, nom)
    if (!analyse.ok) return tracerRefus(deps, ctx, analyse.erreur)
    const a = analyse.valeur
    const refuser = async (raison: 'jeu_invalide' | 'sauvegarde_impossible' | 'delai' | 'echec_remplacement' | 'en_cours', abandonner: boolean) => {
      if (abandonner) await remplacement.abandonner(a.jeu)
      return tracerRefus(deps, ctx, { raison, sha256: a.sha256, ...(raison === 'jeu_invalide' ? { rejetes: a.apercu.rejetes } : {}) }, a.rejets, a.avant, a.apres)
    }

    if (!a.apercu.valide) return refuser('jeu_invalide', true)
    // On ne détruit jamais sans la sauvegarde demandée.
    const exportation = deps.exportReferentiel
    if (sauvegarde && exportation === undefined) return refuser('sauvegarde_impossible', true)
    // Une analyse est asynchrone : un autre chargement a pu démarrer entre-temps. Vérification et prise du drapeau sont atomiques.
    if (enCours) return refuser('en_cours', true)
    enCours = true
    const etat: { rendue: ResultatExportReferentiel | null; echec: 'sauvegarde_impossible' | 'delai' | 'echec_remplacement' | null } = { rendue: null, echec: null }
    try {
      await enEcriture(async () => {
        // a. Sauvegarde montée sous le verrou et avant toute écriture.
        if (sauvegarde && exportation !== undefined) {
          const instantane = await exportation.instantane()
          if (!instantane.ok) {
            etat.echec = 'sauvegarde_impossible'
            return
          }
          const instant = deps.horloge.maintenant()
          const archive = await exportation.archiver(instantane.valeur, { genereLe: instant, generePar: acces.valeur.id })
          deps.journalExport?.exporte({
            nature: 'avant_chargement',
            utilisateur: acces.valeur.id,
            instant,
            octets: archive.contenu.length,
            fichiers: archive.manifeste.fichiers.length,
            objets: archive.manifeste.totalObjets,
          })
          etat.rendue = { nom: nomSauvegardeAvantChargement(instant.slice(0, 10)), contenu: archive.contenu, manifeste: archive.manifeste }
        }
        // b. Délai : rien n'est écrit au-delà.
        if (maintenantMs(deps.horloge) - debutMs > LIMITES_CHARGEMENT.dureeAvantEchangeMs) {
          etat.echec = 'delai'
          return
        }
        // c. Échange des dossiers ; en cas d'échec l'adaptateur a déjà rétabli l'ancien.
        const echange = await remplacement.echanger(a.jeu, { instant: deps.horloge.maintenant(), utilisateur: acces.valeur.id })
        if (!echange.ok) {
          etat.echec = 'echec_remplacement'
          return
        }
        // d. Index reconstruit sur le nouveau référentiel ; en cas d'échec, retour à l'ancien et index reconstruit sur l'ancien.
        try {
          await reconstruireIndex(deps)
        } catch {
          await echange.valeur.annuler()
          await reconstruireIndex(deps)
          etat.echec = 'echec_remplacement'
          return
        }
        // e. Le référentiel remplacé est gardé par l'adaptateur ; les caches dérivés sont vidés.
        await echange.valeur.confirmer()
        for (const cache of deps.cachesReferentiel ?? []) cache.vider()
      })
    } finally {
      enCours = false
    }
    if (etat.echec !== null) return refuser(etat.echec, etat.echec !== 'echec_remplacement')
    // Hors verrou : le journal du chargement (effectifs, empreinte, rejets ; jamais de nom ni de contenu).
    deps.journalChargement?.trace({
      etape: 'charge',
      utilisateur: ctx.utilisateur,
      instant: deps.horloge.maintenant(),
      octets: ctx.octets,
      sha256: a.sha256,
      avant: a.avant,
      apres: a.apres,
      rejets: a.rejets,
      raison: null,
      sauvegarde,
      dureeMs: maintenantMs(deps.horloge) - debutMs,
    })
    return ok({ charges: a.apercu.totalApres, supprimes: a.apercu.totalAvant, sauvegarde: etat.rendue })
  }
