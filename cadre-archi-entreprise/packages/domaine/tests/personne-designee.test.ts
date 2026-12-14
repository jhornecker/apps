import { describe, expect, it } from 'vitest'
import { ActionRevue, Application, Capacite, Decision, Instance, TacheDecision, Enjeu, estPersonneDesignee, idAnnuaireDesigne, Initiative, Nc, nomPersonneDesignee, PersonneDesignee, referencePersonneDesignee } from '../src/index.ts'
import { EXEMPLES, INITIATIVE } from './fixtures/exemples.ts'

// Annuaire partout (LLD annuaire-partout § 4) : une personne désignée est un texte libre ou { annuaire: id }. Données fictives.
describe('PersonneDesignee', () => {
  it('accepte un texte libre (rogné) et la forme annuaire', () => {
    expect(PersonneDesignee.parse('  Inès Roux ')).toBe('Inès Roux')
    expect(PersonneDesignee.parse('Direction commerciale et ADV')).toBe('Direction commerciale et ADV')
    expect(PersonneDesignee.parse({ annuaire: 'u-ines' })).toEqual({ annuaire: 'u-ines' })
    expect(PersonneDesignee.parse({ annuaire: '8f3c2b1a-0d4e-4f6a-9b7c-1a2b3c4d5e6f' })).toEqual({ annuaire: '8f3c2b1a-0d4e-4f6a-9b7c-1a2b3c4d5e6f' })
  })
  it.each([
    ['texte vide', ''],
    ['texte d\'espaces', '   '],
    ['nombre', 3],
    ['objet vide', {}],
    ['identifiant vide', { annuaire: '' }],
    ['identifiant avec espace', { annuaire: 'u ines' }],
    ['identifiant avec séparateur', { annuaire: 'u-ines/../x' }],
    ['identifiant avec virgule', { annuaire: 'a,b' }],
    ['identifiant trop long', { annuaire: 'a'.repeat(129) }],
    ['champ en trop', { annuaire: 'u-ines', nom: 'Inès' }],
    ['identifiant non texte', { annuaire: 12 }],
  ])('refuse : %s', (_nom, valeur) => {
    expect(PersonneDesignee.safeParse(valeur).success).toBe(false)
  })
  it('la borne de 128 caractères est atteinte, pas dépassée', () => {
    expect(PersonneDesignee.safeParse({ annuaire: 'a'.repeat(128) }).success).toBe(true)
  })

  it('porte les cinq champs : porteur d\'initiative et d\'enjeu, responsable de NC, responsable métier de capacité, responsable d\'une action de revue', () => {
    const forme = { annuaire: 'u-ines' }
    expect(Initiative.parse({ ...INITIATIVE, porteur: forme }).porteur).toEqual(forme)
    expect(Initiative.parse({ ...INITIATIVE, porteur: 'Inès Roux' }).porteur).toBe('Inès Roux')
    expect(Enjeu.parse({ ...EXEMPLES.enjeu, porteur: forme }).porteur).toEqual(forme)
    expect(Nc.parse({ ...EXEMPLES.nc, responsable: forme }).responsable).toEqual(forme)
    expect(Capacite.parse({ ...EXEMPLES.capacite, responsableMetier: forme }).responsableMetier).toEqual(forme)
    expect(ActionRevue.parse({ libelle: 'Livrer', responsable: forme, echeance: '2027-01-15', statut: 'a_faire' }).responsable).toEqual(forme)
  })
  it('l\'initiative garde son sponsor en texte : la forme annuaire y est refusée', () => {
    expect(Initiative.safeParse({ ...INITIATIVE, sponsor: { annuaire: 'u-ines' } }).success).toBe(false)
  })
  it('le responsable d\'une action de revue garde sa borne de 200 caractères pour le texte', () => {
    const action = { libelle: 'Livrer', echeance: '2027-01-15', statut: 'a_faire' }
    expect(ActionRevue.safeParse({ ...action, responsable: 'x'.repeat(200) }).success).toBe(true)
    expect(ActionRevue.safeParse({ ...action, responsable: 'x'.repeat(201) }).success).toBe(false)
  })
  it('un porteur à plat reste valide et vaut le texte d\'avant (aucune migration)', () => {
    expect(Initiative.parse({ ...INITIATIVE, porteur: 'm.martin' }).porteur).toBe('m.martin')
  })

  it('nom affiché : texte, nom d\'annuaire, repli sur l\'identifiant, nul si absent', () => {
    const noms = { 'u-ines': { nom: 'Inès Roux' } }
    expect(nomPersonneDesignee('Direction commerciale', noms)).toBe('Direction commerciale')
    expect(nomPersonneDesignee({ annuaire: 'u-ines' }, noms)).toBe('Inès Roux')
    expect(nomPersonneDesignee({ annuaire: 'u-x' }, noms)).toBe('u-x')
    expect(nomPersonneDesignee({ annuaire: 'u-ines' })).toBe('u-ines')
    expect(nomPersonneDesignee(null, noms)).toBeNull()
    expect(idAnnuaireDesigne({ annuaire: 'u-ines' })).toBe('u-ines')
    expect(idAnnuaireDesigne('Inès Roux')).toBeNull()
    expect(referencePersonneDesignee({ annuaire: 'u-ines' })).toBe('u-ines')
  })
  it('désigne l\'utilisateur par son identifiant de session ou d\'annuaire', () => {
    expect(estPersonneDesignee('m.martin', 'm.martin')).toBe(true)
    expect(estPersonneDesignee({ annuaire: 'u-ines' }, 'm.martin', 'u-ines')).toBe(true)
    expect(estPersonneDesignee({ annuaire: 'u-ines' }, 'm.martin', undefined)).toBe(false)
    expect(estPersonneDesignee(null, 'm.martin')).toBe(false)
  })
})

// Annuaire partout, suite (LLD annuaire-partout-suite § 2.2) : décideur, tâche d'ADR, membres d'une instance, responsables d'une application.
describe('PersonneDesignee : champs de la suite', () => {
  const forme = { annuaire: 'u-ines' }
  it('Decision.decideur : texte libre ou annuaire, jamais vide', () => {
    expect(Decision.parse({ ...EXEMPLES.decision, decideur: forme }).decideur).toEqual(forme)
    expect(Decision.parse({ ...EXEMPLES.decision, decideur: ' DSI ' }).decideur).toBe('DSI')
    expect(Decision.safeParse({ ...EXEMPLES.decision, decideur: '  ' }).success).toBe(false)
    expect(Decision.safeParse({ ...EXEMPLES.decision, decideur: { annuaire: 'u ines' } }).success).toBe(false)
  })
  it('TacheDecision.responsable : texte libre ou annuaire', () => {
    const tache = { id: 'T-01', libelle: 'Compléter', echeance: '2027-01-15', creeLe: '2026-12-01', creePar: 'a.durand' }
    expect(TacheDecision.parse({ ...tache, responsable: forme }).responsable).toEqual(forme)
    expect(TacheDecision.parse({ ...tache, responsable: 'k.leroy' }).responsable).toBe('k.leroy')
    expect(TacheDecision.safeParse({ ...tache, responsable: '' }).success).toBe(false)
  })
  it('Instance.membres : une liste mêlant textes libres et références d\'annuaire', () => {
    const lu = Instance.parse({ ...EXEMPLES.instance, membres: ['a.durand', forme, ' Direction '] })
    expect(lu.membres).toEqual(['a.durand', forme, 'Direction'])
    expect(Instance.safeParse({ ...EXEMPLES.instance, membres: [{ annuaire: '' }] }).success).toBe(false)
    expect(Instance.safeParse({ ...EXEMPLES.instance, membres: [''] }).success).toBe(false)
  })
  it('Application.responsableMetier et responsableIt : texte, annuaire ou nul', () => {
    const lu = Application.parse({ ...EXEMPLES.application, responsableMetier: forme, responsableIt: 'DSI' })
    expect(lu.responsableMetier).toEqual(forme)
    expect(lu.responsableIt).toBe('DSI')
    expect(Application.parse({ ...EXEMPLES.application, responsableMetier: null }).responsableMetier).toBeNull()
    expect(Application.safeParse({ ...EXEMPLES.application, responsableIt: { annuaire: 'a b' } }).success).toBe(false)
  })
})
