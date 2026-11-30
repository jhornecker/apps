import { CHAMPS_MODIFIABLES, STATUTS_MODIFIABLES, type IniId, type ObjetId } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { champsModifiablesPour, CORPS_MAX, empreinteObjet, lireFiche, modifierObjet } from '../src/index.ts'
import { monde, objets, type Monde } from './outils.ts'

const INI = 'INI-001' as IniId
const modifier = (m: Monde, id: string, champs: Record<string, unknown>) => modifierObjet(m.deps)({ id: id as ObjetId, champs })
const relu = async (m: Monde, id: string) => (await m.depot.lire(id as ObjetId)) as { ok: true; valeur: Record<string, unknown> }

describe('ModifierObjet', () => {
  it('modifie les champs autorisés, met à jour l\'index, pose l\'auteur et la date, garde l\'historique', async () => {
    const m = monde(); await m.poser(objets.initiative({ porteur: 'm.martin' }))
    const avantVersions = (await m.depot.versions(INI)).length
    const r = await modifier(m, 'INI-001', { titre: 'Portail distributeurs v2', sponsor: 'Direction commerciale', tags: ['portail'] })
    expect(r.ok && r.valeur).toMatchObject({ titre: 'Portail distributeurs v2', sponsor: 'Direction commerciale', tags: ['portail'], modifiePar: 'a.durand', modifieLe: '2026-11-29' })
    expect((await m.index.lire(INI))?.titre).toBe('Portail distributeurs v2')
    expect((await m.depot.versions(INI)).length).toBe(avantVersions + 1)
  })

  it('refuse tout champ hors liste blanche, sans rien écrire ni ignorer en silence', async () => {
    const m = monde(); await m.poser(objets.initiative())
    for (const champ of ['statut', 'liens', 'id', 'type', 'creePar', 'creeLe', 'modifiePar', 'commentaires', 'piecesJointes', 'qualification', 'completude', 'classement']) {
      const r = await modifier(m, 'INI-001', { titre: 'Autre', [champ]: 'x' })
      expect(r, champ).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: champ, detail: 'champ_non_modifiable' } })
    }
    expect((await relu(m, 'INI-001')).valeur['titre']).toBe('Portail distributeur')
  })

  it('refuse un objet en état final ou décidé, pour chaque type', async () => {
    const cas: [string, () => ReturnType<typeof objets.adr>][] = [
      ['INI-001', () => objets.initiative({ statut: 'cloturee' })],
      ['NC-001', () => objets.nc({ statut: 'levee' })],
      ['REV-2026-12', () => objets.revue({ statut: 'close' })],
    ]
    for (const [id, fabrique] of cas) {
      const m = monde(); await m.poser(fabrique())
      expect(await modifier(m, id, { titre: 'Autre' }), id).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    }
  })

  it('un ADR décidé reste modifiable pour son texte (titre, étiquettes, description), pas pour son décideur ; l\'historique garde la version précédente', async () => {
    for (const statut of ['acceptee', 'rejetee', 'remplacee', 'depreciee']) {
      const m = monde(); await m.poser(objets.adr({ statut, titre: 'Choix du SaaS', corps: 'Avant', decideur: 'DSI' }))
      const avant = (await m.depot.versions('ADR-001' as ObjetId)).length
      const ok = await modifier(m, 'ADR-001', { titre: 'Choix du SaaS (précisé)', corps: 'Après', tags: ['saas'] })
      expect(ok.ok, statut).toBe(true)
      expect((await relu(m, 'ADR-001')).valeur, statut).toMatchObject({ titre: 'Choix du SaaS (précisé)', corps: 'Après', tags: ['saas'], statut, decideur: 'DSI' })
      expect((await m.depot.versions('ADR-001' as ObjetId)).length, statut).toBe(avant + 1)
      expect(await modifier(m, 'ADR-001', { decideur: 'Autre' }), statut).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'decideur', detail: 'champ_non_modifiable' } })
      expect(await modifier(m, 'ADR-001', { statut: 'soumise' }), statut).toMatchObject({ ok: false, erreur: { detail: 'champ_non_modifiable' } })
    }
  })

  it('un ADR en brouillon ou proposé : tous ses champs, décideur compris', async () => {
    for (const statut of ['brouillon', 'soumise']) {
      const m = monde(); await m.poser(objets.adr({ statut }))
      expect((await modifier(m, 'ADR-001', { decideur: 'c.bernard', titre: 'x' })).ok, statut).toBe(true)
    }
  })

  it('refuse regle et application : leurs commandes dédiées', async () => {
    const m = monde(); await m.poser(objets.regle(), objets.application())
    expect(await modifier(m, 'REG-SAAS-02', { titre: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'modifier_par_commande_dediee' } })
    expect(await modifier(m, 'APP-001', { titre: 'x' })).toMatchObject({ ok: false, erreur: { detail: 'modifier_par_commande_dediee' } })
  })

  it('valide les valeurs par le schéma : titre vide, date inexistante, énumération inconnue', async () => {
    const m = monde(); await m.poser(objets.revue(), objets.initiative())
    expect((await modifier(m, 'INI-001', { titre: '   ' })).ok).toBe(false)
    expect((await modifier(m, 'REV-2026-12', { date: '2026-02-30' })).ok).toBe(false)
    expect((await modifier(m, 'REV-2026-12', { organe: 'inconnue' })).ok).toBe(false)
    expect((await modifier(m, 'INI-001', { categorie: 'nimporte' })).ok).toBe(false)
    expect((await relu(m, 'REV-2026-12')).valeur['date']).toBe('2026-12-03')
  })

  it('aucun champ : refusé ; corps trop long : refusé', async () => {
    const m = monde(); await m.poser(objets.adr())
    expect(await modifier(m, 'ADR-001', {})).toMatchObject({ ok: false, erreur: { detail: 'aucun_champ' } })
    expect(await modifier(m, 'ADR-001', { corps: 'x'.repeat(CORPS_MAX + 1) })).toMatchObject({ ok: false, erreur: { chemin: 'corps', detail: 'trop_long' } })
    expect((await modifier(m, 'ADR-001', { corps: 'x'.repeat(CORPS_MAX) })).ok).toBe(true)
  })

  it('sans changement réel : l\'objet est rendu tel quel, aucune version d\'historique', async () => {
    const m = monde(); await m.poser(objets.initiative({ titre: 'Portail', tags: ['a'] }))
    const avant = (await m.depot.versions(INI)).length
    const r = await modifier(m, 'INI-001', { titre: '  Portail  ', tags: ['a'] })
    expect(r.ok && r.valeur.modifieLe).toBe('2026-11-28')
    expect((await m.depot.versions(INI)).length).toBe(avant)
  })

  it('une revue replanifiée change sa date ; un ADR brouillon change de décideur', async () => {
    const m = monde(); await m.poser(objets.revue(), objets.adr())
    expect((await modifier(m, 'REV-2026-12', { date: '2026-12-10', membres: ['a.durand', 'c.bernard'] })).ok).toBe(true)
    expect((await relu(m, 'REV-2026-12')).valeur).toMatchObject({ date: '2026-12-10', membres: ['a.durand', 'c.bernard'] })
    expect((await modifier(m, 'ADR-001', { decideur: 'c.bernard' })).ok).toBe(true)
  })

  it('porteur : sa propre initiative oui (porteur ou créateur), celle d\'un autre non et le refus est journalisé', async () => {
    const m = monde(['porteur'], 'm.martin')
    await m.poser(objets.initiative({ id: 'INI-001', porteur: 'm.martin', creePar: 'x.autre' }), objets.initiative({ id: 'INI-002', porteur: 'k.leroy', creePar: 'x.autre' }), objets.initiative({ id: 'INI-003', porteur: 'k.leroy', creePar: 'm.martin' }))
    expect((await modifier(m, 'INI-001', { titre: 'Mon projet' })).ok).toBe(true)
    expect((await modifier(m, 'INI-003', { titre: 'Créé par moi' })).ok).toBe(true)
    expect(await modifier(m, 'INI-002', { titre: 'Pas le mien' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    expect(m.journal.refus_).toContainEqual(expect.objectContaining({ utilisateur: 'm.martin', usecase: 'modifierObjet', objet: 'INI-002', raison: 'role_insuffisant' }))
    expect((await relu(m, 'INI-002')).valeur['titre']).toBe('Portail distributeur')
  })

  it('un porteur ne modifie rien d\'autre qu\'une initiative ; décideur et lecteur ne modifient rien', async () => {
    const porteur = monde(['porteur'], 'm.martin'); await porteur.poser(objets.adr())
    expect(await modifier(porteur, 'ADR-001', { titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    for (const role of ['decideur', 'lecteur'] as const) {
      const m = monde([role]); await m.poser(objets.initiative())
      expect(await modifier(m, 'INI-001', { titre: 'x' }), role).toMatchObject({ ok: false, erreur: { code: 'non_autorise' } })
    }
  })

  it('objet introuvable ou ID invalide', async () => {
    const m = monde()
    expect(await modifier(m, 'INI-099', { titre: 'x' })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await modifier(m, '../etc/passwd', { titre: 'x' })).toMatchObject({ ok: false })
  })
})

describe('ModifierObjet : conflit, états du porteur, entrées hostiles', () => {
  it('empreinte périmée : refus conflit_modification, rien n\'est écrit ; empreinte à jour ou absente : accepté', async () => {
    const m = monde(); await m.poser(objets.initiative({ titre: 'Portail' }))
    const lue = await lireFiche(m.deps)({ id: INI })
    const empreinte = lue.ok ? lue.valeur.empreinte : ''
    expect(empreinte).not.toBe('')
    // Un autre utilisateur modifie entre-temps (même jour, même auteur : la date ne le verrait pas).
    expect((await modifier(m, 'INI-001', { sponsor: 'Autre' })).ok).toBe(true)
    const refus = await modifierObjet(m.deps)({ id: INI, champs: { titre: 'Ma version' }, empreinte })
    expect(refus).toMatchObject({ ok: false, erreur: { code: 'conflit_modification', id: 'INI-001' } })
    expect((await relu(m, 'INI-001')).valeur['titre']).toBe('Portail')
    const fraiche = await lireFiche(m.deps)({ id: INI })
    expect((await modifierObjet(m.deps)({ id: INI, champs: { titre: 'Ma version' }, empreinte: fraiche.ok ? fraiche.valeur.empreinte : '' })).ok).toBe(true)
    expect((await modifier(m, 'INI-001', { titre: 'Sans empreinte' })).ok).toBe(true)
  })

  it('l\'empreinte suit le contenu, pas la date ni l\'auteur de la dernière écriture', () => {
    const a = objets.initiative({ titre: 'X' })
    expect(empreinteObjet(a)).toBe(empreinteObjet({ ...a, modifieLe: '2030-01-01', modifiePar: 'autre' }))
    expect(empreinteObjet(a)).not.toBe(empreinteObjet({ ...a, titre: 'Y' }))
  })

  it('un porteur ne modifie plus son initiative après l\'arbitrage : en_arbitrage, décidée, en réalisation, clôturée refusés', async () => {
    for (const statut of ['en_arbitrage', 'decidee', 'en_realisation', 'cloturee', 'abandonnee']) {
      const m = monde(['porteur'], 'm.martin'); await m.poser(objets.initiative({ porteur: 'm.martin', statut }))
      expect((await modifier(m, 'INI-001', { titre: 'x' })).ok, statut).toBe(false)
      expect(champsModifiablesPour(objets.initiative({ porteur: 'm.martin', statut }), { id: 'm.martin', roles: ['porteur'] }), statut).toEqual([])
    }
    for (const statut of ['brouillon', 'en_qualification', 'en_instruction']) {
      const m = monde(['porteur'], 'm.martin'); await m.poser(objets.initiative({ porteur: 'm.martin', statut }))
      expect((await modifier(m, 'INI-001', { titre: 'x' })).ok, statut).toBe(true)
    }
    // L'architecte, lui, modifie une initiative décidée.
    const archi = monde(); await archi.poser(objets.initiative({ statut: 'decidee' }))
    expect((await modifier(archi, 'INI-001', { titre: 'x' })).ok).toBe(true)
  })

  it('entrées hostiles : clés dangereuses, valeur imbriquée inconnue, mauvais type, rien n\'est écrit', async () => {
    const m = monde(); await m.poser(objets.initiative(), objets.adr())
    const hostile = JSON.parse('{"__proto__": {"statut": "decidee"}}') as Record<string, unknown>
    for (const champs of [hostile, { constructor: 'x' }, { 'titre ': 'x' }, { Titre: 'x' }, { valeur: { inconnu: 1 } }, { valeur: { cout: { build: 1 } } }, { tags: 'pas-une-liste' }, { titre: { a: 1 } }, { titre: 42 }]) {
      expect((await modifier(m, 'INI-001', champs)).ok, JSON.stringify(champs)).toBe(false)
    }
    expect((await relu(m, 'INI-001')).valeur).toMatchObject({ titre: 'Portail distributeur', statut: 'brouillon' })
  })

  it('une liste vidée devient [] ; la description (corps) peut être vidée', async () => {
    const m = monde(); await m.poser(objets.adr({ corps: 'Texte', tags: ['a'] }))
    expect((await modifier(m, 'ADR-001', { corps: '', tags: [] })).ok).toBe(true)
    expect((await relu(m, 'ADR-001')).valeur).toMatchObject({ corps: '', tags: [] })
  })
})

describe('champs modifiables (liste blanche) et LireFiche', () => {
  it('la liste blanche n\'autorise jamais un champ posé par le serveur ni un lien', () => {
    const interdits = ['id', 'type', 'statut', 'creeLe', 'creePar', 'modifieLe', 'modifiePar', 'liens', 'commentaires', 'piecesJointes']
    for (const [type, champs] of Object.entries(CHAMPS_MODIFIABLES)) for (const c of interdits) expect(champs as readonly string[], `${type}.${c}`).not.toContain(c)
    for (const type of Object.keys(CHAMPS_MODIFIABLES)) expect(Object.keys(STATUTS_MODIFIABLES)).toContain(type)
  })

  it('champsModifiablesPour : selon le rôle, la propriété et l\'état', () => {
    const ini = objets.initiative({ porteur: 'm.martin' })
    expect(champsModifiablesPour(ini, { id: 'a.durand', roles: ['architecte'] })).toContain('titre')
    expect(champsModifiablesPour(ini, { id: 'm.martin', roles: ['porteur'] })).toContain('titre')
    expect(champsModifiablesPour(ini, { id: 'k.leroy', roles: ['porteur'] })).toEqual([])
    expect(champsModifiablesPour(ini, { id: 'd', roles: ['decideur'] })).toEqual([])
    expect(champsModifiablesPour(objets.initiative({ statut: 'cloturee' }), { id: 'a.durand', roles: ['architecte'] })).toEqual([])
    // Règle et application : commandes dédiées à l'écriture, mais le formulaire a la même source de champs.
    expect(champsModifiablesPour(objets.regle(), { id: 'a.durand', roles: ['architecte'] })).toContain('critere')
    expect(champsModifiablesPour(objets.application(), { id: 'a.durand', roles: ['architecte'] })).toContain('time')
    expect(champsModifiablesPour(objets.regle(), { id: 'm.martin', roles: ['porteur'] })).toEqual([])
    expect(champsModifiablesPour(objets.regle({ statut: 'retiree' }), { id: 'a.durand', roles: ['architecte'] })).toEqual([])
  })

  it('LireFiche rend `modifiable` pour l\'utilisateur et l\'état de l\'objet', async () => {
    const m = monde(); await m.poser(objets.initiative(), objets.adr({ statut: 'acceptee' }))
    const ini = await lireFiche(m.deps)({ id: INI })
    expect(ini.ok && ini.valeur.modifiable).toContain('titre')
    const adr = await lireFiche(m.deps)({ id: 'ADR-001' as ObjetId })
    // Un ADR accepté : le texte seulement, jamais le décideur.
    expect(adr.ok && adr.valeur.modifiable).toEqual(['titre', 'tags', 'corps'])
    const lecteur = monde(['lecteur']); await lecteur.poser(objets.initiative())
    const l = await lireFiche(lecteur.deps)({ id: INI })
    expect(l.ok && l.valeur.modifiable).toEqual([])
  })
})
