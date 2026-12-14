import { describe, expect, it } from 'vitest'
import { composerUseCases, simulerCommande } from '../src/index.ts'
import { monde, objets } from './outils.ts'

// UX-E18-F08, essai C2-a : la simulation générique sur trois commandes (modifierObjet, lierInitiative, ajouterLot).
const demarrer = async (roles: Parameters<typeof monde>[0] = ['architecte']) => {
  const m = monde(roles)
  await m.poser(objets.initiative(), objets.enjeu())
  return m
}

describe('simulation générique d’une commande', () => {
  it('modifierObjet : la différence montre le champ changé, et rien n’est écrit', async () => {
    const m = await demarrer()
    const r = await simulerCommande(m.deps as never, (cas) => cas.modifierObjet({ id: 'INI-001', champs: { titre: 'Portail refondu' } } as never))
    expect(r.resultat.ok).toBe(true)
    expect(r.differences).toHaveLength(1)
    expect(r.differences[0]).toMatchObject({ id: 'INI-001', type: 'initiative' })
    expect(r.differences[0]?.champs).toContain('titre')
    expect(r.differences[0]?.apres).toMatchObject({ titre: 'Portail refondu' })
    const reel = await m.depot.lire('INI-001' as never)
    expect(reel.ok && reel.valeur.titre).toBe('Portail distributeur')
    expect(await m.depot.versions('INI-001' as never)).toHaveLength(0)
  })

  it('lierInitiative : le lien apparaît dans la différence, le vrai objet est inchangé, l’index aussi', async () => {
    const m = await demarrer()
    const avant = await m.index.liensSortants('INI-001' as never)
    const r = await simulerCommande(m.deps as never, (cas) => cas.lierInitiative({ id: 'INI-001', action: 'ajouter', lien: { type: 'sert', cible: 'ENJ-02' } } as never))
    expect(r.resultat.ok).toBe(true)
    expect(r.differences[0]?.champs).toContain('liens')
    expect((await m.index.liensSortants('INI-001' as never))).toEqual(avant)
    const reel = await m.depot.lire('INI-001' as never)
    expect(reel.ok && (reel.valeur as { liens: unknown[] }).liens).toEqual([])
  })

  it('ajouterLot : le lot est dans la différence, le compteur avance, rien d’écrit', async () => {
    const m = await demarrer()
    const r = await simulerCommande(m.deps as never, (cas) => cas.ajouterLot({ initiative: 'INI-001', titre: 'Lot pilote' } as never))
    expect(r.resultat.ok).toBe(true)
    expect(r.differences[0]?.champs).toEqual(expect.arrayContaining(['lots', 'compteurLots']))
    const reel = await m.depot.lire('INI-001' as never)
    expect(reel.ok && (reel.valeur as { lots: unknown[] }).lots).toHaveLength(0)
  })

  it('les droits et les règles sont ceux de la vraie commande : un lecteur est refusé, aucune différence', async () => {
    const m = await demarrer(['lecteur'])
    const r = await simulerCommande(m.deps as never, (cas) => cas.modifierObjet({ id: 'INI-001', champs: { titre: 'X' } } as never))
    expect(r.resultat).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(r.differences).toEqual([])
  })

  it('la même simulation puis la vraie commande donnent le même objet (confirmation = rejeu réel)', async () => {
    const m = await demarrer()
    const simule = await simulerCommande(m.deps as never, (cas) => cas.modifierObjet({ id: 'INI-001', champs: { titre: 'Portail refondu' } } as never))
    const reel = await composerUseCases(m.deps as never).modifierObjet({ id: 'INI-001', champs: { titre: 'Portail refondu' } } as never)
    expect(reel.ok).toBe(true)
    const apresSimule = simule.differences[0]?.apres as { titre: string } | null
    expect(apresSimule?.titre).toBe('Portail refondu')
    const lu = await m.depot.lire('INI-001' as never)
    expect(lu.ok && lu.valeur.titre).toBe('Portail refondu')
  })

  it('une création : id attribué à blanc, objet absent du vrai dépôt', async () => {
    const m = await demarrer()
    const r = await simulerCommande(m.deps as never, (cas) => cas.creerInitiative({ titre: 'Nouvelle', categorie: 'evolution' } as never))
    expect(r.resultat.ok).toBe(true)
    const nouveau = r.differences.find((d) => d.avant === null)
    expect(nouveau).toBeDefined()
    expect(await m.depot.lister('initiative')).toHaveLength(1)
  })

  it('les effets hors dépôt sont neutralisés et notés : aucun fichier déposé, aucun réglage écrit', async () => {
    const m = await demarrer()
    const r = await simulerCommande(m.deps as never, (cas) => cas.joindreDocument({ id: 'INI-001', nom: 'note.pdf', contenu: new Uint8Array([1, 2, 3]) } as never))
    expect(r.resultat.ok).toBe(true)
    expect(r.effets).toContain('fichier')
    expect(await m.documents.lire('documents/INI-001/0001.pdf')).toBeUndefined()
    const avant = await m.parametrage.lireReglages()
    const c = await simulerCommande(m.deps as never, (cas) => cas.configurerNotifications({ ...avant, annuaire: [] } as never))
    expect(c.resultat.ok).toBe(true)
    expect(c.effets).toContain('parametrage')
    expect(await m.parametrage.lireReglages()).toEqual(avant)
  })
})
