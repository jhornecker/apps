import type { creerRouteur } from './routeur.ts'

/**
 * SIMULATION (exception maquette, à concevoir côté serveur) : le Flash par profil (`GET /api/flash-profil`). Le vrai serveur ne porte que l'ancien `GET /api/flash`.
 * Ici la réponse est composée par la maquette à partir des vraies lectures du serveur (agenda des instances, enveloppes et engagé du budget, équipes, décisions,
 * non-conformités, enjeux, initiatives, applications) : chaque lecture passe par les droits du rôle de la session. Ce qui n'existe pas encore côté serveur est simulé
 * et listé dans `simule` :
 *   - `profil` : le serveur n'a que quatre rôles ; le profil « directeur hors DSI » n'existe pas (ici : une demande explicite, réservée au rôle lecteur) ;
 *   - `perimetre` : le manager portfolio voit le portefeuille Digital, le directeur hors DSI voit la direction commerciale (aucun lien utilisateur → périmètre n'existe) ;
 *   - `derniere_visite` : le serveur ne garde pas la date de dernière visite de chacun (date fixe) ;
 *   - `okr_en_retard` : un résultat clé n'a pas de trajectoire ; règle simulée : progression sous 50 % ;
 *   - `qualification` : règle simulée, initiative « à qualifier » = brouillon, « en cours » = en qualification ; application « à qualifier » = aucun critère
 *     renseigné, « en cours » = critères partiels.
 */
type Routeur = ReturnType<typeof creerRouteur>
type Identite = { utilisateur: () => { id: string; roles: readonly string[] } }

export const PROFILS = ['architecte', 'gouvernance_dsi', 'manager_portfolio', 'directeur_hors_dsi', 'lecteur_transverse'] as const
export type ProfilFlash = (typeof PROFILS)[number]
const PROFIL_PAR_ROLE: Readonly<Record<string, ProfilFlash>> = { architecte: 'architecte', decideur: 'gouvernance_dsi', porteur: 'manager_portfolio', lecteur: 'lecteur_transverse' }

export type Couleur = 'conforme' | 'attente' | 'ecart' | 'nuance' | 'brouillon' | 'accent'
export type Pastille = { code: string; n?: number; couleur: Couleur }
export type LienFlash = { cle: string; chemin: string }
/** `valeur` est servie prête à afficher : en `pourcentage`, c'est déjà le pourcentage arrondi (le front ne calcule rien). */
export type Tuile = { code: string; valeur: number; format: 'entier' | 'euros' | 'pourcentage' | 'fraction'; sur?: number; precision: { code: string; n?: number; m?: number } | null; couleur: Couleur | null; lien: LienFlash }
export type LigneEcheance = { date: string; instance: string; objet: string; preparer: Pastille; lien: LienFlash }
export type LigneBarre = { libelle: string; segments: { code: string; valeur: number; couleur: Couleur | 'neutre' }[]; montants: { engage: number; enveloppe: number } | null; lien: LienFlash | null }
export type LigneListe = { id: string | null; titre: string; pastille: Pastille | null; indication: string | null; lien: LienFlash }
export type Bloc =
  | { code: string; largeur: number; lien: LienFlash | null; type: 'echeances'; lignes: LigneEcheance[] }
  | { code: string; largeur: number; lien: LienFlash | null; type: 'barres'; lignes: LigneBarre[] }
  | { code: string; largeur: number; lien: LienFlash | null; type: 'liste'; lignes: LigneListe[] }
  | { code: string; largeur: number; lien: LienFlash | null; type: 'dette'; dette: { assumee: number; subie: number; enResorption: number }; lignes: LigneListe[] }
export type FlashProfil = {
  profil: ProfilFlash
  lectureSeule: boolean
  perimetre: { type: 'si' | 'portefeuille' | 'direction'; libelle: string }
  derniereVisite: string
  tuiles: Tuile[]
  blocs: Bloc[]
  simule: string[]
}

const PORTEFEUILLE_MANAGER = 'digital'
const DIRECTION = 'Direction commerciale'
const DERNIERE_VISITE = '2026-11-24'
const HORIZON_JOURS = 7
const CRITERES = ['dette', 'stabilite', 'completude', 'satisfaction', 'contournements'] as const

type Objet = { id: string; titre: string; statut: string; extrait: Record<string, unknown> }
type Seance = { id: string; titre: string; date: string; statut: string; typeInstance: string; portefeuille: string | null; decisions: { id: string; statut: string }[] }
type Arbitrage = { adr: string; titre: string; attenteJours: number; initiative: string | null }
type FlashServeur = { indicateurs: { decisionsAArbitrer: { total: number; plusDe30Jours: number }; couvertureGaps: { couverts: number; total: number } }; aArbitrer: Arbitrage[]; dette: { assumee: number; subie: number; enResorption: number } }
type Synthese = { campagnes: { nature: string; etat: string; trimestres: string[]; portefeuilles: { portefeuille: string; enveloppe: number | null; retenu: number }[] }[] }
type Ecart = { portefeuilles: { portefeuille: string; libelle: string; ecart: number | null; statut: string }[] }
type Arbre = { strategiques: { operationnels: { id: string; code: string; titre: string; resultatsCles: { code: string; libelle: string; progression: number | null }[] }[] }[] }
type Montants = { lignes: { initiative: string; totalExercice: number }[] }

export const lireFlashProfil = async (routeur: Routeur, identite: Identite, demande: string | null): Promise<FlashProfil> => {
  const roles = identite.utilisateur().roles
  const profilDuRole = roles.map((r) => PROFIL_PAR_ROLE[r]).find((p) => p !== undefined) ?? 'lecteur_transverse'
  // Simulé : seule une session qui n'a que le rôle lecteur peut se voir attribuer le profil « directeur hors DSI » (le serveur n'a pas ce rôle). Le profil ne fait
  // que restreindre ce qui est montré : toutes les lectures restent celles du rôle de la session.
  const seulementLecteur = roles.length > 0 && roles.every((r) => r === 'lecteur')
  const profil: ProfilFlash = demande === 'directeur_hors_dsi' && seulementLecteur ? 'directeur_hors_dsi' : profilDuRole
  const lire = async <T>(chemin: string): Promise<T | undefined> => {
    const r = await routeur.appeler('GET', chemin, undefined, identite)
    return r === undefined || r.statut >= 400 ? undefined : (r.corps as T)
  }

  const [flash, agenda, initiatives, applications, decisions, ncs, arbre, portefeuilles, exercices] = await Promise.all([
    lire<FlashServeur>('/flash'),
    lire<{ aujourdhui: string; seances: Seance[] }>('/agenda/echeances'),
    lire<Objet[]>('/objets?type=initiative'),
    lire<Objet[]>('/objets?type=application'),
    lire<Objet[]>('/objets?type=decision'),
    lire<Objet[]>('/objets?type=nc'),
    lire<Arbre>('/enjeux/arbre'),
    lire<{ portefeuilles: { code: string; libelle: string }[] }>('/portefeuilles'),
    lire<{ exercices: { id: string }[] }>('/budget/exercices'),
  ])
  const aujourdhui = agenda?.aujourdhui ?? '2026-11-29'
  const libellePortefeuille = (code: string): string => portefeuilles?.portefeuilles.find((p) => p.code === code)?.libelle ?? code
  const exercice = exercices?.exercices[0]?.id
  const synthese = exercice === undefined ? undefined : await lire<Synthese>(`/budget/exercices/${exercice}/syntheses-campagnes`)
  const campagne = synthese?.campagnes.find((c) => c.nature === 'annuelle' && c.etat === 'en_cours') ?? synthese?.campagnes[0]
  const ecarts = campagne?.trimestres[0] === undefined ? undefined : await lire<Ecart>(`/equipes/ecart?trimestre=${encodeURIComponent(campagne.trimestres[0])}`)
  const montants = exercice === undefined ? undefined : await lire<Montants>(`/budget/exercices/${exercice}/montants`)

  const lien = (cle: string, chemin: string): LienFlash => ({ cle, chemin })
  const fiche = (id: string): string => `/fiches/${id}`
  const lectureSeule = profil === 'lecteur_transverse' || profil === 'directeur_hors_dsi'
  const action = (cle: string): string => (lectureSeule ? 'consulter' : cle)

  // --- Périmètre ---
  const toutes = initiatives ?? []
  const parSponsor = (i: Objet): boolean => String(i.extrait['sponsor'] ?? '').startsWith(DIRECTION)
  const portefeuilleDe = (i: Objet): string => String(i.extrait['portefeuille'] ?? '')
  const initiativesDuPerimetre =
    profil === 'manager_portfolio' ? toutes.filter((i) => portefeuilleDe(i) === PORTEFEUILLE_MANAGER) : profil === 'directeur_hors_dsi' ? toutes.filter(parSponsor) : toutes
  const idsInitiatives = new Set(initiativesDuPerimetre.map((i) => i.id))
  const perimetre: FlashProfil['perimetre'] =
    profil === 'manager_portfolio' ? { type: 'portefeuille', libelle: libellePortefeuille(PORTEFEUILLE_MANAGER) } : profil === 'directeur_hors_dsi' ? { type: 'direction', libelle: DIRECTION } : { type: 'si', libelle: '' }

  // --- Qualification ---
  const actives = initiativesDuPerimetre.filter((i) => !['cloturee', 'abandonnee'].includes(i.statut))
  const iniAQualifier = actives.filter((i) => i.statut === 'brouillon')
  const iniEnCours = actives.filter((i) => i.statut === 'en_qualification')
  const appsPerimetre = await (async (): Promise<Objet[]> => {
    const toutesApps = applications ?? []
    if (profil !== 'manager_portfolio') return toutesApps
    const touchees = new Set<string>()
    for (const i of initiativesDuPerimetre) {
      const f = await lire<{ sortants?: { type?: string; cible?: string }[] }>(`/objets/${i.id}`)
      for (const l of f?.sortants ?? []) if (l.type === 'touche' && l.cible !== undefined) touchees.add(l.cible)
    }
    return toutesApps.filter((a) => touchees.has(a.id))
  })()
  const criteresRenseignes = async (a: Objet): Promise<number> => {
    const f = await lire<{ objet: { criteres?: Record<string, unknown> } }>(`/objets/${a.id}`)
    const c = f?.objet.criteres ?? {}
    return CRITERES.filter((k) => c[k] !== undefined && c[k] !== null).length
  }
  const etatsApps = await Promise.all(appsPerimetre.map(async (a) => ({ a, n: await criteresRenseignes(a) })))
  const appsAQualifier = etatsApps.filter((x) => x.n === 0).map((x) => x.a)
  const appsEnCours = etatsApps.filter((x) => x.n > 0 && x.n < CRITERES.length).map((x) => x.a)
  const appsQualifiees = etatsApps.length - appsAQualifier.length - appsEnCours.length

  // --- Échéances de gouvernance ---
  const limite = ((): string => {
    const d = new Date(`${aujourdhui}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + HORIZON_JOURS)
    return d.toISOString().slice(0, 10)
  })()
  const seances = (agenda?.seances ?? []).filter((s) => s.statut === 'planifiee' && s.date >= aujourdhui && s.date <= limite && (profil !== 'manager_portfolio' || s.portefeuille === null || s.portefeuille === PORTEFEUILLE_MANAGER))
  const demain = ((): string => {
    const d = new Date(`${aujourdhui}T00:00:00Z`)
    d.setUTCDate(d.getUTCDate() + 1)
    return d.toISOString().slice(0, 10)
  })()
  const echeances: LigneEcheance[] = seances.map((s) => {
    const nb = s.decisions.filter((d) => d.statut === 'soumise').length
    return {
      date: s.date,
      instance: s.typeInstance,
      objet: s.titre,
      preparer: nb > 0 ? { code: 'a_arbitrer', n: nb, couleur: 'attente' } : { code: 'rien_a_preparer', couleur: 'conforme' },
      lien: lien(action('ordre_du_jour'), '/instances'),
    }
  })

  // --- Budget et engagé ---
  const lignesBudget = (campagne?.portefeuilles ?? []).filter((p) => p.enveloppe !== null && (profil !== 'manager_portfolio' || p.portefeuille === PORTEFEUILLE_MANAGER))
  const barresBudget: LigneBarre[] = lignesBudget.map((p) => {
    const enveloppe = p.enveloppe ?? 0
    return {
      libelle: libellePortefeuille(p.portefeuille),
      segments: [
        { code: 'engage', valeur: p.retenu, couleur: 'accent' },
        { code: 'libre', valeur: Math.max(enveloppe - p.retenu, 0), couleur: 'neutre' },
      ],
      montants: { engage: p.retenu, enveloppe },
      lien: null,
    }
  })
  const totalEngage = lignesBudget.reduce((s, p) => s + p.retenu, 0)
  const totalEnveloppe = lignesBudget.reduce((s, p) => s + (p.enveloppe ?? 0), 0)

  // --- Décisions ---
  const aArbitrer = (flash?.aArbitrer ?? []).filter((a) => profil !== 'manager_portfolio' && profil !== 'directeur_hors_dsi' ? true : a.initiative !== null && idsInitiatives.has(a.initiative))
  const ligneDecision = (a: Arbitrage): LigneListe => ({
    id: a.adr,
    titre: a.titre,
    pastille: { code: 'jours', n: a.attenteJours, couleur: a.attenteJours > 30 ? 'ecart' : 'brouillon' },
    indication: null,
    lien: lien(profil === 'manager_portfolio' ? 'donner_avis' : action('arbitrer'), fiche(a.adr)),
  })

  // --- Non-conformités, dette ---
  const ligneNc = (n: Objet): LigneListe => ({
    id: n.id,
    titre: n.titre,
    pastille: { code: `gravite_${String(n.extrait['gravite'] ?? 'mineure')}`, couleur: n.extrait['gravite'] === 'majeure' ? 'ecart' : 'attente' },
    indication: null,
    lien: lien(action('ouvrir'), fiche(n.id)),
  })
  const ncOuvertes = (ncs ?? []).filter((n) => n.statut === 'ouverte').sort((a, b) => Number(b.extrait['gravite'] === 'majeure') - Number(a.extrait['gravite'] === 'majeure'))

  // --- OKR en retard (règle simulée) ---
  const okr: LigneListe[] = (arbre?.strategiques ?? [])
    .flatMap((s) => s.operationnels.flatMap((o) => o.resultatsCles.filter((k) => k.progression !== null && k.progression < 50).map((k) => ({ o, k }))))
    .sort((a, b) => (a.k.progression ?? 0) - (b.k.progression ?? 0))
    .slice(0, 3)
    .map(({ o, k }) => ({ id: o.id, titre: `${o.code} · ${k.libelle}`, pastille: { code: 'progression', n: k.progression ?? 0, couleur: (k.progression ?? 0) < 30 ? 'ecart' : 'attente' }, indication: null, lien: lien(action('ouvrir'), '/enjeux') }))

  // --- Signal des équipes ---
  const signal: LigneListe[] = (ecarts?.portefeuilles ?? [])
    .filter((p) => profil !== 'manager_portfolio' || p.portefeuille === PORTEFEUILLE_MANAGER)
    .slice(0, 3)
    .map((p) => ({
      id: null,
      titre: p.libelle,
      pastille:
        p.ecart === null
          ? { code: 'cout_non_renseigne', couleur: 'attente' as const }
          : p.ecart < 0
            ? { code: 'depassement', n: Math.round(-p.ecart / 1000), couleur: 'ecart' as const }
            : { code: 'disponible', n: Math.round(p.ecart / 1000), couleur: 'conforme' as const },
      indication: null,
      lien: lien(action('equipes'), '/parametrage'),
    }))

  // --- Depuis la dernière visite (décisions prises depuis) ---
  const changements: LigneListe[] = (decisions ?? [])
    .filter((d) => typeof d.extrait['dateDecision'] === 'string' && (d.extrait['dateDecision'] as string) >= DERNIERE_VISITE && ['acceptee', 'rejetee'].includes(d.statut))
    .slice(0, 3)
    .map((d) => ({ id: d.id, titre: d.titre, pastille: { code: `decision_${d.statut}`, couleur: d.statut === 'acceptee' ? ('conforme' as const) : ('ecart' as const) }, indication: String(d.extrait['dateDecision']), lien: lien(action('ouvrir'), fiche(d.id)) }))

  // --- Listes de qualification ---
  const ligneIni = (i: Objet, code: string): LigneListe => ({
    id: i.id,
    titre: i.titre,
    pastille: { code, n: Number(i.extrait['completude'] ?? 0), couleur: code === 'a_qualifier' ? 'brouillon' : 'attente' },
    indication: null,
    lien: lien(code === 'a_qualifier' ? 'qualifier' : 'poursuivre', fiche(i.id)),
  })
  const ligneApp = (a: Objet, code: string): LigneListe => ({ id: a.id, titre: a.titre, pastille: { code, couleur: code === 'a_qualifier' ? 'brouillon' : 'attente' }, indication: null, lien: lien(code === 'a_qualifier' ? 'qualifier' : 'poursuivre', fiche(a.id)) })
  const barresQualification = (): LigneBarre[] => [
    { libelle: 'initiatives', segments: [{ code: 'qualifiees', valeur: actives.length - iniAQualifier.length - iniEnCours.length, couleur: 'conforme' }, { code: 'en_cours', valeur: iniEnCours.length, couleur: 'attente' }, { code: 'a_qualifier', valeur: iniAQualifier.length, couleur: 'brouillon' }], montants: null, lien: lien(action('initiatives'), '/initiatives') },
    { libelle: 'applications', segments: [{ code: 'qualifiees', valeur: appsQualifiees, couleur: 'conforme' }, { code: 'en_cours', valeur: appsEnCours.length, couleur: 'attente' }, { code: 'a_qualifier', valeur: appsAQualifier.length, couleur: 'brouillon' }], montants: null, lien: lien(action('applications'), '/applications') },
  ]

  const tuileEcheances: Tuile = { code: 'echeances', valeur: echeances.length, format: 'entier', precision: { code: 'dont_demain', n: seances.filter((s) => s.date === demain).length }, couleur: 'attente', lien: lien('calendrier', '/instances') }
  const tuileIni: Tuile = { code: 'initiatives_a_qualifier', valeur: iniAQualifier.length, format: 'entier', precision: { code: 'en_cours_de_qualification', n: iniEnCours.length }, couleur: null, lien: lien(action('initiatives'), '/initiatives') }
  const tuileApps: Tuile = { code: 'applications_a_qualifier', valeur: appsAQualifier.length, format: 'entier', precision: { code: 'en_cours_de_qualification', n: appsEnCours.length }, couleur: null, lien: lien(action('applications'), '/applications') }
  const tuileBudget: Tuile = { code: 'budget_engage', valeur: totalEngage, format: 'euros', sur: totalEnveloppe, precision: { code: 'sur_enveloppes', n: totalEnveloppe, m: totalEnveloppe === 0 ? 0 : Math.round((totalEngage / totalEnveloppe) * 100) }, couleur: null, lien: lien(action('budget'), '/budget') }
  const simule = ['profil', 'perimetre', 'derniere_visite', 'okr_en_retard', 'qualification']
  const dette = flash?.dette ?? { assumee: 0, subie: 0, enResorption: 0 }
  const bloc = <B extends Bloc>(b: B): B => b
  const gaps = flash?.indicateurs.couvertureGaps ?? { couverts: 0, total: 0 }
  const partCouverte = gaps.total === 0 ? 0 : Math.round((gaps.couverts / gaps.total) * 100)

  switch (profil) {
    case 'architecte':
      return {
        profil, lectureSeule, perimetre, derniereVisite: DERNIERE_VISITE, simule,
        tuiles: [tuileEcheances, tuileIni, tuileApps, tuileBudget],
        blocs: [
          bloc({ code: 'echeances', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances }),
          bloc({ code: 'qualification', largeur: 5, lien: null, type: 'barres', lignes: barresQualification() }),
          bloc({ code: 'decisions_en_attente', largeur: 4, lien: lien('tout_voir', '/decisions'), type: 'liste', lignes: aArbitrer.slice(0, 3).map(ligneDecision) }),
          bloc({ code: 'non_conformites', largeur: 4, lien: lien('tout_voir', '/nc'), type: 'liste', lignes: ncOuvertes.slice(0, 3).map(ligneNc) }),
          bloc({ code: 'okr_en_retard', largeur: 4, lien: lien('tout_voir', '/enjeux'), type: 'liste', lignes: okr }),
          bloc({ code: 'signal_equipes', largeur: 6, lien: lien('roadmap', '/roadmap'), type: 'liste', lignes: signal }),
          bloc({ code: 'changements', largeur: 6, lien: null, type: 'liste', lignes: changements }),
        ],
      }
    case 'gouvernance_dsi':
      return {
        profil, lectureSeule, perimetre, derniereVisite: DERNIERE_VISITE, simule,
        tuiles: [
          tuileEcheances,
          { code: 'decisions_a_arbitrer', valeur: flash?.indicateurs.decisionsAArbitrer.total ?? 0, format: 'entier', precision: { code: 'dont_plus_30', n: flash?.indicateurs.decisionsAArbitrer.plusDe30Jours ?? 0 }, couleur: 'ecart', lien: lien('arbitrer', '/decisions') },
          tuileBudget,
          { code: 'qualification', valeur: iniAQualifier.length + appsAQualifier.length, format: 'entier', precision: { code: 'en_cours_de_qualification', n: iniEnCours.length + appsEnCours.length }, couleur: null, lien: lien('initiatives', '/initiatives') },
        ],
        blocs: [
          bloc({ code: 'ordre_du_jour', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances }),
          bloc({ code: 'budget_par_portefeuille', largeur: 5, lien: lien('budget', '/budget'), type: 'barres', lignes: barresBudget }),
          bloc({ code: 'decisions_a_arbitrer', largeur: 4, lien: lien('tout_voir', '/decisions'), type: 'liste', lignes: aArbitrer.slice(0, 3).map(ligneDecision) }),
          bloc({ code: 'dette', largeur: 4, lien: lien('tout_voir', '/nc'), type: 'dette', dette, lignes: ncOuvertes.slice(0, 1).map(ligneNc) }),
          bloc({ code: 'okr_en_retard', largeur: 4, lien: lien('tout_voir', '/enjeux'), type: 'liste', lignes: okr }),
          bloc({ code: 'signal_equipes', largeur: 6, lien: lien('roadmap', '/roadmap'), type: 'liste', lignes: signal }),
          bloc({ code: 'changements', largeur: 6, lien: null, type: 'liste', lignes: changements }),
        ],
      }
    case 'manager_portfolio':
      return {
        profil, lectureSeule, perimetre, derniereVisite: DERNIERE_VISITE, simule: [...simule, 'applications_du_portefeuille'],
        tuiles: [tuileEcheances, tuileIni, tuileApps, tuileBudget],
        blocs: [
          bloc({ code: 'echeances_portefeuille', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances }),
          bloc({ code: 'budget_portefeuille', largeur: 5, lien: lien('budget', '/budget'), type: 'barres', lignes: barresBudget }),
          bloc({ code: 'initiatives_a_qualifier', largeur: 4, lien: lien('tout_voir', '/initiatives'), type: 'liste', lignes: [...iniAQualifier.map((i) => ligneIni(i, 'a_qualifier')), ...iniEnCours.map((i) => ligneIni(i, 'en_qualification'))].slice(0, 3) }),
          bloc({ code: 'applications_a_qualifier', largeur: 4, lien: lien('tout_voir', '/applications'), type: 'liste', lignes: [...appsAQualifier.map((a) => ligneApp(a, 'a_qualifier')), ...appsEnCours.map((a) => ligneApp(a, 'en_qualification'))].slice(0, 3) }),
          bloc({ code: 'decisions_avis', largeur: 4, lien: lien('tout_voir', '/decisions'), type: 'liste', lignes: aArbitrer.slice(0, 3).map(ligneDecision) }),
          bloc({ code: 'changements', largeur: 6, lien: null, type: 'liste', lignes: changements }),
          bloc({ code: 'signal_equipes', largeur: 6, lien: lien('roadmap', '/roadmap'), type: 'liste', lignes: signal }),
        ],
      }
    case 'directeur_hors_dsi': {
      const enjeuxServis: { id: string; code: string; titre: string; kr: number | null }[] = []
      let nbOperationnels = 0
      for (const s of arbre?.strategiques ?? [])
        for (const o of s.operationnels) {
          nbOperationnels += 1
          const liees = await lire<{ id: string }[]>(`/objets?type=initiative&enjeu=${encodeURIComponent(o.id)}`)
          if ((liees ?? []).some((l) => idsInitiatives.has(l.id))) {
            const progressions = o.resultatsCles.map((k) => k.progression).filter((p): p is number => p !== null)
            enjeuxServis.push({ id: o.id, code: o.code, titre: o.titre, kr: progressions.length === 0 ? null : Math.min(...progressions) })
          }
        }
      const budgetDirection = (montants?.lignes ?? []).filter((l) => idsInitiatives.has(l.initiative))
      const enCours = actives.filter((i) => i.statut === 'en_realisation').length
      return {
        profil, lectureSeule, perimetre, derniereVisite: DERNIERE_VISITE, simule: [...simule, 'direction'],
        tuiles: [
          { code: 'initiatives_direction', valeur: actives.length, format: 'entier', precision: { code: 'repartition', n: enCours, m: actives.length - enCours }, couleur: null, lien: lien('consulter', '/initiatives') },
          { code: 'decisions_touchant', valeur: aArbitrer.length, format: 'entier', precision: { code: 'dont_plus_30', n: aArbitrer.filter((a) => a.attenteJours > 30).length }, couleur: 'attente', lien: lien('consulter', '/decisions') },
          { code: 'budget_initiatives', valeur: budgetDirection.reduce((s, l) => s + l.totalExercice, 0), format: 'euros', precision: { code: 'initiatives_chiffrees', n: budgetDirection.length }, couleur: null, lien: lien('consulter', '/budget') },
          { code: 'enjeux_servis', valeur: enjeuxServis.length, format: 'fraction', sur: nbOperationnels, precision: null, couleur: null, lien: lien('consulter', '/enjeux') },
        ],
        blocs: [
          bloc({
            code: 'mes_enjeux', largeur: 6, lien: lien('consulter', '/enjeux'), type: 'liste',
            lignes: enjeuxServis.slice(0, 3).map((e) => ({ id: e.id, titre: `${e.code} · ${e.titre}`, pastille: e.kr === null ? { code: 'sans_resultat_cle', couleur: 'brouillon' as const } : { code: 'progression', n: e.kr, couleur: e.kr < 30 ? ('ecart' as const) : e.kr < 50 ? ('attente' as const) : ('conforme' as const) }, indication: null, lien: lien('consulter', '/enjeux') })),
          }),
          bloc({
            code: 'mes_initiatives', largeur: 6, lien: lien('consulter', '/initiatives'), type: 'liste',
            lignes: actives.slice(0, 3).map((i) => ({ id: i.id, titre: i.titre, pastille: { code: `statut:${i.statut}`, couleur: 'accent' as const }, indication: i.extrait['echeance'] === undefined || i.extrait['echeance'] === null ? null : String(i.extrait['echeance']), lien: lien('consulter', fiche(i.id)) })),
          }),
          bloc({ code: 'decisions_touchant', largeur: 6, lien: lien('consulter', '/decisions'), type: 'liste', lignes: aArbitrer.slice(0, 3).map(ligneDecision) }),
          bloc({ code: 'changements', largeur: 6, lien: null, type: 'liste', lignes: changements }),
        ],
      }
    }
    case 'lecteur_transverse':
      return {
        profil, lectureSeule, perimetre, derniereVisite: DERNIERE_VISITE, simule,
        tuiles: [
          { code: 'initiatives_en_cours', valeur: actives.filter((i) => i.statut !== 'brouillon').length, format: 'entier', precision: null, couleur: null, lien: lien('consulter', '/initiatives') },
          { code: 'applications_suivies', valeur: etatsApps.length, format: 'entier', precision: { code: 'part_qualifiees', n: etatsApps.length === 0 ? 0 : Math.round((appsQualifiees / etatsApps.length) * 100) }, couleur: null, lien: lien('consulter', '/applications') },
          tuileBudget,
          { code: 'couverture_gaps', valeur: partCouverte, format: 'pourcentage', precision: { code: 'gaps_sans_initiative', n: gaps.total - gaps.couverts }, couleur: 'conforme', lien: lien('consulter', '/capacites') },
        ],
        blocs: [
          bloc({ code: 'echeances_lecture', largeur: 7, lien: lien('calendrier', '/instances'), type: 'echeances', lignes: echeances }),
          bloc({ code: 'qualification', largeur: 5, lien: null, type: 'barres', lignes: barresQualification() }),
          bloc({ code: 'dette', largeur: 5, lien: lien('consulter', '/nc'), type: 'dette', dette, lignes: [] }),
          bloc({ code: 'changements', largeur: 7, lien: null, type: 'liste', lignes: changements }),
        ],
      }
  }
}
