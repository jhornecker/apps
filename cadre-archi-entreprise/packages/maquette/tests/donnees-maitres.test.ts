import { requeteDeCommande } from '../../api/src/chemins.ts'
import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Fetcher = ReturnType<typeof creerFauxServeur>['fetcher']
const ecrire = (s: { fetcher: Fetcher }, nom: string, corps: unknown) => {
  const r = requeteDeCommande(nom, corps)
  return s.fetcher(`/api${r.url}`, { method: r.methode, ...(r.corps === undefined ? {} : { body: r.corps }) })
}
type Maitre = { application: string | null; titre: string | null }
type Liste = {
  lignes: { id: string; titre: string; resume: string; domaine: string; statut: string; etat: string; maitres: Maitre[]; applications: number }[]
  total: number; max: number; domaines: string[]; gestes: { creer: { permis: boolean; raison: string | null } }
}
type Vue = { elements: { cle: string; nom: string; application: string | null; x: number | null }[]; relations: { de: string; vers: string; libelle: string }[]; revision: number; maitres: string[]; roles: (string | null)[] }
type Fiche = {
  id: string; titre: string; description: string; domaine: string; etat: string; maitres: Maitre[]; comptes: { cree: number; modifie: number; lit: number }; applications: number
  circulation: Vue; cible: Vue | null; gestes: { enregistrer: { permis: boolean } }
}

/** Données maîtres sur le faux serveur : les vrais use cases et routes (`/master-data…`), sur le jeu Distrinova rejoué par les vraies commandes. */
describe('faux serveur : données maîtres (UX-E23)', () => {
  it('la liste sert les huit données de la maquette, avec leurs domaines et un seul cas à plusieurs maîtres', async () => {
    const s = creerFauxServeur('architecte')
    const liste = await s.fetcher<Liste>('/api/master-data')
    expect(liste.lignes.map((l) => [l.id, l.titre, l.domaine])).toEqual([
      ['DM-01', 'Client', 'Ventes'], ['DM-02', 'Commande', 'Ventes'], ['DM-03', 'Produit', 'Ventes'], ['DM-04', 'Distributeur', 'Ventes'],
      ['DM-05', 'Facture', 'Finance'], ['DM-06', 'Contrat', 'Juridique'], ['DM-07', 'Utilisateur', 'Sécurité'], ['DM-08', 'Document', 'Support'],
    ])
    expect(liste.total).toBe(8)
    expect(liste.max).toBe(10)
    expect(liste.domaines).toEqual(['Finance', 'Juridique', 'Sécurité', 'Support', 'Ventes'])
    expect(liste.gestes.creer).toEqual({ permis: true, raison: null })
    expect(liste.lignes.filter((l) => l.etat === 'plusieurs').map((l) => l.titre)).toEqual(['Commande'])
    expect(liste.lignes.find((l) => l.titre === 'Commande')?.maitres.map((m) => m.application)).toEqual(['APP-001', 'APP-002'])
    expect(liste.lignes.find((l) => l.titre === 'Client')).toMatchObject({ resume: 'Entreprises clientes, tous canaux', etat: 'unique', applications: 6 })
    expect(liste.lignes.every((l) => l.maitres.every((m) => m.application !== null && /^APP-0(0[1-9]|10)$/.test(m.application)))).toBe(true)
  })
  it('la recherche porte sur le nom et le domaine, sans casse ni accents ; le statut retiree ne montre rien', async () => {
    const s = creerFauxServeur('architecte')
    expect((await s.fetcher<Liste>('/api/master-data?q=securite')).lignes.map((l) => l.titre)).toEqual(['Utilisateur'])
    expect((await s.fetcher<Liste>('/api/master-data?q=CLIENT')).lignes.map((l) => l.titre)).toEqual(['Client'])
    expect((await s.fetcher<Liste>('/api/master-data?statut=retiree')).lignes).toEqual([])
  })
  it('la fiche d\'une donnée sert le graphe, les rôles des flux, les maîtres et les comptes', async () => {
    const s = creerFauxServeur('architecte')
    const f = await s.fetcher<Fiche>('/api/master-data/DM-02')
    expect(f).toMatchObject({ titre: 'Commande', etat: 'plusieurs', comptes: { cree: 2, modifie: 1, lit: 3 }, applications: 6 })
    expect(f.maitres.map((m) => m.application)).toEqual(['APP-001', 'APP-002'])
    expect(f.circulation.maitres).toEqual(['app_001', 'app_002'])
    expect(f.circulation.elements).toHaveLength(7)
    expect(f.circulation.elements.every((e) => e.x !== null)).toBe(true)
    expect(f.circulation.roles).toEqual(['cree', 'cree', 'modifie', 'lit', 'lit', 'lit'])
    expect(f.cible).toBeNull()
    expect(f.gestes.enregistrer.permis).toBe(true)
    await expect(s.fetcher('/api/master-data/DM-99')).rejects.toMatchObject({ statusCode: 404 })
  })
  it('crée une donnée (graphe réduit à la boîte centrale), refuse un nom pris, puis le plafond de dix', async () => {
    const s = creerFauxServeur('architecte')
    const { id } = await ecrire(s, 'creerDonneeMaitre', { titre: 'Magasin', domaine: 'Ventes', resume: 'Points de vente' }) as { id: string }
    expect(id).toBe('DM-09')
    const f = await s.fetcher<Fiche>(`/api/master-data/${id}`)
    expect(f.circulation.elements.map((e) => e.cle)).toEqual(['donnee'])
    expect(f.etat).toBe('aucun')
    await expect(ecrire(s, 'creerDonneeMaitre', { titre: 'magasin', domaine: 'Ventes' })).rejects.toMatchObject({ statusCode: 409, data: { erreur: { code: 'titre_deja_pris' } } })
    await ecrire(s, 'creerDonneeMaitre', { titre: 'Fournisseur', domaine: 'Achats' })
    const pleine = await s.fetcher<Liste>('/api/master-data')
    expect(pleine.total).toBe(10)
    expect(pleine.gestes.creer).toEqual({ permis: false, raison: 'plafond' })
    await expect(ecrire(s, 'creerDonneeMaitre', { titre: 'Stock', domaine: 'Logistique' })).rejects.toMatchObject({ statusCode: 409, data: { erreur: { code: 'plafond_donnees_maitres' } } })
  })
  it('enregistre le graphe avec les cases maître, refuse la révision périmée (conflit de version) et relit', async () => {
    const s = creerFauxServeur('architecte')
    const avant = await s.fetcher<Fiche>('/api/master-data/DM-01')
    expect(avant.etat).toBe('unique')
    const contenu = { elements: avant.circulation.elements, relations: avant.circulation.relations }
    const r = await ecrire(s, 'enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: avant.circulation.revision, contenu, maitres: ['app_003', 'app_002'] }) as { revision: number }
    expect(r.revision).toBe(avant.circulation.revision + 1)
    const apres = await s.fetcher<Fiche>('/api/master-data/DM-01')
    expect(apres).toMatchObject({ etat: 'plusieurs', circulation: { revision: r.revision, maitres: ['app_003', 'app_002'] } })
    // Même révision lue qu'avant : quelqu'un a écrit entre-temps.
    await expect(ecrire(s, 'enregistrerCirculation', { id: 'DM-01', face: 'actuel', revision: avant.circulation.revision, contenu, maitres: [] }))
      .rejects.toMatchObject({ statusCode: 409, data: { erreur: { code: 'conflit_version' } } })
    // La cible s'enregistre par la même commande (révision 0 : elle n'existe pas encore), puis se retire.
    await ecrire(s, 'enregistrerCirculation', { id: 'DM-01', face: 'cible', revision: 0, contenu, maitres: [] })
    expect((await s.fetcher<Fiche>('/api/master-data/DM-01')).cible?.revision).toBe(1)
    await ecrire(s, 'retirerCibleCirculation', { id: 'DM-01' })
    expect((await s.fetcher<Fiche>('/api/master-data/DM-01')).cible).toBeNull()
  })
  it('une case maître sur une boîte absente est refusée ; sans rôle d\'architecte, rien ne s\'écrit', async () => {
    const s = creerFauxServeur('architecte')
    const f = await s.fetcher<Fiche>('/api/master-data/DM-03')
    const contenu = { elements: f.circulation.elements, relations: f.circulation.relations }
    await expect(ecrire(s, 'enregistrerCirculation', { id: 'DM-03', face: 'actuel', revision: f.circulation.revision, contenu, maitres: ['app_404'] })).rejects.toMatchObject({ statusCode: 400, data: { erreur: { detail: 'maitre_inconnu' } } })
    const lecteur = creerFauxServeur('lecteur')
    const l = await lecteur.fetcher<Liste>('/api/master-data')
    expect(l.gestes.creer.permis).toBe(false)
    await expect(ecrire(lecteur, 'creerDonneeMaitre', { titre: 'Magasin', domaine: 'Ventes' })).rejects.toMatchObject({ statusCode: 403 })
  })
  it('la structure de chaque donnée est servie, références par ID, « référencée par » calculé ; l\'enregistrement passe par la vraie commande', async () => {
    const s = creerFauxServeur('architecte')
    type Structure = { revision: number; attributs: string[]; valueObjects: { cle: string; nom: string }[]; references: { id: string; titre: string | null; statut: string | null }[]; referenceePar: { id: string; titre: string }[] }
    const client = await s.fetcher<{ structure: Structure; gestes: { enregistrerStructure: { permis: boolean } } }>('/api/master-data/DM-01')
    expect(client.structure).toMatchObject({ revision: 1, referenceePar: expect.arrayContaining([{ id: 'DM-02', titre: 'Commande', statut: 'active' }]) })
    expect(client.structure.valueObjects.map((v) => v.nom)).toEqual(['Identité', 'Adresse', 'Contact', 'Consentement'])
    expect(client.structure.references.map((r) => [r.id, r.titre])).toEqual([['DM-02', 'Commande'], ['DM-06', 'Contrat']])
    expect(client.gestes.enregistrerStructure.permis).toBe(true)
    await ecrire(s, 'enregistrerStructure', { id: 'DM-03', revision: 1, attributs: ['Référence (clé)'], valueObjects: [], references: ['DM-01'] })
    const produit = await s.fetcher<{ structure: Structure }>('/api/master-data/DM-03')
    expect(produit.structure).toMatchObject({ revision: 2, valueObjects: [], references: [{ id: 'DM-01', titre: 'Client' }] })
    const liste = await s.fetcher<{ lignes: { id: string; valueObjects: number }[] }>('/api/master-data')
    expect(liste.lignes.find((l) => l.id === 'DM-01')?.valueObjects).toBe(4)
  })
})
