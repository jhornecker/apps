import { describe, expect, it } from 'vitest'
import type { Role } from '@cadre/domaine'
import { composerUseCases, DepotReactionsIdeesMemoire, IdentiteMemoire, ParametragePerimetresMemoire, ParametragePortefeuillesMemoire } from '../src/index.ts'
import { monde, objets } from './outils.ts'

/** Un monde d'idéation : enjeux, portefeuilles, périmètre de m.martin (porteur de `commerce`), et un accès par personne (même dépôt, même index, mêmes réactions). */
const mondeIdees = async () => {
  const m = monde(['architecte'])
  await m.poser(objets.enjeu({ id: 'ENJ-02', titre: 'Excellence opérationnelle' }), objets.enjeu({ id: 'ENJ-03', titre: 'Satisfaction client' }), objets.enjeu({ id: 'ENJ-04', titre: 'Ancien enjeu', statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }))
  const reactions = new DepotReactionsIdeesMemoire()
  const portefeuilles = new ParametragePortefeuillesMemoire({ portefeuilles: [{ code: 'commerce', libelle: 'Commerce' }, { code: 'supply', libelle: 'Supply chain' }], origines: [] })
  const perimetres = new ParametragePerimetresMemoire({ utilisateurs: [{ id: 'm.martin', portefeuilles: ['commerce'], directions: [] }] })
  const cas = (id: string, ...roles: Role[]) => composerUseCases({ ...m.deps, reactions, portefeuilles, perimetres, identite: IdentiteMemoire.avecRoles(id, ...roles) })
  m.parametrage.ecrireReglages({ domaineMail: 'exemple.fr', annuaire: [] } as never)
  return { ...m, reactions, cas }
}

const ok = <T>(r: { ok: true; valeur: T } | { ok: false; erreur: unknown }): T => {
  if (!r.ok) throw new Error(`refus inattendu : ${JSON.stringify(r.erreur)}`)
  return r.valeur
}

describe('deposerIdee', () => {
  it('seul le titre est obligatoire, le demandeur est la session, même sans rôle', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Prévenir les ruptures' }))
    expect(id).toBe('IDE-001')
    const fiche = ok(await w.cas('c.lefevre').lireIdee({ id }))
    expect(fiche.idee).toMatchObject({ statut: 'a_l_etude', demandeur: 'c.lefevre', corps: '', gains: null, enjeux: [], votes: 0 })
    expect(await w.cas('c.lefevre').deposerIdee({ titre: 'ab' })).toMatchObject({ ok: false })
  })

  it('les enjeux visés existent et ne sont pas abandonnés ; 5 au plus', async () => {
    const w = await mondeIdees()
    const lecteur = w.cas('c.lefevre')
    const bon = ok(await lecteur.deposerIdee({ titre: 'Avec enjeux', enjeux: ['ENJ-02' as never, 'ENJ-03' as never] }))
    expect(ok(await lecteur.lireIdee({ id: bon.id })).idee.enjeux.map((e) => e.titre)).toEqual(['Excellence opérationnelle', 'Satisfaction client'])
    expect(await lecteur.deposerIdee({ titre: 'Enjeu abandonné', enjeux: ['ENJ-04' as never] })).toMatchObject({ ok: false, erreur: { detail: 'enjeu_invalide' } })
    expect(await lecteur.deposerIdee({ titre: 'Enjeu inconnu', enjeux: ['ENJ-99' as never] })).toMatchObject({ ok: false, erreur: { detail: 'enjeu_invalide' } })
  })

  it('10 dépôts par personne et par jour au plus', async () => {
    const w = await mondeIdees()
    for (let i = 0; i < 10; i += 1) ok(await w.cas('c.lefevre').deposerIdee({ titre: `Idée numéro ${String(i)}` }))
    expect(await w.cas('c.lefevre').deposerIdee({ titre: 'La onzième' })).toMatchObject({ ok: false, erreur: { detail: 'trop_d_idees' } })
    expect(await w.cas('m.pinel').deposerIdee({ titre: 'Un autre jour' })).toMatchObject({ ok: true })
  })

  it('le visuel est une image de 2 Mo au plus, déposée et relue', async () => {
    const w = await mondeIdees()
    const c = w.cas('c.lefevre')
    expect(await c.deposerIdee({ titre: 'Visuel pdf', visuel: { nom: 'a.pdf', contenu: new Uint8Array([1]) } })).toMatchObject({ ok: false, erreur: { raison: 'type' } })
    expect(await c.deposerIdee({ titre: 'Visuel gros', visuel: { nom: 'a.png', contenu: new Uint8Array(2 * 1024 * 1024 + 1) } })).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    const { id } = ok(await c.deposerIdee({ titre: 'Visuel ok', visuel: { nom: 'a.png', contenu: new Uint8Array([1, 2, 3]) } }))
    const { idee } = ok(await c.lireIdee({ id }))
    expect(idee.visuel).toMatch(/^documents\/IDE-001\/.+\.png$/)
    expect(ok(await c.lireDocumentIdee({ id, chemin: idee.visuel ?? '' })).contenu).toEqual(new Uint8Array([1, 2, 3]))
    expect(await c.lireDocumentIdee({ id, chemin: 'documents/IDE-001/autre.png' })).toMatchObject({ ok: false })
  })
})

describe('modifierIdee et joindreDocumentIdee', () => {
  it('le demandeur et l’architecte modifient une idée à l’étude, pas un autre métier', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Titre de départ' }))
    expect(await w.cas('m.pinel', 'lecteur').modifierIdee({ id, titre: 'Pris par un autre' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    ok(await w.cas('c.lefevre').modifierIdee({ id, titre: 'Titre corrigé', corps: 'Une phrase. Une autre.', gains: { texte: 'Moins de files', montantAnnuel: 120000 }, portefeuille: 'commerce' }))
    ok(await w.cas('a.durand', 'architecte').modifierIdee({ id, enjeux: ['ENJ-02' as never] }))
    const { idee } = ok(await w.cas('c.lefevre').lireIdee({ id }))
    expect(idee).toMatchObject({ titre: 'Titre corrigé', gains: { montantAnnuel: 120000 }, portefeuille: 'commerce' })
    expect(idee.enjeux).toHaveLength(1)
  })

  it('refuse une idée qui n’est plus à l’étude (RG-IDE-23)', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Bientôt écartée' }))
    ok(await w.cas('a.durand', 'architecte').ecarterIdee({ id, motif: 'trop_flou' }))
    expect(await w.cas('c.lefevre').modifierIdee({ id, titre: 'Trop tard' })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(await w.cas('c.lefevre').joindreDocumentIdee({ id, nom: 'a.pdf', contenu: new Uint8Array([1]) })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
  })

  it('joint un document aux contrôles des pièces jointes', async () => {
    const w = await mondeIdees()
    const c = w.cas('c.lefevre')
    const { id } = ok(await c.deposerIdee({ titre: 'Avec document' }))
    expect(await c.joindreDocumentIdee({ id, nom: 'virus.exe', contenu: new Uint8Array([1]) })).toMatchObject({ ok: false, erreur: { raison: 'type' } })
    ok(await c.joindreDocumentIdee({ id, nom: 'note-ruptures.pdf', contenu: new Uint8Array([1]) }))
    expect(ok(await c.lireIdee({ id })).idee.documents).toMatchObject([{ nom: 'note-ruptures.pdf', type: 'application/pdf' }])
  })
})

describe('listerIdees et lireIdee', () => {
  it('liste par statut avec compteurs, tri par votes, filtres et « vous avez voté »', async () => {
    const w = await mondeIdees()
    const a = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Première idée', enjeux: ['ENJ-02' as never], portefeuille: 'commerce' })).id
    const b = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Deuxième idée', portefeuille: 'supply' })).id
    ok(await w.cas('m.pinel').soutenirIdee({ id: b }))
    ok(await w.cas('s.benali').soutenirIdee({ id: b }))
    ok(await w.cas('m.pinel').soutenirIdee({ id: a }))
    const liste = ok(await w.cas('m.pinel').listerIdees())
    expect(liste.lignes.map((l) => [l.id, l.votes, l.aVote])).toEqual([[b, 2, true], [a, 1, true]])
    expect(liste.compteurs).toEqual({ a_l_etude: 2, incorporee: 0, ecartee: 0, archivee: 0 })
    expect(ok(await w.cas('m.pinel').listerIdees({ portefeuille: 'commerce' })).lignes.map((l) => l.id)).toEqual([a])
    expect(ok(await w.cas('m.pinel').listerIdees({ enjeu: 'ENJ-02' })).lignes.map((l) => l.id)).toEqual([a])
    expect(ok(await w.cas('m.pinel').listerIdees({ recherche: 'DEUXIEME' })).lignes.map((l) => l.id)).toEqual([b])
    expect(ok(await w.cas('m.pinel').listerIdees({ tri: 'recentes' })).lignes).toHaveLength(2)
    expect(ok(await w.cas('c.lefevre').listerIdees())).toMatchObject({ matchs: 0 })
  })

  it('une fiche ne renvoie jamais la liste des votants', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée soutenue' }))
    ok(await w.cas('m.pinel').soutenirIdee({ id }))
    expect(JSON.stringify(ok(await w.cas('c.lefevre').lireIdee({ id })))).not.toContain('m.pinel')
    expect(JSON.stringify(ok(await w.cas('c.lefevre').listerIdees()))).not.toContain('m.pinel')
  })

  it('enjeuxPourIdees ne rend que ID, titre et niveau des enjeux non abandonnés', async () => {
    const w = await mondeIdees()
    expect(ok(await w.cas('c.lefevre').enjeuxPourIdees())).toEqual([
      { id: 'ENJ-02', titre: 'Excellence opérationnelle', niveau: 'operationnel' }, { id: 'ENJ-03', titre: 'Satisfaction client', niveau: 'operationnel' },
    ])
  })
})

describe('soutenirIdee, commenterIdee et passerIdee', () => {
  it('le soutien bascule (double appel = retrait), sans créer de version de fiche (RG-IDE-21, RG-IDE-41)', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée à soutenir' }))
    const versionsAvant = (await w.depot.versions(id)).length
    expect(ok(await w.cas('m.pinel').soutenirIdee({ id }))).toEqual({ votes: 1, aVote: true })
    expect(ok(await w.cas('m.pinel').soutenirIdee({ id }))).toEqual({ votes: 0, aVote: false })
    ok(await w.cas('m.pinel').soutenirIdee({ id }))
    expect((await w.depot.versions(id)).length).toBe(versionsAvant)
    expect(await w.cas('m.pinel').soutenirIdee({ id: 'IDE-099' as never })).toMatchObject({ ok: false })
  })

  it('commenter pose le badge du rôle ; fermé hors « à l’étude »', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée à commenter' }))
    expect(ok(await w.cas('m.pinel').commenterIdee({ id, texte: 'Bonne idée' })).role).toBeUndefined()
    expect(ok(await w.cas('a.durand', 'architecte').commenterIdee({ id, texte: 'Cohérent avec l’enjeu' })).role).toBe('architecte')
    expect(ok(await w.cas('c.bernard', 'decideur').commenterIdee({ id, texte: 'Je suis pour' })).role).toBe('gouvernance')
    expect(await w.cas('m.pinel').commenterIdee({ id, texte: '   ' })).toMatchObject({ ok: false })
    expect(ok(await w.cas('m.pinel').lireIdee({ id })).idee.commentaires.map((c) => c.role)).toEqual([null, 'architecte', 'gouvernance'])
    ok(await w.cas('a.durand', 'architecte').ecarterIdee({ id, motif: 'autre' }))
    expect(await w.cas('m.pinel').commenterIdee({ id, texte: 'Trop tard' })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(await w.cas('m.pinel').soutenirIdee({ id })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
  })

  it('« Pas pour moi » est privé : il ne change aucun compteur et n’est lu que par son auteur', async () => {
    const w = await mondeIdees()
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée à passer', corps: 'Une carte.' }))
    ok(await w.cas('m.pinel').passerIdee({ id, passee: true }))
    expect(ok(await w.cas('m.pinel').piocherIdees()).cartes).toEqual([])
    expect(ok(await w.cas('s.benali').piocherIdees()).cartes.map((c) => c.id)).toEqual([id])
    expect(ok(await w.cas('m.pinel').lireIdee({ id })).idee.votes).toBe(0)
    ok(await w.cas('m.pinel').passerIdee({ id, passee: false }))
    expect(ok(await w.cas('m.pinel').piocherIdees()).cartes).toHaveLength(1)
  })
})

describe('incorporerIdee', () => {
  const deposerComplete = async (w: Awaited<ReturnType<typeof mondeIdees>>) => {
    const c = w.cas('c.lefevre')
    const { id } = ok(await c.deposerIdee({
      titre: 'Prévenir les ruptures', corps: 'Une phrase.', gains: { texte: 'Environ 400 k€ par an', montantAnnuel: null }, enjeux: ['ENJ-02' as never, 'ENJ-03' as never],
      liensDocuments: [{ libelle: 'Étude pilote magasin 12', url: 'https://exemple.fr/etude' }],
    }))
    ok(await c.joindreDocumentIdee({ id, nom: 'note.pdf', contenu: new Uint8Array([1, 2]) }))
    ok(await w.cas('m.pinel').soutenirIdee({ id }))
    return id
  }

  it('crée l’initiative en qualification en une fois, avec enjeux, gains en commentaire et documents, puis l’idée passe incorporée', async () => {
    const w = await mondeIdees()
    const id = await deposerComplete(w)
    const r = ok(await w.cas('a.durand', 'architecte').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' }))
    expect(r).toEqual({ idee: id, initiative: 'INI-001', enjeuxIgnores: [] })
    const ini = ok(await w.cas('a.durand', 'architecte').lireFiche({ id: 'INI-001' as never })).objet
    expect(ini).toMatchObject({ type: 'initiative', statut: 'en_qualification', titre: 'Prévenir les ruptures', portefeuille: 'supply', categorie: 'evolution', ideeOrigine: id, porteur: null, corps: 'Une phrase.' })
    expect(ini.liens.map((l) => l.cible)).toEqual(['ENJ-02', 'ENJ-03'])
    expect(ini.commentaires.map((c) => c.texte)).toEqual([expect.stringContaining('Gains estimés par le demandeur : Environ 400 k€ par an'), expect.stringContaining('Étude pilote magasin 12')])
    expect(ini.piecesJointes).toHaveLength(1)
    expect(ini.piecesJointes[0]?.chemin).toMatch(/^documents\/INI-001\//)
    expect((ini as { valeur?: { cout: unknown } }).valeur?.cout).toBeNull()
    const fiche = ok(await w.cas('c.lefevre', 'lecteur').lireIdee({ id }))
    expect(fiche.idee).toMatchObject({ statut: 'incorporee', incorporation: { initiative: 'INI-001', par: 'a.durand', ouvrable: true }, votes: 1 })
    expect(fiche.gestes).toMatchObject({ soutenir: false, commenter: false, modifier: false })
  })

  it('une personne sans rôle voit l’initiative devenue, mais ni son titre ni le bouton pour l’ouvrir', async () => {
    const w = await mondeIdees()
    const id = await deposerComplete(w)
    ok(await w.cas('a.durand', 'architecte').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' }))
    const { idee } = ok(await w.cas('c.lefevre').lireIdee({ id }))
    expect(idee.incorporation).toMatchObject({ initiative: 'INI-001', titre: null, ouvrable: false })
  })

  it('reprise après panne : une initiative qui porte déjà ideeOrigine est réutilisée, pas doublée', async () => {
    const w = await mondeIdees()
    const id = await deposerComplete(w)
    await w.poser(objets.initiative({ id: 'INI-007', statut: 'en_qualification', ideeOrigine: id, portefeuille: 'supply' }))
    const r = ok(await w.cas('a.durand', 'architecte').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' }))
    expect(r.initiative).toBe('INI-007')
    expect((await w.depot.lister('initiative')).length).toBe(1)
  })

  it('un enjeu abandonné depuis le dépôt est sauté et cité', async () => {
    const w = await mondeIdees()
    const id = await deposerComplete(w)
    await w.poser(objets.enjeu({ id: 'ENJ-03', titre: 'Satisfaction client', statut: 'deprecie', depreciation: { le: '2026-11-28', par: 'a.durand', motif: 'Abandonné', avant: 'valide' } }))
    const r = ok(await w.cas('a.durand', 'architecte').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' }))
    expect(r.enjeuxIgnores).toEqual(['ENJ-03'])
  })

  it('refuse une idée qui n’est plus à l’étude et un lecteur ; prévient le demandeur', async () => {
    const w = await mondeIdees()
    const id = await deposerComplete(w)
    expect(await w.cas('k.leroy', 'lecteur').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.cas('c.lefevre').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    ok(await w.cas('c.bernard', 'decideur').incorporerIdee({ id, portefeuille: 'supply', categorie: 'tactique' }))
    expect(await w.cas('a.durand', 'architecte').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    expect(w.notification.envoyes).toMatchObject([{ destinataire: 'c.lefevre@exemple.fr', sujet: expect.stringContaining(id) }])
    expect(w.notification.envoyes[0]?.texte).toContain(`https://cadre.exemple.fr/idees/${id}`)
  })

  it('le porteur n’incorpore que vers un portefeuille de son périmètre (Q3)', async () => {
    const w = await mondeIdees()
    const id = await deposerComplete(w)
    expect(await w.cas('m.martin', 'porteur').incorporerIdee({ id, portefeuille: 'supply', categorie: 'evolution' })).toMatchObject({ ok: false, erreur: { detail: 'portefeuille_hors_perimetre' } })
    expect(await w.cas('n.sansperimetre', 'porteur').incorporerIdee({ id, portefeuille: 'commerce', categorie: 'evolution' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    const fiche = ok(await w.cas('m.martin', 'porteur').lireIdee({ id }))
    expect(fiche.gestes.incorporer).toEqual({ permis: true, raison: null })
    expect(fiche.portefeuillesProposes).toEqual([{ code: 'commerce', libelle: 'Commerce' }])
    ok(await w.cas('m.martin', 'porteur').incorporerIdee({ id, portefeuille: 'commerce', categorie: 'evolution' }))
  })
})

describe('ecarterIdee et remettreALEtude', () => {
  it('écarte avec un motif obligatoire, un rattachement existant, prévient le demandeur ; remet à l’étude', async () => {
    const w = await mondeIdees()
    await w.poser(objets.initiative({ id: 'INI-011', titre: 'Prévision de la demande' }))
    const { id } = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Prévenir les ruptures' }))
    const archi = w.cas('a.durand', 'architecte')
    expect(await archi.ecarterIdee({ id, motif: undefined as never })).toMatchObject({ ok: false })
    expect(await archi.ecarterIdee({ id, motif: 'deja_couvert', rattacheeA: id })).toMatchObject({ ok: false, erreur: { detail: 'rattachement_a_soi_meme' } })
    expect(await archi.ecarterIdee({ id, motif: 'deja_couvert', rattacheeA: 'INI-099' as never })).toMatchObject({ ok: false, erreur: { detail: 'rattachement_introuvable' } })
    expect(ok(await archi.ecarterIdee({ id, motif: 'deja_couvert', explication: 'Votre idée rejoint INI-011.', rattacheeA: 'INI-011' as never }))).toEqual({ id, statut: 'ecartee' })
    const { idee } = ok(await w.cas('c.lefevre').lireIdee({ id }))
    expect(idee.ecart).toMatchObject({ motif: 'deja_couvert', explication: 'Votre idée rejoint INI-011.', rattacheeA: 'INI-011', par: 'a.durand', rattacheeTitre: null })
    expect(ok(await archi.lireIdee({ id })).idee.ecart?.rattacheeTitre).toBe('Prévision de la demande')
    expect(w.notification.envoyes).toHaveLength(1)
    expect(await archi.ecarterIdee({ id, motif: 'autre' })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
    ok(await archi.remettreALEtude({ id }))
    expect(ok(await archi.lireIdee({ id })).idee).toMatchObject({ statut: 'a_l_etude', ecart: null })
    expect(await archi.remettreALEtude({ id })).toMatchObject({ ok: false, erreur: { detail: 'statut_invalide' } })
  })

  it('le porteur n’écarte que les idées qui portent un portefeuille de son périmètre ; un lecteur ou un métier jamais', async () => {
    const w = await mondeIdees()
    const dansPerimetre = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée du commerce', portefeuille: 'commerce' })).id
    const hors = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée de la supply', portefeuille: 'supply' })).id
    const sans = ok(await w.cas('c.lefevre').deposerIdee({ titre: 'Idée sans portefeuille' })).id
    const porteur = w.cas('m.martin', 'porteur')
    expect(await porteur.ecarterIdee({ id: hors, motif: 'autre' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await porteur.ecarterIdee({ id: sans, motif: 'autre' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    ok(await porteur.ecarterIdee({ id: dansPerimetre, motif: 'hors_perimetre' }))
    expect(await w.cas('k.leroy', 'lecteur').ecarterIdee({ id: hors, motif: 'autre' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(await w.cas('c.lefevre').ecarterIdee({ id: hors, motif: 'autre' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(ok(await porteur.lireIdee({ id: hors })).gestes.ecarter).toEqual({ permis: false, raison: 'perimetre' })
    expect(ok(await w.cas('c.lefevre').lireIdee({ id: hors })).gestes.ecarter).toEqual({ permis: false, raison: 'role' })
  })
})

describe('matcher et mes matchs', () => {
  it('pioche les idées que la personne n’a ni déposées, ni aimées, ni passées, les plus soutenues d’abord ; J’aime = soutenir', async () => {
    const w = await mondeIdees()
    const c = w.cas('c.lefevre')
    const a = ok(await c.deposerIdee({ titre: 'Idée A', corps: 'Première phrase de A. Suite de A.' })).id
    const b = ok(await c.deposerIdee({ titre: 'Idée B' })).id
    const d = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Idée D de Marc' })).id
    ok(await w.cas('s.benali').soutenirIdee({ id: b }))
    const moi = w.cas('m.pinel')
    const pile = ok(await moi.piocherIdees())
    expect(pile.cartes.map((x) => x.id)).toEqual([b, a])
    expect(pile.cartes.find((x) => x.id === a)).toMatchObject({ ligne: 'Première phrase de A.', visuel: null, incorporer: false })
    expect(pile.restantes).toBe(2)
    ok(await moi.soutenirIdee({ id: b }))
    expect(ok(await moi.piocherIdees()).cartes.map((x) => x.id)).toEqual([a])
    expect(d).toBe('IDE-003')
    expect(await moi.piocherIdees({ nombre: 21 })).toMatchObject({ ok: false })
    expect(ok(await w.cas('a.durand', 'architecte').piocherIdees()).cartes.every((x) => x.incorporer)).toBe(true)
  })

  it('« Mes matchs » : les idées aimées avec leur affinité (enjeux et portefeuille en commun), triées par affinité puis votes', async () => {
    const w = await mondeIdees()
    const c = w.cas('c.lefevre')
    // Chloé a déposé une idée sur ENJ-02 et le portefeuille commerce : c'est « à elle ».
    ok(await c.deposerIdee({ titre: 'Idée de Chloé', enjeux: ['ENJ-02' as never], portefeuille: 'commerce' }))
    const x = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Idée X', enjeux: ['ENJ-02' as never, 'ENJ-03' as never], portefeuille: 'commerce' })).id
    const y = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Idée Y', enjeux: ['ENJ-03' as never] })).id
    const z = ok(await w.cas('m.pinel').deposerIdee({ titre: 'Idée Z' })).id
    ok(await w.cas('s.benali').soutenirIdee({ id: y }))
    for (const id of [x, y, z]) ok(await c.soutenirIdee({ id }))
    const { matchs } = ok(await c.mesMatchs())
    // X : ENJ-02 (son idée) et ENJ-03 (Y, qu'elle aime aussi) sont à elle, le portefeuille commerce n'est pas dans son périmètre → 2 sur 3 = 67 % ;
    // Y : ENJ-03 vient de X → 100 % ; Z : rien. Une idée ne s'apparente pas à elle-même.
    expect(matchs.map((m) => [m.id, m.affinite, m.votes])).toEqual([[y, 100, 2], [x, 67, 1], [z, null, 1]])
    expect(matchs[1]?.enjeux.map((e) => e.titre)).toEqual(['Excellence opérationnelle', 'Satisfaction client'])
    expect(ok(await c.listerIdees()).matchs).toBe(3)
  })
})
