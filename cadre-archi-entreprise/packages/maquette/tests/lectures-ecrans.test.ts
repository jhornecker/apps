import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

/**
 * Lectures (GET) des écrans Portefeuilles et Applications : session, liste, carte TIME, fiche et chacun de ses onglets.
 * Aucune ne doit tomber dans le repli « maquette_non_disponible » : ce repli est réservé aux routes délibérément non simulées, jamais à une panne
 * (adaptateur oublié dans la composition, route absente). Toute autre erreur fait échouer le test.
 */
const LECTURES = [
  '/api/moi',
  '/api/extensions',
  // Portefeuilles
  '/api/portefeuilles',
  '/api/objets?type=initiative',
  // Applications : carte TIME et liste
  '/api/notation/carte-time',
  '/api/objets?type=application',
  '/api/objets?type=application&statut=cible',
  // Fiche application et ses onglets (synthèse, notation, évaluations, commentaires et documents lus dans la fiche, historique)
  '/api/objets/APP-001',
  '/api/objets/INI-001/alertes',
  '/api/objets/APP-001/historique',
  '/api/objets/APP-001/historique?canal=assistant',
  '/api/objets/INI-001/dependances',
  '/api/applications/APP-001/notation/synthese',
  '/api/applications/APP-001/notation/onglet',
  '/api/applications/APP-001/adequation/technique',
  '/api/references?texte=app&types=application&limite=8',
  // Initiatives et Lots : liste, vue Lots, vue Portefeuilles, fiche et chacun de ses onglets
  '/api/objets?type=initiative&statut=en_instruction',
  '/api/lots',
  '/api/objets/INI-001',
  '/api/objets/INI-004/lots',
  '/api/objets/INI-007/dependances',
  '/api/dependances/non-tenues',
  '/api/objets/INI-001/validation',
  '/api/objets/INI-001/valeur/apercu',
  '/api/objets/INI-001/historique',
  '/api/objets/INI-001/alertes',
  '/api/jurisprudence/INI-001',
  '/api/initiatives/INI-001/schemas/c1',
  '/api/initiatives/INI-001/schemas/c2',
  '/api/references?texte=ini&types=initiative&limite=8',
  // Instances : agenda de toutes les séances (calendrier) et échéances des 30 prochains jours
  '/api/agenda',
  '/api/agenda/echeances',
  '/api/objets?type=instance',
  // Matrice des gaps
  '/api/matrice-gaps',
  '/api/matrice-gaps?colonnes=toutes',
  '/api/matrice-gaps?portee=non_traites&colonnes=toutes',
  '/api/matrice-gaps?portefeuilles=digital,finance&statuts=en_instruction&priorites=p1,p2',
  // Adhérences : la matrice (chaque portée), la liste et le paramétrage
  '/api/adherences/matrice?portee=adherentes',
  '/api/adherences/matrice?portee=non_qualifiees',
  '/api/adherences/matrice?portee=en_difficulte',
  '/api/adherences/matrice?portee=toutes',
  '/api/adherences/matrice?portee=adherentes&portefeuilles=finance&priorites=p1,p2',
  '/api/adherences',
  '/api/adherences/parametrage',
  '/api/adherences/ordre',
  // Capacités métier : la carte, ses alertes, la fiche d'une capacité (hiérarchie et liens), une orpheline
  '/api/carte-capacites',
  '/api/objets/CAP-26',
  '/api/objets/CAP-12',
  '/api/objets/CAP-47',
  '/api/objets/CAP-26/historique',
  // Roadmap : la fenêtre par défaut, chaque année proposée, avec les non retenues (sans effet sans Budget) ; le paramétrage des portefeuilles (libellés des bandes) est lu plus haut
  '/api/roadmap/vues',
  '/api/roadmap/vues?annee=2026',
  '/api/roadmap/vues?annee=2027',
  '/api/roadmap/vues?annee=2028',
  '/api/roadmap/vues?annee=2029',
  '/api/roadmap/vues?annee=2027&nonRetenues=1',
  // Décisions : la liste, chaque filtre, l'attente des soumises, la fiche d'une décision (trace, tâches, inscription) et ses alertes
  '/api/objets?type=decision',
  '/api/objets?type=decision&statut=rejetee',
  '/api/objets?type=decision&typeDecision=arbitrage',
  '/api/objets?type=decision&portefeuille=finance',
  '/api/decisions-en-attente?groupe=enjeu',
  '/api/objets/DEC-018',
  '/api/objets/DEC-035',
  '/api/decisions/DEC-034/alertes',
]

describe('lectures des écrans Portefeuilles, Applications, Initiatives et Lots, Instances, Adhérences, Roadmap, Décisions', () => {
  it.each(LECTURES)('%s ne tombe pas dans le repli « non disponible »', async (url) => {
    const s = creerFauxServeur()
    const reponse = await s.fetcher(url).then(
      (corps) => ({ ok: true as const, corps }),
      (e: unknown) => ({ ok: false as const, e: e as { statusCode: number; data: { erreur: { code: string } } } }),
    )
    if (!reponse.ok) expect.fail(`${url} : ${reponse.e.statusCode} ${JSON.stringify(reponse.e.data)}`)
    expect(reponse.corps).toBeDefined()
  })

  it('une panne d’adaptateur n’est pas masquée en « non disponible » : seule une absence déclarée l’est', async () => {
    const s = creerFauxServeur()
    // Adaptateur délibérément absent (gabarits xlsx) : annoncé comme non disponible.
    // Écritures délibérément non simulées (rendu, schémas) : même réponse, par la liste explicite et non par une exception masquée.
    await expect(s.fetcher('/api/commandes/genererDossier', { method: 'POST', body: { initiative: 'INI-001', format: 'pptx' } })).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
    await expect(s.fetcher('/api/gabarits/collecte')).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
  })
})

describe('écran Instances : le jeu fictif montre des séances utiles, jouées par les vraies commandes', () => {
  type Echeances = { aujourdhui: string; jusquau: string; seances: { id: string; date: string; decisions: unknown[] }[] }
  it('plusieurs séances la semaine du jour de la maquette, dans le mois et dans les 30 jours, avec des décisions inscrites', async () => {
    const s = creerFauxServeur()
    const e = (await s.fetcher('/api/agenda/echeances')) as Echeances
    expect(e.aujourdhui).toBe('2026-11-29')
    expect(e.jusquau).toBe('2026-12-29')
    const semaine = e.seances.filter((x) => x.date >= '2026-11-30' && x.date <= '2026-12-04')
    expect(semaine.length).toBeGreaterThanOrEqual(4)
    expect(e.seances.length).toBeGreaterThanOrEqual(8)
    expect(e.seances.filter((x) => x.decisions.length > 0).length).toBeGreaterThanOrEqual(5)
    expect(e.seances.every((x) => x.date >= e.aujourdhui && x.date <= e.jusquau)).toBe(true)
    const agenda = (await s.fetcher('/api/agenda')) as { seances: { date: string; statut: string }[] }[]
    const novembre = agenda.flatMap((a) => a.seances).filter((x) => x.date.startsWith('2026-11'))
    expect(novembre.length).toBeGreaterThanOrEqual(4)
    expect(novembre.every((x) => x.statut === 'close')).toBe(true)
  })
})

describe('écran Capacités métier : la fiche donne la chaîne des capacités englobantes, la carte se rejoue par les vraies commandes', () => {
  type Fiche = { hierarchie: { ancetres: { id: string; titre: string }[]; enfants: { id: string }[]; orpheline: boolean } | null }
  type Carte = { zones: { quartiers: { ilots: { id: string; capacitesMetier: { id: string }[] }[] }[] }[]; orphelines?: { id: string }[] }
  const ecrire = (s: { fetcher: ReturnType<typeof creerFauxServeur>['fetcher'] }, nom: string, corps: unknown) => s.fetcher(`/api/commandes/${nom}`, { method: 'POST', body: corps })

  it('la chaîne d’ancêtres de « Ouvrir un espace client » vient du serveur, de la zone à l’îlot', async () => {
    const s = creerFauxServeur()
    const f = await s.fetcher<Fiche>('/api/objets/CAP-26')
    expect(f.hierarchie?.ancetres.map((a) => a.titre)).toEqual(['Frontaux et distribution', 'Distribution multicanale', 'Libre-service et espaces en ligne'])
    expect((await s.fetcher<Fiche>('/api/objets/CAP-47')).hierarchie).toMatchObject({ ancetres: [], orpheline: true })
    expect((await s.fetcher<Fiche>('/api/objets/CAP-26')).hierarchie?.orpheline).toBe(false)
  })

  it('supprime une capacité sans lien, refuse celle qui est encore référencée, rattache une orpheline', async () => {
    const s = creerFauxServeur()
    await expect(ecrire(s, 'supprimerCapacite', { id: 'CAP-25' })).rejects.toMatchObject({ statusCode: 409 })
    const nouvelle = (await ecrire(s, 'creerCapacite', { titre: 'Piloter la fidélité', niveau: 'capacite_metier', parent: 'CAP-11' })) as { id: string }
    expect((await s.fetcher<Fiche>(`/api/objets/${nouvelle.id}`)).hierarchie?.ancetres.map((a) => a.id)).toEqual(['CAP-01', 'CAP-04', 'CAP-11'])
    await ecrire(s, 'supprimerCapacite', { id: 'CAP-42' })
    const carte = await s.fetcher<Carte>('/api/carte-capacites')
    const metiers = carte.zones.flatMap((z) => z.quartiers.flatMap((q) => q.ilots.flatMap((i) => i.capacitesMetier.map((m) => m.id))))
    expect(metiers).not.toContain('CAP-42')
    await ecrire(s, 'rattacherCapacite', { id: 'CAP-47', parent: 'CAP-01' })
    const f = await s.fetcher<Fiche>('/api/objets/CAP-47')
    expect(f.hierarchie?.ancetres.map((a) => a.id)).toEqual(['CAP-01'])
    expect(f.hierarchie?.orpheline).toBe(false)
  })
})

describe('écran Roadmap : le jeu fictif montre de quoi remplir chaque vue, joué par les vraies commandes', () => {
  type Ligne = { initiative: string; portefeuille: string | null; debut: string; fin: string; horsFenetre: boolean; dependances: unknown; lots: { avantDemarrage: boolean; aLaSuite: boolean; equipe: string | null }[] }
  type Vue = {
    fenetre: { annee: number; annees: number[] }
    bandes: { genre: string; code: string | null; lignes: Ligne[] }[]
    aDater: { initiative: string; dateSouhaitee: string | null }[]
    metro: { liens: { etat: string; niveau: string | null }[] }
    capacitaire: { groupes: { portefeuille: string | null; capacite: number; equipes: { equipe: string; libelle: string; trimestres: { charge: number; capacite: number | null; pourcentage: number | null; niveau: string | null }[] }[] }[]; nonReconnues: { texte: string }[] }
  }
  it('les quatre portefeuilles, plusieurs années, des lots datés, enchaînés et avant démarrage, des dépendances tenues ou non, des initiatives à dater', async () => {
    const s = creerFauxServeur()
    // Extension Budget active dans la maquette : la Roadmap suit l'exercice 2027 (fenêtre de huit trimestres, bandes par portefeuille) et masque les initiatives
    // non retenues, que `nonRetenues=1` ramène pour retrouver tout le jeu.
    const v = (await s.fetcher('/api/roadmap/vues?nonRetenues=1')) as Vue
    const lignes = v.bandes.flatMap((b) => b.lignes)
    expect(v.bandes.map((b) => b.code)).toEqual(['digital', 'finance', 'data', 'socle'])
    expect(new Set(lignes.map((l) => l.portefeuille))).toEqual(new Set(['digital', 'finance', 'socle', 'data']))
    expect(new Set(lignes.flatMap((l) => [l.debut.slice(0, 4), l.fin.slice(0, 4)])).size).toBeGreaterThanOrEqual(4)
    expect(lignes.length).toBeGreaterThanOrEqual(10)
    const lots = lignes.flatMap((l) => l.lots)
    expect(lots.length).toBeGreaterThanOrEqual(15)
    expect(lots.some((l) => l.aLaSuite)).toBe(true)
    // Un lot daté avant le chantier avance le démarrage de l'initiative (règle du 18 décembre) : plus de lot « avant démarrage » issu de la saisie.
    expect(lots.some((l) => l.avantDemarrage)).toBe(false)
    expect(lignes.some((l) => l.debut === '2026-T4')).toBe(true)
    expect(lignes.some((l) => l.dependances !== null)).toBe(true)
    expect(new Set(v.metro.liens.map((l) => l.etat)).size).toBeGreaterThanOrEqual(2)
    expect(v.aDater.length).toBeGreaterThanOrEqual(3)
    expect(v.aDater.some((a) => a.dateSouhaitee !== null)).toBe(true)
    expect(v.capacitaire.groupes.flatMap((g) => g.equipes).length).toBeGreaterThanOrEqual(7)
    // Avec Budget, l'exercice remplace le choix d'année : fenêtre de huit trimestres sur 2027 et 2028, pas de liste d'années.
    expect(v.fenetre.annee).toBe(2027)
    expect(v.fenetre.annees).toEqual([])
  })

  it('une année hors bornes est refusée par la validation du vrai serveur', async () => {
    const s = creerFauxServeur()
    await expect(s.fetcher('/api/roadmap/vues?annee=1999')).rejects.toMatchObject({ statusCode: 400 })
  })
})

describe('écrans Équipes : le jeu fictif montre le registre, des équipes chargées et un ancien texte à rattacher, joué par les vraies commandes', () => {
  type Groupe = { portefeuille: string | null; capacite: number; equipes: { code: string; personnes: number }[] }
  type Equipes = { groupes: Groupe[]; nonReconnues: { texte: string; lots: number }[]; droits: { declarer: boolean; rattacher: boolean } }
  type Capa = { capacitaire: { groupes: { portefeuille: string | null; equipes: { equipe: string; trimestres: { niveau: string | null }[] }[] }[] } }

  it('une à trois équipes par portefeuille, deux transverses, la capacité d\'un portefeuille est la somme de ses équipes', async () => {
    const s = creerFauxServeur()
    const e = (await s.fetcher('/api/equipes')) as Equipes
    for (const g of e.groupes.filter((x) => x.portefeuille !== null)) {
      expect(g.equipes.length, String(g.portefeuille)).toBeGreaterThanOrEqual(1)
      expect(g.equipes.length).toBeLessThanOrEqual(3)
      expect(g.capacite).toBe(g.equipes.reduce((somme, x) => somme + x.personnes, 0))
    }
    expect(e.groupes.find((g) => g.portefeuille === null)?.equipes.map((x) => x.code).sort()).toEqual(['architecture', 'securite'])
    expect(e.droits).toEqual({ declarer: true, rattacher: true })
  })

  it('un ancien texte libre non reconnu attend son rattachement ; « Équipe Portail » des seeds est reconnue', async () => {
    const s = creerFauxServeur()
    const e = (await s.fetcher('/api/equipes')) as Equipes
    expect(e.nonReconnues.map((n) => n.texte)).toEqual(['Facturation'])
    await s.fetcher('/api/commandes/rattacherEquipe', { method: 'POST', body: { texte: 'Facturation', equipe: 'comptabilite' } })
    expect(((await s.fetcher('/api/equipes')) as Equipes).nonReconnues).toEqual([])
  })

  it('la Roadmap montre une équipe sous-occupée (orange) et une équipe en surcharge (rouge) dans la fenêtre par défaut', async () => {
    const s = creerFauxServeur()
    const v = (await s.fetcher('/api/roadmap/vues?nonRetenues=1')) as Capa
    const niveaux = v.capacitaire.groupes.flatMap((g) => g.equipes.map((x) => [x.equipe, x.trimestres.map((t) => t.niveau)] as const))
    expect(niveaux.find(([code]) => code === 'plateforme')?.[1]).toContain('orange') // sous-occupée : 25 %
    expect(niveaux.find(([code]) => code === 'data')?.[1]).toContain('normal') // 90 % : neutre, plus d'orange
    expect(niveaux.find(([code]) => code === 'data')?.[1]).not.toContain('rouge')
    expect(niveaux.find(([code]) => code === 'securite')?.[1]).toContain('rouge') // surcharge : 150 % (fenêtre de l'exercice 2027)
  })
})
