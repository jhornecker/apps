import { describe, expect, it } from 'vitest'
import type { Decision, Initiative, IniId, ObjetId, RegId } from '@cadre/domaine'
import {
  ajouterCommentaire, changerEtapeInitiative, classerInitiative, creerInitiative, evaluerRegle, joindreDocument,
  lierInitiative, renseignerValeur, repondreQualification, telechargerPieceJointe,
} from '../src/index.ts'
import { monde, objets } from './outils.ts'

const INI = 'INI-001' as IniId

describe('CreerInitiative', () => {
  it('crée en brouillon, numérote, pose l\'auteur et le porteur par défaut, indexe', async () => {
    const m = monde(['porteur'], 'p.martin')
    const r = await creerInitiative(m.deps)({ titre: 'Portail', categorie: 'evolution' })
    expect(r.ok && r.valeur).toMatchObject({ id: 'INI-001', statut: 'brouillon', porteur: 'p.martin', creePar: 'p.martin', modifiePar: 'p.martin', creeLe: '2026-11-29' })
    const suivante = await creerInitiative(m.deps)({ titre: 'Autre', categorie: 'tactique' })
    expect(suivante.ok && suivante.valeur.id).toBe('INI-002')
    expect(await m.index.lister('initiative')).toHaveLength(2)
  })

  it('rejette un titre vide et une date souhaitée invalide ; l’échéance n’existe plus', async () => {
    const m = monde()
    expect(await creerInitiative(m.deps)({ titre: ' ', categorie: 'evolution' })).toMatchObject({ ok: false, erreur: { code: 'validation', chemin: 'titre' } })
    expect(await creerInitiative(m.deps)({ titre: 'x', categorie: 'evolution', dateSouhaitee: '2027-13-40' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('crée avec un début et une durée (la fin est calculée, jamais saisie)', async () => {
    const m = monde()
    const r = await creerInitiative(m.deps)({ titre: 'x', categorie: 'evolution', dateSouhaitee: '2027-T2', dureeTrimestres: 3 })
    expect(r.ok && r.valeur).toMatchObject({ dateSouhaitee: '2027-T2', dureeTrimestres: 3 })
    expect(r.ok && 'echeance' in r.valeur).toBe(false)
  })

  it('saisit la valeur à la création', async () => {
    const m = monde()
    const r = await creerInitiative(m.deps)({ titre: 'x', categorie: 'evolution', valeur: { nature: ['gain_financier'], horizonMois: 24 } })
    expect(r.ok && r.valeur.valeur).toMatchObject({ cout: null, nature: ['gain_financier'], horizonMois: 24 })
  })
})

describe('RepondreQualification', () => {
  it('compte la réponse seulement si elle est validée', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    // La nature est déduite de la catégorie (Q4 : elle compte comme une réponse validée) ; la question « enjeu » ne compte qu'une fois validée.
    const a = await repondreQualification(m.deps)({ id: INI, question: 'enjeu', reponse: 'Distribution', source: 'saisie', valide: false })
    expect(a.ok && a.valeur.completude).toBe(1)
    const b = await repondreQualification(m.deps)({ id: INI, question: 'enjeu', reponse: 'Distribution', source: 'saisie', valide: true })
    expect(b.ok && b.valeur.completude).toBe(2)
  })

  it('une réponse déduite (nature, sponsor) est remplacée par celle de l’utilisateur, qui ne compte que validée', async () => {
    const m = monde()
    await m.poser(objets.initiative({ sponsor: 'Direction commerciale' }))
    const a = await repondreQualification(m.deps)({ id: INI, question: 'sponsor', reponse: 'DSI', source: 'saisie', valide: false })
    expect(a.ok && a.valeur.completude).toBe(1) // seule la nature reste déduite
    const b = await repondreQualification(m.deps)({ id: INI, question: 'sponsor', reponse: 'DSI', source: 'saisie', valide: true })
    expect(b.ok && b.valeur.completude).toBe(2)
  })

  it('refuse de valider une réponse vide', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await repondreQualification(m.deps)({ id: INI, question: 'enjeu', reponse: null, valide: true })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })

  it('refuse une initiative abandonnée et une initiative inconnue', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'abandonnee' }))
    expect(await repondreQualification(m.deps)({ id: INI, question: 'enjeu', reponse: 'x', valide: false })).toMatchObject({ ok: false, erreur: { code: 'etat_incompatible' } })
    expect(await repondreQualification(m.deps)({ id: 'INI-099' as IniId, question: 'enjeu', reponse: 'x', valide: false })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })
})

describe('LierInitiative', () => {
  it('ajoute puis remplace un lien vise, puis le retire', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    await m.poser((await import('../src/contrats/index.ts')).gap())
    const lien = { type: 'vise', cible: 'G-03' as ObjetId, niveau: 'contribue' } as const
    const a = await lierInitiative(m.deps)({ id: INI, action: 'ajouter', lien })
    expect(a.ok && a.valeur.liens).toEqual([lien])
    const b = await lierInitiative(m.deps)({ id: INI, action: 'ajouter', lien: { ...lien, niveau: 'reduit' } })
    expect(b.ok && b.valeur.liens).toEqual([{ ...lien, niveau: 'reduit' }])
    const c = await lierInitiative(m.deps)({ id: INI, action: 'retirer', lien })
    expect(c.ok && c.valeur.liens).toEqual([])
  })

  it('refuse un lien vers un objet inexistant', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await lierInitiative(m.deps)({ id: INI, action: 'ajouter', lien: { type: 'vise', cible: 'G-77' as never, niveau: 'reduit' } })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable', id: 'G-77' } })
  })

  it('refuse un couple interdit (touche vers un gap)', async () => {
    const m = monde()
    await m.poser(objets.initiative(), (await import('../src/contrats/index.ts')).gap())
    expect(await lierInitiative(m.deps)({ id: INI, action: 'ajouter', lien: { type: 'touche', cible: 'G-03' as never, nature: 'cree' } })).toMatchObject({ ok: false, erreur: { code: 'lien_couple_interdit' } })
  })
})

describe('EvaluerRegle', () => {
  it('pose l\'évaluation puis la met à jour', async () => {
    const m = monde()
    await m.poser(objets.initiative(), objets.regle())
    const regle = 'REG-SAAS-02' as RegId
    await evaluerRegle(m.deps)({ id: INI, regle, evaluation: 'a_confirmer' })
    const r = await evaluerRegle(m.deps)({ id: INI, regle, evaluation: 'ecart' })
    expect(r.ok && r.valeur.liens).toEqual([{ type: 'evaluee_sur', cible: regle, evaluation: 'ecart' }])
  })
})

describe('ClasserInitiative', () => {
  it('exige une échéance pour transitoire', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await classerInitiative(m.deps)({ id: INI, classement: 'transitoire' })).toMatchObject({ ok: false, erreur: { code: 'initiative_transitoire_sans_echeance' } })
    const r = await classerInitiative(m.deps)({ id: INI, classement: 'transitoire', echeance: '2027-T3' })
    expect(r.ok && r.valeur).toMatchObject({ classement: 'transitoire', classementEcheance: '2027-T3' })
  })
  it('classe cible sans échéance', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const r = await classerInitiative(m.deps)({ id: INI, classement: 'cible' })
    expect(r.ok && r.valeur.classement).toBe('cible')
  })
})

describe('ChangerEtapeInitiative', () => {
  it('suit le cycle de vie et refuse un saut', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect((await changerEtapeInitiative(m.deps)({ id: INI, vers: 'en_qualification' })).ok).toBe(true)
    expect(await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })).toMatchObject({ ok: false, erreur: { code: 'transition_interdite' } })
  })

  it('refuse decidee tant qu\'un ADR bloquant n\'est pas tranché, puis l\'accepte', async () => {
    const m = monde()
    const adr = (statut: Decision['statut']) => objets.adr({ statut, liens: [{ type: 'decide_pour', cible: INI, bloquant: true }] })
    await m.poser(objets.initiative({ statut: 'en_arbitrage' }), adr('soumise'))
    expect(await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })).toEqual({ ok: false, erreur: { code: 'adr_bloquant_non_tranche', initiative: INI, adrs: ['ADR-001'] } })
    await m.poser(adr('acceptee'))
    const r = await changerEtapeInitiative(m.deps)({ id: INI, vers: 'decidee' })
    expect(r.ok && r.valeur.statut).toBe('decidee')
  })

  it('n\'est pas bloqué par la complétude', async () => {
    const m = monde()
    await m.poser(objets.initiative({ statut: 'en_qualification' }))
    expect((await changerEtapeInitiative(m.deps)({ id: INI, vers: 'en_instruction' })).ok).toBe(true)
  })
})

describe('RenseignerValeur', () => {
  it('fusionne sans effacer les champs absents', async () => {
    const m = monde()
    await m.poser(objets.initiative({ valeur: { nature: ['qualitatif'] } }))
    const r = await renseignerValeur(m.deps)({ id: INI, valeur: { horizonMois: 12 } })
    expect(r.ok && r.valeur.valeur).toMatchObject({ nature: ['qualitatif'], horizonMois: 12 })
  })
})

describe('AjouterCommentaire', () => {
  it('stocke le commentaire dans l\'objet, auteur et date posés par le système', async () => {
    const m = monde(['porteur'], 'p.martin')
    await m.poser(objets.initiative())
    const r = await ajouterCommentaire(m.deps)({ id: INI, texte: 'Clause d\'export à vérifier' })
    expect(r).toEqual({ ok: true, valeur: { auteur: 'p.martin', date: '2026-11-29', source: 'manuel', texte: 'Clause d\'export à vérifier' } })
    const lu = await m.depot.lire(INI)
    expect(lu.ok && (lu.valeur as Initiative).commentaires).toHaveLength(1)
  })
  it('refuse un texte vide', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await ajouterCommentaire(m.deps)({ id: INI, texte: '  ' })).toMatchObject({ ok: false, erreur: { code: 'validation' } })
  })
})

describe('JoindreDocument et télécharger', () => {
  const octets = new Uint8Array([1, 2, 3])

  it('joint un pdf : nom de stockage régénéré, type connu, référencé dans l\'objet', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const r = await joindreDocument(m.deps)({ id: INI, nom: '../../etc/EDB portail.PDF', contenu: octets })
    expect(r).toMatchObject({ ok: true, valeur: { nom: 'EDB portail.PDF', type: 'application/pdf', ajoutePar: 'a.durand' } })
    expect(r.ok && r.valeur.chemin).toMatch(/^documents\/INI-001\/\d+\.pdf$/)
    const lu = await m.depot.lire(INI)
    expect(lu.ok && lu.valeur.piecesJointes).toHaveLength(1)
  })

  it.each(['virus.exe', 'page.html', 'macro.xlsm', 'sans-extension', '.pdf'])('refuse le type %s', async (nom) => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await joindreDocument(m.deps)({ id: INI, nom, contenu: octets })).toEqual({ ok: false, erreur: { code: 'piece_jointe_refusee', raison: 'type' } })
  })

  it('refuse un fichier vide, trop gros, et un objet inconnu', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    expect(await joindreDocument(m.deps)({ id: INI, nom: 'a.pdf', contenu: new Uint8Array() })).toMatchObject({ ok: false, erreur: { raison: 'vide' } })
    expect(await joindreDocument({ ...m.deps, tailleMax: 2 })({ id: INI, nom: 'a.pdf', contenu: octets })).toMatchObject({ ok: false, erreur: { raison: 'taille' } })
    expect(await joindreDocument(m.deps)({ id: 'INI-099' as IniId, nom: 'a.pdf', contenu: octets })).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
  })

  it('télécharge une pièce de l\'objet, jamais un chemin libre', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const jointe = await joindreDocument(m.deps)({ id: INI, nom: 'a.pdf', contenu: octets })
    const chemin = jointe.ok ? jointe.valeur.chemin : ''
    const r = await telechargerPieceJointe(m.deps)({ id: INI, chemin })
    expect(r).toEqual({ ok: true, valeur: { nom: 'a.pdf', type: 'application/pdf', contenu: octets } })
    expect(await telechargerPieceJointe(m.deps)({ id: INI, chemin: 'documents/INI-002/0001.pdf' })).toMatchObject({ ok: false })
    expect(await telechargerPieceJointe(m.deps)({ id: INI, chemin: '../../secret' })).toMatchObject({ ok: false })
  })
})

describe('concurrence', () => {
  it('des créations simultanées obtiennent des ID distincts et rien n\'est écrasé', async () => {
    const m = monde()
    const creations = await Promise.all(Array.from({ length: 8 }, (_, n) => creerInitiative(m.deps)({ titre: `Initiative ${String(n)}`, categorie: 'evolution' })))
    const ids = creations.map((r) => (r.ok ? r.valeur.id : 'échec'))
    expect(new Set(ids).size).toBe(8)
    expect(await m.depot.lister('initiative')).toHaveLength(8)
  })

  it('des modifications simultanées du même objet se cumulent', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    await Promise.all([
      ajouterCommentaire(m.deps)({ id: INI, texte: 'un' }),
      ajouterCommentaire(m.deps)({ id: INI, texte: 'deux' }),
      repondreQualification(m.deps)({ id: INI, question: 'enjeu', reponse: 'x', valide: true }),
      joindreDocument(m.deps)({ id: INI, nom: 'a.pdf', contenu: new Uint8Array([1]) }),
    ])
    const lu = await m.depot.lire(INI)
    expect(lu.ok && lu.valeur.type === 'initiative' && [lu.valeur.commentaires.length, lu.valeur.completude, lu.valeur.piecesJointes.length]).toEqual([2, 2, 1])
  })

  it('un verrou en échec ne bloque pas la file', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    await expect(Promise.all([ajouterCommentaire(m.deps)({ id: INI, texte: 'ok' })])).resolves.toBeDefined()
    expect((await ajouterCommentaire(m.deps)({ id: INI, texte: 'encore' })).ok).toBe(true)
  })
})

describe('pièce jointe : cas limites', () => {
  it.each([
    ['x.PDF', true], ['x.exe.pdf', true], ['x.pdf.exe', false], ['x.pdf\u0000.exe', false], ['x', false], ['.pdf', false], ['x.docm', false], ['x.svg', false], ['x.html', false],
  ])('nom %j accepté : %s', async (nom, accepte) => {
    const m = monde()
    await m.poser(objets.initiative())
    const r = await joindreDocument(m.deps)({ id: INI, nom, contenu: new Uint8Array([1]) })
    expect(r.ok).toBe(accepte)
  })

  it('ne laisse pas de fichier orphelin quand l\'objet est refusé', async () => {
    const m = monde()
    await m.poser(objets.initiative({ liens: [{ type: 'vise', cible: 'G-77', niveau: 'reduit' }] }))
    const r = await joindreDocument(m.deps)({ id: INI, nom: 'a.pdf', contenu: new Uint8Array([1]) })
    expect(r).toMatchObject({ ok: false, erreur: { code: 'objet_introuvable' } })
    expect(await m.documents.lire('documents/INI-001/0001.pdf')).toBeUndefined()
  })

  it('sert le type d\'après l\'extension, pas la valeur écrite dans l\'objet', async () => {
    const m = monde()
    await m.poser(objets.initiative())
    const j = await joindreDocument(m.deps)({ id: INI, nom: 'a.pdf', contenu: new Uint8Array([1]) })
    const chemin = j.ok ? j.valeur.chemin : ''
    const lu = await m.depot.lire(INI)
    if (!lu.ok) throw new Error('lecture')
    await m.depot.ecrire({ ...lu.valeur, piecesJointes: lu.valeur.piecesJointes.map((p) => ({ ...p, type: 'text/html' })) }, 'x')
    const r = await telechargerPieceJointe(m.deps)({ id: INI, chemin })
    expect(r.ok && r.valeur.type).toBe('application/pdf')
  })
})
