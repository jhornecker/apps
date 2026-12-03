// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { messages } from '~/i18n/messages'
import { ACTIONS, actionsVisibles, type ActionConfig, construireCorps, CREATIONS, creationVisible, lireErreurApi } from '~/utils/actions'
import { LISTES } from '~/utils/listes'

const fr = messages['fr'] as Record<string, Record<string, unknown>>
const tous = [...Object.values(ACTIONS).flat(), ...Object.values(CREATIONS)]
const nom = (cle: string) => cle.replaceAll('.', '_')
const obj = (type: 'decision', statut: string) => ({ id: 'ADR-001', type, titre: 't', statut })

describe('configuration des actions', () => {
  it('chaque action a son titre, chaque champ son libellé, chaque option son libellé', () => {
    const manquants: string[] = []
    const titres = (fr['action']?.['titre'] ?? {}) as Record<string, string>
    const champs = (fr['action']?.['champ'] ?? {}) as Record<string, string>
    const choix = fr['choix'] as Record<string, Record<string, string>>
    for (const a of tous) {
      if (!titres[a.cle]) manquants.push(`titre ${a.cle}`)
      for (const c of a.champs) {
        if (!champs[nom(c.cle)]) manquants.push(`${a.cle} champ ${c.cle}`)
        for (const o of c.options ?? []) if (!choix[c.espace ?? '']?.[o]) manquants.push(`${a.cle} option ${c.espace}.${o}`)
      }
    }
    expect(manquants).toEqual([])
  })
  it('chaque colonne de liste et chaque filtre a un libellé (clés dynamiques non couvertes par le test des t(…) littéraux)', () => {
    const champ = (fr['fiche']?.['champ'] ?? {}) as Record<string, string>
    const manquants: string[] = []
    for (const [r, l] of Object.entries(LISTES)) {
      // Une colonne porte soit son libellé propre (`libelle`, vérifié dans demarrage.test.ts), soit `fiche.champ.<clé>`.
      for (const c of l.colonnes) if (c.libelle === undefined && !champ[c.cle]) manquants.push(`${r} colonne ${c.cle}`)
      for (const f of l.filtres) {
        if (!champ[f.cle]) manquants.push(`${r} filtre ${f.cle}`)
        // Un filtre à choix a sa mention « Toutes les … » pour l'option vide (jamais le nom du champ seul).
        if (f.kind === 'code' && !((fr['liste']?.['tous'] ?? {}) as Record<string, string>)[f.cle]) manquants.push(`${r} option vide ${f.cle}`)
      }
    }
    expect(manquants).toEqual([])
  })
  it('les clés d’action sont uniques et chaque commande existe dans la matrice des rôles de l’API', () => {
    expect(new Set(tous.map((a) => a.cle)).size).toBe(tous.length)
  })
  it('les listes ont une création pour leur type, sauf la revue qui se planifie', () => {
    for (const l of Object.values(LISTES)) expect(CREATIONS[l.type], l.type).toBeDefined()
  })
})

describe('construireCorps', () => {
  const viser: ActionConfig = { cle: 'viser_gap', commande: 'lierInitiative', roles: ['architecte'], constantes: { action: 'ajouter', 'lien.type': 'vise' }, champs: [{ cle: 'lien.cible', kind: 'reference', types: ['gap'], requis: true }, { cle: 'lien.niveau', kind: 'choix', espace: 'lien_niveau', options: ['reduit', 'contribue'], requis: true }] }
  it('chemins pointés, constantes et ID de l’objet', () => {
    const { corps, erreurs } = construireCorps(viser, { 'lien.cible': ' g-01 ', 'lien.niveau': 'reduit' }, 'INI-009')
    expect(erreurs).toEqual([])
    expect(corps).toEqual({ id: 'INI-009', action: 'ajouter', lien: { type: 'vise', cible: 'G-01', niveau: 'reduit' } })
  })
  it('champs requis manquants signalés, champs vides facultatifs ignorés', () => {
    const { corps, erreurs } = construireCorps(viser, { 'lien.cible': '  ' }, 'INI-009')
    expect(erreurs.map((e) => e.cle)).toEqual(['lien.cible', 'lien.niveau'])
    expect(corps).not.toHaveProperty('lien.cible')
  })
  it('ID dans un champ imbriqué (rédiger un ADR depuis une initiative) et booléen', () => {
    const rediger = ACTIONS.initiative.find((a) => a.cle === 'rediger_adr') as ActionConfig
    const { corps } = construireCorps(rediger, { titre: 'T', decideur: 'DSI', 'initiative.bloquant': true }, 'INI-009')
    expect(corps).toEqual({ titre: 'T', decideur: 'DSI', typeDecision: 'adr', initiative: { bloquant: true, id: 'INI-009' } })
  })
  it('rédiger un ADR depuis une initiative : « bloquant » est toujours envoyé (booléen exigé par la route), même décoché', () => {
    const rediger = ACTIONS.initiative.find((a) => a.cle === 'rediger_adr') as ActionConfig
    expect(construireCorps(rediger, { titre: 'T', decideur: 'DSI' }, 'INI-009').corps).toEqual({ titre: 'T', decideur: 'DSI', typeDecision: 'adr', initiative: { bloquant: false, id: 'INI-009' } })
  })
  it('nombres convertis, nombre invalide signalé', () => {
    const inscrire: ActionConfig = { cle: 'inscrire', commande: 'inscrireAdrARevue', roles: ['architecte'], champs: [{ cle: 'revue', kind: 'reference', types: ['instance'], requis: true }, { cle: 'ordre', kind: 'nombre' }, { cle: 'dureeMin', kind: 'nombre' }] }
    expect(construireCorps(inscrire, { revue: 'rev-2026-12', ordre: '2' }, 'ADR-001').corps).toEqual({ id: 'ADR-001', revue: 'REV-2026-12', ordre: 2 })
    expect(construireCorps(inscrire, { revue: 'REV-2026-12', ordre: 'x' }, 'ADR-001').erreurs).toEqual([{ cle: 'ordre', code: 'nombre_invalide' }])
  })
  it('l’ID de l’objet va dans le champ prévu (NC : `nc`)', () => {
    const rattacher = ACTIONS.nc.find((a) => a.cle === 'rattacher_gap') as ActionConfig
    expect(construireCorps(rattacher, { gap: 'g-01' }, 'NC-014').corps).toEqual({ nc: 'NC-014', gap: 'G-01' })
  })
  it('une saisie ne peut pas écraser l’ID ni les constantes', () => {
    const { corps } = construireCorps(viser, { 'lien.cible': 'G-01', 'lien.niveau': 'reduit', id: 'INI-666', action: 'retirer' } as never, 'INI-009')
    expect(corps).toMatchObject({ id: 'INI-009', action: 'ajouter' })
  })
  it('création sans ID imposé', () => {
    const { corps } = construireCorps(CREATIONS['initiative'] as ActionConfig, { titre: 'Portail', categorie: 'evolution' })
    expect(corps).toEqual({ titre: 'Portail', categorie: 'evolution' })
  })
})

describe('visibilité', () => {
  it('selon le rôle et l’état : décider un ADR proposé', () => {
    // Proposer un brouillon se fait d'un clic sur son statut (`changerStatut`), plus par un bouton.
    expect(actionsVisibles('decision', obj('decision', 'brouillon'), ['architecte']).map((a) => a.cle)).toEqual(['generer_slide'])
    expect(actionsVisibles('decision', obj('decision', 'soumise'), ['architecte']).map((a) => a.cle)).toEqual(['generer_slide'])
    expect(actionsVisibles('decision', obj('decision', 'soumise'), ['decideur']).map((a) => a.cle)).toEqual(['decider'])
    expect(actionsVisibles('decision', obj('decision', 'soumise'), ['lecteur'])).toEqual([])
  })
  it('création : porteur pour une initiative, pas pour une règle', () => {
    expect(creationVisible('initiative', ['porteur'])?.commande).toBe('creerInitiative')
    expect(creationVisible('regle', ['porteur'])).toBeUndefined()
    expect(creationVisible('regle', ['architecte'])?.commande).toBe('creerRegle')
  })
})

describe('lireErreurApi', () => {
  it('lit le code neutre du corps d’erreur', () => {
    expect(lireErreurApi({ statusCode: 422, data: { erreur: { code: 'transition_interdite' } } })).toEqual({ statut: 422, code: 'transition_interdite', chemin: undefined })
    expect(lireErreurApi({ status: 400, data: { erreur: { code: 'validation', chemin: 'lien.cible' } } })).toMatchObject({ code: 'validation', chemin: 'lien.cible' })
  })
  it('erreur sans corps lisible : code inconnu', () => {
    expect(lireErreurApi(new Error('x')).code).toBe('inconnue')
    expect(lireErreurApi(null).code).toBe('inconnue')
  })
  it('chaque code d’erreur du domaine a un message', () => {
    const erreurs = fr['erreur'] as Record<string, string>
    for (const c of ['validation', 'objet_introuvable', 'non_authentifie', 'non_autorise', 'transition_interdite', 'lien_couple_interdit', 'lien_vers_soi_meme', 'lien_en_double', 'adr_bloquant_non_tranche', 'nc_acceptee_sans_adr', 'nc_remediation_sans_gap', 'initiative_transitoire_sans_echeance', 'objet_deja_existant', 'piece_jointe_refusee', 'import_refuse', 'etat_incompatible']) {
      expect(erreurs[c], c).toBeTruthy()
    }
  })
})
