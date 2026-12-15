import { describe, expect, it } from 'vitest'
import { joindrePersonnes } from '~/utils/personnes'
import { CHAMPS_EDITION, champsEnEdition, commandeEdition, construireModification, racineDe, valeurInitiale } from '~/utils/edition'
import type { ObjetApi } from '~/utils/fiches/types'

const ini = (extra: Record<string, unknown> = {}): ObjetApi => ({
  id: 'INI-001', type: 'initiative', titre: 'Portail', statut: 'brouillon', categorie: 'evolution', sponsor: null, porteur: 'm.martin', tags: ['a', 'b'],
  valeur: { nature: ['gain_financier'], valeurAttendue: 'Moins de saisies', horizonMois: 12 }, corps: 'Texte', ...extra,
})
const TOUT_INI = ['titre', 'tags', 'categorie', 'sponsor', 'porteur', 'valeur', 'corps']
const toutesSaisies = (o: ObjetApi, champs = champsEnEdition(o.type, TOUT_INI)) => Object.fromEntries(champs.map((c) => [c.cle, valeurInitiale(o, c.cle, c.kind)]))

describe('champs en édition', () => {
  it('seulement ceux que le serveur annonce modifiables et que le front sait saisir', () => {
    expect(champsEnEdition('initiative', ['titre', 'corps']).map((c) => c.cle)).toEqual(['titre', 'corps'])
    expect(champsEnEdition('initiative', []).length).toBe(0)
    expect(champsEnEdition('initiative', ['classement', 'statut']).length).toBe(0)
    expect(champsEnEdition('initiative', ['valeur']).map((c) => racineDe(c))).toEqual(Array(2).fill('valeur'))
  })
  it('jamais un champ que la liste blanche interdit : statut, liens, ID, auteur, dates', () => {
    for (const champs of Object.values(CHAMPS_EDITION)) {
      for (const c of champs) for (const interdit of ['id', 'type', 'statut', 'liens', 'creePar', 'creeLe', 'modifiePar', 'modifieLe', 'commentaires', 'piecesJointes']) expect(racineDe(c)).not.toBe(interdit)
    }
  })
  it('règle et application passent par leur commande dédiée, à plat ; les autres par modifierObjet', () => {
    expect(commandeEdition('regle')).toEqual({ commande: 'modifierRegle', aplati: true })
    expect(commandeEdition('application')).toEqual({ commande: 'mettreAJourApplication', aplati: true })
    for (const t of ['initiative', 'decision', 'gap', 'enjeu', 'nc', 'instance'] as const) expect(commandeEdition(t)).toEqual({ commande: 'modifierObjet', aplati: false })
  })
  it('chaque champ à choix déclare des options et un espace de traduction', () => {
    for (const champs of Object.values(CHAMPS_EDITION)) for (const c of champs.filter((x) => x.kind === 'choix')) expect((c.parametre !== undefined || c.options?.length) && c.espace, c.cle).toBeTruthy()
  })
})

describe('valeurInitiale', () => {
  it('texte, nombre, liste, null et chemin imbriqué', () => {
    const o = ini()
    expect(valeurInitiale(o, 'titre')).toBe('Portail')
    expect(valeurInitiale(o, 'tags')).toBe('a, b')
    expect(valeurInitiale(o, 'sponsor')).toBe('')
    expect(valeurInitiale(o, 'valeur.horizonMois')).toBe('12')
    expect(valeurInitiale(o, 'valeur.inconnu.profond')).toBe('')
  })
})

describe('construireModification', () => {
  const champs = champsEnEdition('initiative', TOUT_INI)
  it('la description vidée part comme texte vide (le schéma refuse null) ; les listes sont sans doublons', () => {
    const o = ini()
    const r = construireModification('initiative', champs, { ...toutesSaisies(o), corps: '', tags: 'a, b, a,  b ,c' }, o)
    expect(r.corps['champs']).toEqual({ corps: '', tags: ['a', 'b', 'c'] })
  })
  it('modifierObjet reçoit l\'empreinte lue avec la fiche ; jamais les commandes dédiées', () => {
    const o = ini()
    expect(construireModification('initiative', champs, { ...toutesSaisies(o), titre: 'X' }, o, 'emp-1').corps).toMatchObject({ empreinte: 'emp-1' })
    expect(construireModification('initiative', champs, { ...toutesSaisies(o), titre: 'X' }, o, null).corps).not.toHaveProperty('empreinte')
    const regle: ObjetApi = { id: 'REG-SAAS-02', type: 'regle', titre: 'Clause', statut: 'active', niveau: 'principe', force: 'obligatoire', verification: 'entretien', critere: 'x', applicabilite: [], source: null, corps: '' }
    const c = champsEnEdition('regle', ['titre'])
    expect(construireModification('regle', c, { titre: 'Autre' }, regle, 'emp-1').corps).toEqual({ id: 'REG-SAAS-02', titre: 'Autre' })
  })
  it('rien de changé : vide, aucun appel à faire', () => {
    const o = ini()
    expect(construireModification('initiative', champs, toutesSaisies(o), o)).toMatchObject({ vide: true, erreurs: [] })
  })
  it('n\'envoie que les champs changés, dans { id, champs } pour modifierObjet', () => {
    const o = ini()
    const r = construireModification('initiative', champs, { ...toutesSaisies(o), titre: '  Portail v2 ', sponsor: 'Direction commerciale', tags: 'a, c , ' }, o)
    expect(r.corps).toEqual({ id: 'INI-001', champs: { titre: 'Portail v2', sponsor: 'Direction commerciale', tags: ['a', 'c'] } })
  })
  it('un champ facultatif vidé passe à null, une liste vidée à [], un champ requis vidé est une erreur', () => {
    const o = ini({ sponsor: 'X' })
    const r = construireModification('initiative', champs, { ...toutesSaisies(o), sponsor: '', tags: '', titre: '  ' }, o)
    expect(r.erreurs).toEqual([{ cle: 'titre', code: 'requis' }])
    expect(r.corps['champs']).toMatchObject({ sponsor: null, tags: [] })
  })
  it('valeur : reconstruite depuis l\'actuelle, ce qu\'on n\'édite pas (nature…) est conservé', () => {
    const o = ini()
    const r = construireModification('initiative', champs, { ...toutesSaisies(o), 'valeur.valeurAttendue': 'Autre', 'valeur.horizonMois': '18' }, o)
    expect((r.corps['champs'] as Record<string, unknown>)['valeur']).toEqual({
      nature: ['gain_financier'], valeurAttendue: 'Autre', horizonMois: 18,
    })
  })
  it('plus de coût, de devise, d\'échéance, de début, de durée ni de champ calculé dans le formulaire (le budget et le serveur font foi)', () => {
    const cles = champsEnEdition('initiative', TOUT_INI.concat(['echeance', 'dateSouhaitee', 'dureeTrimestres', 'taille', 'chargeJh', 'accompagnementPct', 'confiance'])).map((c) => c.cle)
    expect(cles.filter((c) => /cout|devise|echeance|dateSouhaitee|dureeTrimestres|taille|chargeJh|accompagnementPct|confiance/.test(c))).toEqual([])
  })
  it('un coût déprécié encore porté par l\'objet n\'est jamais renvoyé (le serveur refuse valeur.cout)', () => {
    const o = ini({ valeur: { nature: ['gain_financier'], valeurAttendue: 'A', horizonMois: 12, cout: { build: 1, runAnnuel: 2, devise: 'EUR' } } })
    const r = construireModification('initiative', champs, { ...toutesSaisies(o), 'valeur.valeurAttendue': 'B' }, o)
    expect((r.corps['champs'] as { valeur: Record<string, unknown> }).valeur).not.toHaveProperty('cout')
  })
  it('un nombre invalide est une erreur ; une date reste une chaîne ISO', () => {
    const rev: ObjetApi = { id: 'REV-2026-09', type: 'instance', titre: 'DA', statut: 'planifiee', organe: 'design_authority', date: '2026-12-03', dureeMin: 90, membres: ['a'], tags: [] }
    const c = champsEnEdition('instance', ['date', 'dureeMin', 'membres'])
    const s = toutesSaisies(rev, c)
    expect(construireModification('instance', c, { ...s, dureeMin: 'longtemps' }, rev).erreurs).toEqual([{ cle: 'dureeMin', code: 'nombre_invalide' }])
    expect(construireModification('instance', c, { ...s, date: '2026-12-10', membres: joindrePersonnes(['a', 'b']) }, rev).corps).toEqual({ id: 'REV-2026-09', champs: { date: '2026-12-10', membres: ['a', 'b'] } })
  })
  it('règle : corps à plat pour modifierRegle', () => {
    const r: ObjetApi = { id: 'REG-SAAS-02', type: 'regle', titre: 'Clause', statut: 'active', niveau: 'principe', force: 'obligatoire', verification: 'entretien', critere: 'x', applicabilite: ['saas'], source: null, corps: '' }
    const c = champsEnEdition('regle', ['titre', 'force', 'applicabilite'])
    expect(construireModification('regle', c, { ...toutesSaisies(r, c), force: 'recommandee', applicabilite: 'saas, evolution' }, r).corps).toEqual({ id: 'REG-SAAS-02', force: 'recommandee', applicabilite: ['saas', 'evolution'] })
  })
})
