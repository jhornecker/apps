import {
  codesEnjeux, composerFlashProfil, derniereVisite, type Objet, err, finCalendrier, nombreCriteresSaisis, ok, perimetreDeclareDe, profilDe, sponsorDansDirections, PARAMETRAGE_PERIMETRES_PAR_DEFAUT,
  type DateIso, type FlashProfil, type LecturesFlashProfil, type PerimetreFlash, type ProfilFlash, type Result,
  estPersonneDesignee,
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
import { alertesLiensDeprecies } from './depreciation-enjeux.ts'

// Flash par profil (LLD docs/lld/flash-profil.md, lots F1 à F3) : le serveur choisit le profil, lit chaque type d'objet une fois dans l'index, appelle les requêtes
// existantes avec le même utilisateur (chacune garde ses droits) et compose la réponse par une fonction pure du domaine.

export type DepsFlashProfil = DepsPortefeuilles & { parametrageEnjeux?: LecteurParametrageEnjeux | undefined; perimetres?: ParametragePerimetres | undefined; visites?: JournalVisites | undefined }

/** Périmètre de l'architecte, de la gouvernance et du lecteur transverse : tout le SI. */
const PERIMETRE_SI: PerimetreFlash = { type: 'si', libelle: '' }

const valeurDe = <T>(r: Result<T, ErreurCommande>): T | undefined => (r.ok ? r.valeur : undefined)

type PerimetreDeclare = ReturnType<typeof perimetreDeclareDe>

/** Un seul passage dans l'index par type, puis les requêtes existantes (même identité : mêmes droits). Une lecture refusée ou inactive laisse son bloc vide. */
const lireSources = async (deps: DepsFlashProfil) => {
  const [initiatives, applications, decisions, ncs, gaps, enjeux] = await Promise.all([
    tousVisibles(deps, 'initiative'), tousVisibles(deps, 'application'), tousVisibles(deps, 'decision'), tousVisibles(deps, 'nc'), tousVisibles(deps, 'gap'), tousVisibles(deps, 'enjeu'),
  ])
  const instances = await tousVisibles(deps, 'instance')
  const [vueFlash, agenda, arbre, portefeuilles, exercices] = await Promise.all([
    flash(deps)(), lireEcheancesInstances(deps)(), lireArbreEnjeux(deps)(), lirePortefeuilles(deps)(), listerExercices(deps)(),
  ])
  const exercice = valeurDe(exercices)?.campagneParDefaut ?? valeurDe(exercices)?.exercices[0]?.id
  const syntheses = exercice === undefined ? undefined : valeurDe(await listerSynthesesCampagnes(deps)({ exercice }))
  const campagne = syntheses?.campagnes.find((c) => c.nature === 'annuelle' && c.etat === 'en_cours') ?? syntheses?.campagnes[0]
  const trimestre = campagne?.trimestres[0]
  const ecarts = trimestre === undefined ? undefined : valeurDe(await lireEcartEquipes(deps)({ trimestre }))
  const montants = exercice === undefined ? undefined : valeurDe(await listerMontantsExercice(deps)({ exercice }))
  return { initiatives, applications, decisions, ncs, gaps, enjeux, instances, vue: valeurDe(vueFlash), agenda: valeurDe(agenda), arbre: valeurDe(arbre), portefeuilles: valeurDe(portefeuilles), campagne, ecarts, montants, budget: syntheses?.budget }
}

type Sources = Awaited<ReturnType<typeof lireSources>>

/**
 * RG-FLP-02 : le périmètre filtre le Flash (jamais les droits de lecture). Manager : initiatives de ses portefeuilles, à défaut celles dont il est porteur ou
 * créateur ; directeur : initiatives dont le sponsor est une de ses directions.
 */
const initiativesDuPerimetre = (initiatives: Sources['initiatives'], profil: ProfilFlash, declare: PerimetreDeclare, utilisateur: string, idAnnuaire?: string): Sources['initiatives'] => {
  if (profil === 'manager_portfolio') {
    return declare.portefeuilles.length > 0
      ? initiatives.filter((i) => i.portefeuille !== null && declare.portefeuilles.includes(i.portefeuille))
      : initiatives.filter((i) => estPersonneDesignee(i.porteur, utilisateur, idAnnuaire) || i.creePar === utilisateur)
  }
  return profil === 'directeur_hors_dsi' ? initiatives.filter((i) => sponsorDansDirections(i.sponsor, declare.directions)) : initiatives
}

const perimetreAffiche = (profil: ProfilFlash, declare: PerimetreDeclare, libelle: (code: string) => string): PerimetreFlash => {
  if (profil === 'manager_portfolio') return { type: 'portefeuille', libelle: declare.portefeuilles.length > 0 ? declare.portefeuilles.map(libelle).join(', ') : '' }
  return profil === 'directeur_hors_dsi' ? { type: 'direction', libelle: declare.directions.join(', ') } : PERIMETRE_SI
}

/** Progression d'un enjeu : celle de son résultat clé le plus bas ; `null` sans résultat mesuré. */
const progressionMinimale = (resultatsCles: readonly { readonly progression: number | null }[]): number | null => {
  const progressions = resultatsCles.map((k) => k.progression).filter((p): p is number => p !== null)
  return progressions.length === 0 ? null : Math.min(...progressions)
}

/**
 * Revues d'engagement ouvertes (UX-E21) inscrites à chaque séance, sans décision soumise à l'ordre du jour : la séance a quelque chose à préparer même quand aucune décision
 * n'est encore prête (LLD § 2.9). Les revues sont celles des initiatives que la personne peut lire.
 */
const revuesSansDecisionSoumise = (initiatives: Sources['initiatives'], decisions: Sources['decisions']): ReadonlyMap<string, number> => {
  const soumises = new Set(decisions.filter((d) => d.statut === 'soumise').flatMap((d) => d.liens.flatMap((l) => (l.type === 'franchit' ? [l.revue as string] : []))))
  const parSeance = new Map<string, number>()
  for (const i of initiatives) {
    for (const r of i.revues) {
      if (r.issue !== null || r.seance === null || soumises.has(r.id)) continue
      parSeance.set(r.seance, (parSeance.get(r.seance) ?? 0) + 1)
    }
  }
  return parSeance
}

const seancesDuPerimetre = (agenda: Sources['agenda'], dansPortefeuille: (code: string | null) => boolean, revues: ReadonlyMap<string, number>): LecturesFlashProfil['seances'] =>
  (agenda?.seances ?? []).filter((x) => dansPortefeuille(x.portefeuille)).map((x) => ({
    date: x.date, titre: x.titre, typeInstance: x.typeInstance, statut: x.statut, decisions: x.decisions.map((d) => ({ statut: d.statut })), revuesSansDecision: revues.get(x.id) ?? 0,
  }))

const aArbitrerDuPerimetre = (vue: Sources['vue'], restreint: boolean, idsPerimetre: ReadonlySet<string>): LecturesFlashProfil['aArbitrer'] =>
  (vue?.aArbitrer ?? []).filter((a) => !restreint || (a.initiative !== null && idsPerimetre.has(a.initiative))).map((a) => ({ adr: a.adr, titre: a.titre, attenteJours: a.attenteJours, initiative: a.initiative }))

const indicateursDe = (vue: Sources['vue']): Pick<LecturesFlashProfil, 'decisionsAArbitrer' | 'couvertureGaps' | 'dette'> => ({
  decisionsAArbitrer: vue?.indicateurs.decisionsAArbitrer ?? { total: 0, plusDe30Jours: 0 },
  couvertureGaps: vue?.indicateurs.couvertureGaps ?? { couverts: 0, total: 0 },
  dette: vue?.dette ?? { assumee: 0, subie: 0, enResorption: 0 },
})

const ISSUES_FRANCHIES = new Set(['go', 'go_reserves', 'go_partiel', 'confirme'])
/**
 * « Depuis votre dernière visite » (E31) : ce que portent déjà les objets (date de création d'une initiative ou d'une non-conformité, date d'une séance tenue, date
 * de tranche d'une porte franchie). Aucune date n'est ajoutée au modèle. Écart connu : une non-conformité levée n'a pas de date de levée, elle n'y figure pas.
 */
const nouveautesDuPerimetre = (s: Sources, duPerimetre: Sources['initiatives'], aujourdhui: DateIso, depuis: DateIso): NonNullable<LecturesFlashProfil['nouveautes']> => [
  ...duPerimetre.filter((i) => i.creeLe >= depuis).map((i) => ({ id: i.id as string, titre: i.titre, nature: 'initiative_creee' as const, date: i.creeLe })),
  ...s.ncs.filter((n) => n.creeLe >= depuis).map((n) => ({ id: n.id as string, titre: n.titre, nature: 'nc_ouverte' as const, date: n.creeLe })),
  ...s.instances.filter((x) => x.statut === 'tenue' && x.date >= depuis && x.date <= aujourdhui).map((x) => ({ id: x.id as string, titre: x.typeInstance === undefined ? (x.id as string) : `${x.typeInstance} ${x.date}`, nature: 'seance_tenue' as const, date: x.date })),
  ...duPerimetre.flatMap((i) => i.revues.filter((r) => r.issue !== null && r.trancheeLe !== null && r.trancheeLe >= depuis && ISSUES_FRANCHIES.has(r.issue))
    .map((r) => ({ id: i.id as string, titre: i.titre, nature: 'porte_franchie' as const, date: r.trancheeLe as DateIso, chemin: `/fiches/${i.id}?onglet=gouvernance` }))),
]

/** UX-E42 (décision du porteur, 18 déc.) : une ligne par objet actif qui garde un lien vers un enjeu déprécié ; la cible dite par son code ou son ID et son titre. */
const liensDeprecies = (s: Sources, objets: readonly Objet[]): NonNullable<LecturesFlashProfil['liensDeprecies']> => {
  const enjeux = new Map(s.enjeux.map((e) => [e.id as string, e]))
  const codes = codesEnjeux(s.enjeux)
  return objets.flatMap((o) => alertesLiensDeprecies(o, enjeux, codes).slice(0, 1).map((a) => ({ id: o.id as string, titre: o.titre, cible: a.code === null ? a.titre : `${a.code} · ${a.titre}`, deprecieLe: a.depreciele as DateIso })))
}

/** Lectures du Flash, filtrées par le périmètre (RG-FLP-02) : un manager voit ses portefeuilles, un directeur ses directions. */
const composerLectures = (s: Sources, profil: ProfilFlash, declare: PerimetreDeclare, utilisateur: string, idAnnuaire: string | undefined, aujourdhui: DateIso, derniereVisiteLue: DateIso): { lectures: LecturesFlashProfil; perimetre: PerimetreFlash } => {
  const manager = profil === 'manager_portfolio'
  const restreint = manager || profil === 'directeur_hors_dsi'
  const libelle = (code: string): string => s.portefeuilles?.portefeuilles.find((p) => p.code === code)?.libelle ?? code
  const operationnels = (s.arbre?.strategiques ?? []).flatMap((st) => st.operationnels)
  const parGap = new Map(s.gaps.map((g) => [g.id as string, g]))
  const creeLe = new Map(s.enjeux.map((e) => [e.id as string, e.creeLe]))
  const duPerimetre = initiativesDuPerimetre(s.initiatives, profil, declare, utilisateur, idAnnuaire)
  const idsPerimetre = new Set(duPerimetre.map((i) => i.id as string))
  // Portefeuilles qui bornent échéances, budget et signal des équipes du manager : ceux qu'il déclare, à défaut ceux de ses initiatives.
  const portefeuillesManager = new Set<string>(manager && declare.portefeuilles.length > 0 ? declare.portefeuilles : duPerimetre.flatMap((i) => (i.portefeuille === null ? [] : [i.portefeuille])))
  // Les applications du périmètre sont les cibles des liens `touche`, lues dans l'index.
  const touchees = new Set(duPerimetre.flatMap((i) => i.liens.filter((l) => l.type === 'touche').map((l) => l.cible as string)))
  const dansPortefeuille = (code: string | null): boolean => !manager || code === null || portefeuillesManager.has(code)
  const servis = new Set(duPerimetre.filter((i) => i.statut !== 'cloturee' && i.statut !== 'abandonnee').flatMap((i) => [...enjeuxServisPar(i, parGap).keys()]))
  const dansBorne = (p: { readonly portefeuille: string }): boolean => !manager || portefeuillesManager.has(p.portefeuille)

  const lectures: LecturesFlashProfil = {
    aujourdhui,
    derniereVisite: derniereVisiteLue,
    simule: [],
    seances: seancesDuPerimetre(s.agenda, dansPortefeuille, revuesSansDecisionSoumise(s.initiatives, s.decisions)),
    initiatives: duPerimetre.map((i) => ({ id: i.id, titre: i.titre, statut: i.statut, completude: i.completude, echeance: finCalendrier(i) })),
    applications: (restreint ? s.applications.filter((a) => touchees.has(a.id)) : s.applications).map((a) => ({ id: a.id, titre: a.titre, criteresSaisis: nombreCriteresSaisis(a.criteres), adequationFonctionnelle: a.adequationFonctionnelle, santeTechnique: a.santeTechnique })),
    aArbitrer: aArbitrerDuPerimetre(s.vue, restreint, idsPerimetre),
    ...indicateursDe(s.vue),
    ncOuvertes: s.ncs.filter((n) => n.statut === 'ouverte').map((n) => ({ id: n.id, titre: n.titre, gravite: n.gravite })),
    resultatsCles: operationnels.flatMap((o) =>
      o.resultatsCles.map((k) => ({ enjeu: o.id, code: o.code, libelle: k.libelle, progression: k.progression, echeance: k.echeance, horizon: o.horizon, creeLe: creeLe.get(o.id) ?? aujourdhui })),
    ),
    budget: (s.campagne?.portefeuilles ?? []).filter(dansBorne).flatMap((p) => (p.enveloppe === null ? [] : [{ libelle: libelle(p.portefeuille), enveloppe: p.enveloppe, retenu: p.retenu }])),
    budgetExercice: s.budget === undefined ? undefined : { disponible: s.budget.disponible, arbitre: s.budget.arbitre, depassement: s.budget.ecart.depassement },
    trimestreEcarts: s.ecarts?.trimestre,
    ecarts: (s.ecarts?.portefeuilles ?? []).filter(dansBorne).map((p) => ({ libelle: p.libelle, ecart: p.ecart })),
    nouveautes: nouveautesDuPerimetre(s, duPerimetre, aujourdhui, derniereVisiteLue),
    decisionsRecentes: s.decisions.map((d) => ({ id: d.id, titre: d.titre, statut: d.statut, dateDecision: d.dateDecision })),
    enjeuxServis: operationnels.filter((o) => servis.has(o.id)).map((o) => ({ id: o.id, code: o.code, titre: o.titre, progression: progressionMinimale(o.resultatsCles) })),
    nombreEnjeuxOperationnels: operationnels.length,
    montantsInitiatives: (s.montants?.lignes ?? []).map((m) => ({ initiative: m.id, totalExercice: m.totalExercice })),
    liensDeprecies: liensDeprecies(s, profil === 'architecte' ? [...s.initiatives, ...s.gaps, ...s.enjeux] : manager ? duPerimetre : []),
  }
  return { lectures, perimetre: perimetreAffiche(profil, declare, libelle) }
}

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
    const sources = await lireSources(deps)
    const { lectures, perimetre } = composerLectures(sources, profil, declare, utilisateur.id, utilisateur.idAnnuaire, aujourdhui, derniereVisite(visites?.ok === true ? visites.valeur : null, aujourdhui))
    return ok(composerFlashProfil(lectures, profil, perimetre))
  }
