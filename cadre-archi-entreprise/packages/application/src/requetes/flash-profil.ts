import {
  composerFlashProfil, derniereVisite, err, nombreCriteresSaisis, ok, perimetreDeclareDe, profilDe, sponsorDansDirections, PARAMETRAGE_PERIMETRES_PAR_DEFAUT,
  type FlashProfil, type LecturesFlashProfil, type PerimetreFlash, type Result,
} from '@cadre/domaine'
import type { LecteurParametrageEnjeux } from '../ports/parametrage-enjeux.ts'
import type { JournalVisites } from '../ports/journal-visites.ts'
import type { ParametragePerimetres } from '../ports/parametrage-perimetres.ts'
import type { ErreurCommande } from '../commandes/commun.ts'
import { autoriser } from '../securite/autoriser.ts'
import { lireArbreEnjeux } from './arbre-enjeux.ts'
import { listerMontantsExercice } from './budget-initiative.ts'
import { tousVisibles } from './commun.ts'
import { lireEcartEquipes } from './ecart-equipes.ts'
import { enjeuxServisPar } from './enjeux-servis.ts'
import { listerExercices } from './exercice.ts'
import { flash } from './flash.ts'
import { lirePortefeuilles, type DepsPortefeuilles } from './portefeuilles.ts'
import { lireEcheancesInstances } from './registre-decisions.ts'
import { listerSynthesesCampagnes } from './synthese-campagnes.ts'

// Flash par profil (LLD docs/lld/flash-profil.md, lots F1 à F3) : le serveur choisit le profil, lit chaque type d'objet une fois dans l'index, appelle les requêtes
// existantes avec le même utilisateur (chacune garde ses droits) et compose la réponse par une fonction pure du domaine.

export type DepsFlashProfil = DepsPortefeuilles & { parametrageEnjeux?: LecteurParametrageEnjeux | undefined; perimetres?: ParametragePerimetres | undefined; visites?: JournalVisites | undefined }

/** Périmètre de l'architecte, de la gouvernance et du lecteur transverse : tout le SI. */
const PERIMETRE_SI: PerimetreFlash = { type: 'si', libelle: '' }

const valeurDe = <T>(r: Result<T, ErreurCommande>): T | undefined => (r.ok ? r.valeur : undefined)

export const lireFlashProfil =
  (deps: DepsFlashProfil) =>
  async (): Promise<Result<FlashProfil, ErreurCommande>> => {
    const acces = autoriser(deps, 'flashProfil')
    if (!acces.ok) return acces
    const utilisateur = acces.valeur
    const declare = perimetreDeclareDe((await deps.perimetres?.lire())?.parametrage ?? PARAMETRAGE_PERIMETRES_PAR_DEFAUT, utilisateur.id)
    const profil = profilDe(utilisateur.roles, declare)
    if (profil === null) return err({ code: 'non_autorise', usecase: 'flashProfil' })
    const aujourdhui = deps.horloge.aujourdhui()
    // RG-FLP-06 : la dernière visite est lue, jamais écrite ici (c'est `noterVisite`). Journal absent ou illisible : aujourd'hui moins 7 jours.
    const visites = deps.visites === undefined ? undefined : await deps.visites.lire(utilisateur.id)

    // Un seul passage dans l'index par type, puis les requêtes existantes (même identité : mêmes droits). Une lecture refusée ou inactive laisse son bloc vide.
    const [initiatives, applications, decisions, ncs, gaps, enjeux] = await Promise.all([
      tousVisibles(deps, 'initiative'), tousVisibles(deps, 'application'), tousVisibles(deps, 'decision'), tousVisibles(deps, 'nc'), tousVisibles(deps, 'gap'), tousVisibles(deps, 'enjeu'),
    ])
    const [vueFlash, agenda, arbre, portefeuilles, exercices] = await Promise.all([
      flash(deps)(), lireEcheancesInstances(deps)(), lireArbreEnjeux(deps)(), lirePortefeuilles(deps)(), listerExercices(deps)(),
    ])
    const exercice = valeurDe(exercices)?.campagneParDefaut ?? valeurDe(exercices)?.exercices[0]?.id
    const syntheses = exercice === undefined ? undefined : valeurDe(await listerSynthesesCampagnes(deps)({ exercice }))
    const campagne = syntheses?.campagnes.find((c) => c.nature === 'annuelle' && c.etat === 'en_cours') ?? syntheses?.campagnes[0]
    const trimestre = campagne?.trimestres[0]
    const ecarts = trimestre === undefined ? undefined : valeurDe(await lireEcartEquipes(deps)({ trimestre }))
    const montants = exercice === undefined ? undefined : valeurDe(await listerMontantsExercice(deps)({ exercice }))

    const libelle = (code: string): string => valeurDe(portefeuilles)?.portefeuilles.find((p) => p.code === code)?.libelle ?? code
    const creeLe = new Map(enjeux.map((e) => [e.id as string, e.creeLe]))
    const operationnels = (valeurDe(arbre)?.strategiques ?? []).flatMap((s) => s.operationnels)
    const parGap = new Map(gaps.map((g) => [g.id as string, g]))
    const vue = valeurDe(vueFlash)

    // RG-FLP-02 : le périmètre filtre le Flash (jamais les droits de lecture). Manager : initiatives de ses portefeuilles, à défaut celles dont il est porteur ou
    // créateur ; directeur : initiatives dont le sponsor est une de ses directions. Les applications du périmètre sont les cibles des liens `touche`, lues dans l'index.
    const manager = profil === 'manager_portfolio'
    const directeur = profil === 'directeur_hors_dsi'
    const parPortefeuille = manager && declare.portefeuilles.length > 0
    const duPerimetre = manager
      ? initiatives.filter((i) => (parPortefeuille ? i.portefeuille !== null && declare.portefeuilles.includes(i.portefeuille) : i.porteur === utilisateur.id || i.creePar === utilisateur.id))
      : directeur ? initiatives.filter((i) => sponsorDansDirections(i.sponsor, declare.directions)) : initiatives
    const idsPerimetre = new Set(duPerimetre.map((i) => i.id as string))
    // Portefeuilles qui bornent échéances, budget et signal des équipes du manager : ceux qu'il déclare, à défaut ceux de ses initiatives.
    const portefeuillesManager = new Set<string>(parPortefeuille ? declare.portefeuilles : duPerimetre.flatMap((i) => (i.portefeuille === null ? [] : [i.portefeuille])))
    const touchees = new Set(duPerimetre.flatMap((i) => i.liens.filter((l) => l.type === 'touche').map((l) => l.cible as string)))
    const perimetre: PerimetreFlash = parPortefeuille
      ? { type: 'portefeuille', libelle: declare.portefeuilles.map(libelle).join(', ') }
      : manager ? { type: 'portefeuille', libelle: '' } : directeur ? { type: 'direction', libelle: declare.directions.join(', ') } : PERIMETRE_SI
    const dansPortefeuille = (code: string | null): boolean => !manager || code === null || portefeuillesManager.has(code)
    const servis = new Set(duPerimetre.filter((i) => i.statut !== 'cloturee' && i.statut !== 'abandonnee').flatMap((i) => [...enjeuxServisPar(i, parGap).keys()]))

    const lectures: LecturesFlashProfil = {
      aujourdhui,
      derniereVisite: derniereVisite(visites?.ok === true ? visites.valeur : null, aujourdhui),
      simule: [],
      seances: (valeurDe(agenda)?.seances ?? []).filter((x) => dansPortefeuille(x.portefeuille)).map((s) => ({ date: s.date, titre: s.titre, typeInstance: s.typeInstance, statut: s.statut, decisions: s.decisions.map((d) => ({ statut: d.statut })) })),
      initiatives: duPerimetre.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, completude: i.completude, echeance: i.echeance })),
      applications: (manager || directeur ? applications.filter((a) => touchees.has(a.id)) : applications).map((a) => ({ id: a.id, titre: a.titre, criteresSaisis: nombreCriteresSaisis(a.criteres) })),
      aArbitrer: (vue?.aArbitrer ?? []).filter((a) => !(manager || directeur) || (a.initiative !== null && idsPerimetre.has(a.initiative))).map((a) => ({ adr: a.adr, titre: a.titre, attenteJours: a.attenteJours, initiative: a.initiative })),
      decisionsAArbitrer: vue?.indicateurs.decisionsAArbitrer ?? { total: 0, plusDe30Jours: 0 },
      couvertureGaps: vue?.indicateurs.couvertureGaps ?? { couverts: 0, total: 0 },
      dette: vue?.dette ?? { assumee: 0, subie: 0, enResorption: 0 },
      ncOuvertes: ncs.filter((n) => n.statut === 'ouverte').map((n) => ({ id: n.id, titre: n.titre, gravite: n.gravite })),
      resultatsCles: operationnels.flatMap((o) =>
        o.resultatsCles.map((k) => ({ enjeu: o.id, code: o.code, libelle: k.libelle, progression: k.progression, echeance: k.echeance, horizon: o.horizon, creeLe: creeLe.get(o.id) ?? aujourdhui })),
      ),
      budget: (campagne?.portefeuilles ?? []).filter((p) => !manager || portefeuillesManager.has(p.portefeuille)).flatMap((p) => (p.enveloppe === null ? [] : [{ libelle: libelle(p.portefeuille), enveloppe: p.enveloppe, retenu: p.retenu }])),
      ecarts: (ecarts?.portefeuilles ?? []).filter((p) => !manager || portefeuillesManager.has(p.portefeuille)).map((p) => ({ libelle: p.libelle, ecart: p.ecart })),
      decisionsRecentes: decisions.map((d) => ({ id: d.id, titre: d.titre, statut: d.statut, dateDecision: d.dateDecision })),
      enjeuxServis: operationnels.filter((o) => servis.has(o.id)).map((o) => {
        const progressions = o.resultatsCles.map((k) => k.progression).filter((p): p is number => p !== null)
        return { id: o.id, code: o.code, titre: o.titre, progression: progressions.length === 0 ? null : Math.min(...progressions) }
      }),
      nombreEnjeuxOperationnels: operationnels.length,
      montantsInitiatives: (montants?.lignes ?? []).map((m) => ({ initiative: m.id, totalExercice: m.totalExercice })),
    }
    return ok(composerFlashProfil(lectures, profil, perimetre))
  }
