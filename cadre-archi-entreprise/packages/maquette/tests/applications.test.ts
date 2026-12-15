import { describe, expect, it } from 'vitest'
import { creerFauxServeur } from '../src/serveur.ts'

type Fetcher = ReturnType<typeof creerFauxServeur>['fetcher']
const ecrire = (s: { fetcher: Fetcher }, nom: string, corps: unknown) => s.fetcher(`/api/commandes/${nom}`, { method: 'POST', body: corps })

describe('faux serveur : écran Applications', () => {
  it('rend la carte TIME, la liste et la fiche d’une application du jeu fictif', async () => {
    const s = creerFauxServeur()
    const carte = await s.fetcher<{ compteurs: { applications: number }; points: { application: string }[] }>('/api/notation/carte-time')
    expect(carte.compteurs.applications).toBeGreaterThanOrEqual(9)
    const liste = await s.fetcher<{ id: string }[]>('/api/objets?type=application')
    expect(liste).toHaveLength(10)
    const fiche = await s.fetcher<{ objet: { id: string; version: string }; modifiable: string[]; sortants: { lien: { type: string } }[] }>('/api/objets/APP-001')
    expect(fiche.objet.id).toBe('APP-001')
    expect(fiche.modifiable).toContain('titre')
    expect(fiche.sortants.some((x) => x.lien.type === 'sert')).toBe(true)
  })

  it('chaque onglet a de quoi s’afficher : notation, adéquation technique, commentaires, documents, historique', async () => {
    const s = creerFauxServeur()
    const notation = await s.fetcher<{ notation: { criteres: { dette: { valeur: string } | null } } }>('/api/applications/APP-001/notation/onglet')
    expect(notation.notation.criteres.dette?.valeur).toBe('forte')
    const technique = await s.fetcher<{ graphe: { valide: boolean; graphe: { elements: unknown[]; valideLe: string | null } }; conformite: { comptes: { nonConforme: number } } }>('/api/applications/APP-002/adequation/technique')
    expect(technique.graphe.graphe.elements).toHaveLength(6)
    expect(technique.graphe.valide).toBe(true)
    expect(technique.conformite.comptes.nonConforme).toBe(1)
    const fiche = await s.fetcher<{ objet: { commentaires: unknown[]; piecesJointes: { chemin: string }[] } }>('/api/objets/APP-001')
    expect(fiche.objet.commentaires).toHaveLength(1)
    expect(fiche.objet.piecesJointes).toHaveLength(1)
    expect((await s.fetcher<{ entrees: unknown[] }>('/api/objets/APP-001/historique')).entrees.length).toBeGreaterThan(2)
  })

  it('modifie un champ, note, commente et joint un document (vraies règles du back)', async () => {
    const s = creerFauxServeur()
    await ecrire(s, 'mettreAJourApplication', { id: 'APP-003', version: '5.0' })
    expect((await s.fetcher<{ objet: { version: string } }>('/api/objets/APP-003')).objet.version).toBe('5.0')
    await expect(ecrire(s, 'mettreAJourApplication', { id: 'APP-003', santeTechnique: 2 })).rejects.toMatchObject({ statusCode: 400, data: { erreur: { detail: 'modifier_par_retenir_notes' } } })
    await expect(ecrire(s, 'renseignerCriteres', { id: 'APP-003', criteres: { dette: 'enorme' } })).rejects.toMatchObject({ statusCode: 400 })
    await ecrire(s, 'ajouterCommentaire', { id: 'APP-003', texte: 'Un commentaire' })
    expect((await s.fetcher<{ objet: { commentaires: unknown[] } }>('/api/objets/APP-003')).objet.commentaires).toHaveLength(1)
    await ecrire(s, 'joindreDocument', { id: 'APP-003', nom: 'note.md', contenuBase64: btoa('# note') })
    const { objet } = await s.fetcher<{ objet: { piecesJointes: { chemin: string }[] } }>('/api/objets/APP-003')
    const r = await s.brut(`/api/objets/APP-003/documents?chemin=${encodeURIComponent(objet.piecesJointes[0]?.chemin ?? '')}`)
    expect(r.status).toBe(200)
    expect(new TextDecoder().decode(await r.arrayBuffer())).toBe('# note')
    await expect(ecrire(s, 'joindreDocument', { id: 'APP-003', nom: 'virus.exe', contenuBase64: btoa('x') })).rejects.toMatchObject({ statusCode: 400, data: { erreur: { code: 'piece_jointe_refusee' } } })
  })

  it('ajoute et retire un lien, change le statut, refuse une transition interdite', async () => {
    const s = creerFauxServeur()
    await ecrire(s, 'gererLien', { id: 'APP-005', action: 'ajouter', lien: { type: 'utilise', cible: 'TEC-002', versions: ['15'] } })
    expect((await s.fetcher<{ sortants: { lien: { cible?: string } }[] }>('/api/objets/APP-005')).sortants.some((x) => x.lien.cible === 'TEC-002')).toBe(true)
    await ecrire(s, 'gererLien', { id: 'APP-005', action: 'retirer', lien: { type: 'utilise', cible: 'TEC-002' } })
    expect((await s.fetcher<{ sortants: { lien: { cible?: string } }[] }>('/api/objets/APP-005')).sortants.some((x) => x.lien.cible === 'TEC-002')).toBe(false)
    await ecrire(s, 'changerStatut', { id: 'APP-005', vers: 'a_decommissionner' })
    await expect(ecrire(s, 'changerStatut', { id: 'APP-005', vers: 'cible' })).rejects.toMatchObject({ statusCode: 400, data: { erreur: { detail: 'statut_non_direct' } } })
  })

  it('une commande dont l’adaptateur manque au navigateur répond « non disponible en maquette »', async () => {
    const s = creerFauxServeur()
    await expect(ecrire(s, 'exporterNotationParc', {})).rejects.toMatchObject({ statusCode: 404, data: { erreur: { code: 'maquette_non_disponible' } } })
  })

  it('réinitialiser remet le jeu d’origine', async () => {
    const s = creerFauxServeur()
    await ecrire(s, 'mettreAJourApplication', { id: 'APP-003', titre: 'Autre titre' })
    s.reinitialiser()
    expect((await s.fetcher<{ objet: { titre: string } }>('/api/objets/APP-003')).objet.titre).not.toBe('Autre titre')
  })
})
