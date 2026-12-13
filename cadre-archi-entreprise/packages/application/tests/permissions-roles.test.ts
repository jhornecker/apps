import { ROLES } from '@cadre/domaine'
import { describe, expect, it } from 'vitest'
import { PERMISSIONS, ROLES_LECTURE_GENERALE, ROLES_SANS_LECTURE_GENERALE } from '../src/securite/permissions.ts'

// TECH-E02-F05, étape 1 : un nouveau rôle n'hérite d'aucune lecture sans décision écrite.
describe('classement des rôles pour les lectures générales', () => {
  it('chaque rôle de ROLES est classé une fois : lecteur général ou exclu', () => {
    const classes = [...ROLES_LECTURE_GENERALE, ...ROLES_SANS_LECTURE_GENERALE]
    expect(classes.toSorted()).toEqual([...ROLES].toSorted())
    expect(new Set(classes).size).toBe(classes.length)
  })

  it('les lectures générales gardent exactement les rôles d\'avant la liste explicite (aucun changement de droit)', () => {
    expect(PERMISSIONS.lireFiche).toEqual(ROLES)
    expect(PERMISSIONS.listerObjets).toEqual(ROLES)
  })
})
