import { describe, expect, it } from 'vitest'
import flashTextes from '../../front/app/locales/fr/flash.json' with { type: 'json' }
import { creerFauxServeur } from '../src/serveur.ts'
import type { BlocFlash as Bloc, FlashProfil } from '@cadre/domaine'

// Un seul faux serveur pour les lectures du fichier : sa création coûte environ une seconde, et ces lectures ne changent que le rôle courant.
let serveurPartage: ReturnType<typeof creerFauxServeur> | undefined
const lire = async (role: string, profil?: string): Promise<FlashProfil> => {
  const s = (serveurPartage ??= creerFauxServeur())
  s.definirRole(role)
  return s.fetcher<FlashProfil>(`/api/flash-profil${profil === undefined ? '' : `?profil=${profil}`}`)
}
const lignesDe = (b: Bloc): unknown[] => b.lignes
const texte = (chemin: string): unknown => chemin.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], flashTextes)

describe('Flash par profil (vrai serveur de l\'API sur le jeu fictif)', () => {
  it('chaque rôle du serveur donne son profil, avec quatre tuiles et des blocs', async () => {
    // Dans le jeu fictif, la personne du rôle lecteur (k.leroy) a déclaré la direction « Direction commerciale » : son profil est celui du directeur (`perimetres.yaml`).
    const attendu: Record<string, string> = { architecte: 'architecte', decideur: 'gouvernance_dsi', porteur: 'manager_portfolio', lecteur: 'directeur_hors_dsi' }
    for (const [role, profil] of Object.entries(attendu)) {
      const f = await lire(role)
      expect(f.profil).toBe(profil)
      expect(f.tuiles).toHaveLength(4)
      expect(f.blocs.length).toBeGreaterThanOrEqual(4)
    }
  })

  it('la lectrice sans périmètre (e.moreau) est choisie comme personne et donne le profil de lecteur transverse', async () => {
    const s = creerFauxServeur()
    s.definirPersonne('e.moreau')
    expect(s.roleCourant()).toBe('lecteur')
    expect(await s.fetcher('/api/moi')).toEqual({ id: expect.any(String), roles: ['lecteur'] })
    const f = await s.fetcher<FlashProfil>('/api/flash-profil')
    expect(f).toMatchObject({ profil: 'lecteur_transverse', lectureSeule: true, perimetre: { type: 'si', libelle: '' } })
    s.definirPersonne('inconnu')
    expect(s.personneCourante()).toBe('e.moreau')
  })

  it('le profil vient seulement des rôles de la session : un paramètre `profil` est ignoré', async () => {
    for (const demande of ['directeur_hors_dsi', 'architecte', 'gouvernance_dsi']) {
      expect((await lire('lecteur', demande)).profil).toBe('directeur_hors_dsi')
      expect((await lire('porteur', demande)).profil).toBe('manager_portfolio')
      expect((await lire('architecte', demande)).profil).toBe('architecte')
    }
    expect((await lire('lecteur', 'gouvernance_dsi')).lectureSeule).toBe(true)
  }, 60_000) // garde-fou : 10 lectures complètes du Flash coûtaient 26 à 29 s en CI avant le partage du faux serveur

  it('lecture seule : lecteur et directeur n’ont aucun geste d’action, seulement « consulter » ou un lien de navigation', async () => {
    for (const f of [await lire('lecteur')]) {
      expect(f.lectureSeule).toBe(true)
      const actions = ['arbitrer', 'qualifier', 'poursuivre', 'donner_avis', 'ordre_du_jour']
      const liens = [
        ...f.tuiles.map((t) => t.lien),
        ...f.blocs.map((b) => b.lien),
        ...f.blocs.flatMap((b) => (b.type === 'barres' ? b.lignes.map((l) => l.lien) : (lignesDe(b) as { lien: { cle: string } }[]).map((l) => l.lien))),
      ]
      expect(liens.filter((l) => l !== null && actions.includes(l.cle))).toEqual([])
    }
    expect((await lire('architecte')).lectureSeule).toBe(false)
  })

  it('le budget engagé est la synthèse budgétaire unique du serveur (le même chiffre que le bandeau de l\'arbitrage)', async () => {
    const s = creerFauxServeur()
    const synthese = await s.fetcher<{ budget: { arbitre: number; disponible: number | null } }>('/api/budget/exercices/EXE-2027/syntheses-campagnes')
    const tuile = (await lire('architecte')).tuiles.find((t) => t.code === 'budget_engage')
    expect(tuile?.valeur).toBe(synthese.budget.arbitre)
    expect(tuile?.sur).toBe(synthese.budget.disponible ?? undefined)
  })

  it('la couverture des gaps est servie en pourcentage, calculé côté serveur depuis `GET /flash`', async () => {
    // La tuile est celle du lecteur transverse : la personne du rôle lecteur n'a alors plus de direction déclarée.
    const s = creerFauxServeur()
    s.definirRole('architecte')
    await s.fetcher('/api/parametrage/perimetres/k.leroy', { method: 'PUT', body: { portefeuilles: [], directions: [] } })
    s.definirRole('lecteur')
    const { indicateurs } = await s.fetcher<{ indicateurs: { couvertureGaps: { couverts: number; total: number } } }>('/api/flash')
    const flash = await s.fetcher<FlashProfil>('/api/flash-profil')
    expect(flash.profil).toBe('lecteur_transverse')
    const tuile = flash.tuiles.find((t) => t.code === 'couverture_gaps')
    const { couverts, total } = indicateurs.couvertureGaps
    expect(tuile?.format).toBe('pourcentage')
    expect(tuile?.valeur).toBe(total === 0 ? 0 : Math.round((couverts / total) * 100))
  })

  it('le périmètre vient de parametrage/perimetres.yaml ; plus rien n’est simulé', async () => {
    const attendu: Record<string, unknown> = {
      architecte: { type: 'si', libelle: '' }, decideur: { type: 'si', libelle: '' },
      porteur: { type: 'portefeuille', libelle: 'Digital' }, lecteur: { type: 'direction', libelle: 'Direction commerciale' },
    }
    for (const [role, perimetre] of Object.entries(attendu)) {
      const f = await lire(role)
      expect(f.perimetre, role).toEqual(perimetre)
      expect(f.simule, role).toEqual([])
    }
  })

  it('la visite se note par POST /flash-profil/visite (tout rôle), le GET n\'écrit rien ; la dernière visite reste celle d\'avant (premier passage : J − 7)', async () => {
    const s = creerFauxServeur()
    for (const role of ['architecte', 'decideur', 'porteur', 'lecteur']) {
      s.definirRole(role)
      const avant = await s.fetcher<FlashProfil>('/api/flash-profil')
      expect(await s.fetcher<{ jour: string }>('/api/flash-profil/visite', { method: 'POST', body: {} }), role).toEqual({ jour: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) as unknown })
      await s.fetcher('/api/flash-profil/visite', { method: 'POST', body: {} })
      expect((await s.fetcher<FlashProfil>('/api/flash-profil')).derniereVisite, role).toBe(avant.derniereVisite)
    }
    await expect(s.fetcher('/api/flash-profil/visite', { method: 'POST', body: { jour: '2020-01-01' } })).rejects.toMatchObject({ statusCode: 400 })
  })

  it('directeur : les initiatives dont le sponsor est sa direction (égalité sans casse ni accents), les applications touchées par elles', async () => {
    const s = creerFauxServeur()
    s.definirRole('architecte')
    const toutes = await s.fetcher<{ id: string; statut: string; extrait: { sponsor?: string } }[]>('/api/objets?type=initiative')
    const siennes = toutes.filter((i) => i.extrait.sponsor === 'Direction commerciale' && !['cloturee', 'abandonnee'].includes(i.statut))
    expect(siennes.map((i) => i.id).sort()).toEqual(['INI-001', 'INI-006', 'INI-008'])
    expect(siennes.length).toBeLessThan(toutes.length)
    const f = await lire('lecteur')
    expect(f.profil).toBe('directeur_hors_dsi')
    expect(f.tuiles.find((t) => t.code === 'initiatives_direction')?.valeur).toBe(siennes.length)
    expect(f.blocs.find((b) => b.code === 'mes_initiatives')?.lignes.map((l) => (l as { id: string }).id).sort()).toEqual(siennes.map((i) => i.id).sort())
  })

  it('manager : initiatives, échéances, budget et signal des équipes du portefeuille Digital seulement', async () => {
    const s = creerFauxServeur()
    s.definirRole('architecte')
    const toutes = await s.fetcher<{ id: string; statut: string; extrait: { portefeuille?: string } }[]>('/api/objets?type=initiative')
    const aQualifier = toutes.filter((i) => i.extrait.portefeuille === 'digital' && i.statut === 'brouillon').length
    const f = await lire('porteur')
    expect(f.profil).toBe('manager_portfolio')
    expect(f.tuiles.find((t) => t.code === 'initiatives_a_qualifier')?.valeur).toBe(aQualifier)
    const budget = f.blocs.find((b) => b.code === 'budget_portefeuille')
    expect(budget?.type === 'barres' ? budget.lignes.map((l) => l.libelle) : null).toEqual(['Digital'])
    const signal = f.blocs.find((b) => b.code === 'signal_equipes')
    expect(signal?.type === 'liste' ? signal.lignes.length : -1).toBeGreaterThanOrEqual(0)
    const tous = (await lire('architecte')).tuiles.find((t) => t.code === 'budget_engage')
    expect(tous?.valeur ?? 0).toBeGreaterThanOrEqual(f.tuiles.find((t) => t.code === 'budget_engage')?.valeur ?? 0)
  })

  it('les périmètres se lisent et se définissent par l\'architecte seulement, et le Flash suit', async () => {
    const s = creerFauxServeur()
    s.definirRole('lecteur')
    await expect(s.fetcher('/api/parametrage/perimetres')).rejects.toMatchObject({ statusCode: 403 })
    s.definirRole('architecte')
    const avant = await s.fetcher<{ utilisateurs: { id: string }[]; erreur: string | null }>('/api/parametrage/perimetres')
    expect(avant.utilisateurs.map((u) => u.id).sort()).toEqual(['k.leroy', 'm.martin'])
    // La personne du rôle lecteur n'a plus de direction : lecteur transverse, périmètre SI.
    await s.fetcher('/api/parametrage/perimetres/k.leroy', { method: 'PUT', body: { portefeuilles: [], directions: [] } })
    s.definirRole('lecteur')
    const f = await s.fetcher<FlashProfil>('/api/flash-profil')
    expect(f).toMatchObject({ profil: 'lecteur_transverse', perimetre: { type: 'si', libelle: '' } })
  })

  it('tout code émis a son texte dans locales/fr/flash.json (profil, tuile, précision, lien, bloc, vide, pastille, segment, instance)', async () => {
    const manquants: string[] = []
    const verifier = (chemin: string): void => {
      if (typeof texte(chemin) !== 'string') manquants.push(chemin)
    }
    for (const f of [await lire('architecte'), await lire('decideur'), await lire('porteur'), await lire('lecteur')]) {
      verifier(`profil.${f.profil}`)
      for (const t of f.tuiles) {
        verifier(`tuile.${t.code}`)
        verifier(`lien.${t.lien.cle}`)
        if (t.precision) verifier(`precision.${t.precision.code}`)
      }
      for (const b of f.blocs) {
        verifier(`bloc.${b.code}`)
        if (b.type !== 'dette' && b.type !== 'barres') verifier(`vide.${b.code}`)
        if (b.lien) verifier(`lien.${b.lien.cle}`)
        if (b.type === 'echeances') for (const l of b.lignes) { verifier(`instance.${l.instance}`); verifier(`pastille.${l.preparer.code}`); verifier(`lien.${l.lien.cle}`) }
        if (b.type === 'barres') for (const l of b.lignes) { for (const sg of l.segments) verifier(`segment.${sg.code}`); if (l.lien) verifier(`lien.${l.lien.cle}`); if (b.code === 'qualification') verifier(`objet.${l.libelle}`) }
        if (b.type === 'liste' || b.type === 'dette') for (const l of b.lignes) { verifier(`lien.${l.lien.cle}`); if (l.pastille && !l.pastille.code.startsWith('statut:')) verifier(`pastille.${l.pastille.code}`) }
      }
    }
    expect([...new Set(manquants)]).toEqual([])
  })

  it('D1 : les échéances à 7 jours du Flash sont les séances des Instances dans la même fenêtre (même règle de statut)', async () => {
    const s = creerFauxServeur()
    s.definirRole('architecte')
    const ech = await s.fetcher<{ aujourdhui: string; seances: { id: string; date: string }[] }>('/api/agenda/echeances')
    const limite = new Date(Date.parse(`${ech.aujourdhui}T00:00:00Z`) + 7 * 86_400_000).toISOString().slice(0, 10)
    const attendues = ech.seances.filter((x) => x.date <= limite).length
    const f = await s.fetcher<FlashProfil>('/api/flash-profil')
    const bloc = f.blocs.find((b) => b.type === 'echeances')
    expect(bloc === undefined ? 0 : bloc.lignes.length).toBe(attendues)
  })

  it('B1 : « qualifiée » est la même définition au Flash et sur la carte TIME', async () => {
    const s = creerFauxServeur()
    s.definirRole('architecte')
    const m = await s.fetcher<{ quadrants: Record<string, { etat: string }[]>; nonClassees: { etat: string }[] }>('/api/matrice-time')
    const points = [...Object.values(m.quadrants).flat(), ...m.nonClassees]
    const f = await s.fetcher<FlashProfil>('/api/flash-profil')
    const tuile = f.tuiles.find((t) => t.code === 'applications_a_qualifier')
    expect(tuile?.valeur).toBe(points.filter((p) => p.etat === 'a_qualifier').length)
    expect(tuile?.precision).toMatchObject({ n: points.filter((p) => p.etat === 'en_cours').length })
  })
})
