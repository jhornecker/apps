import { randomUUID } from 'node:crypto'
import type { AnnuaireMemoire } from './memoire.ts'
import { nomApplication, type ApplicationsEntra } from './applications.ts'

/** Adaptateur `memoire` : création simulée (identifiants et secret fictifs), pour le mode dev sans tenant. */
export const applicationsMemoire = (annuaire: AnnuaireMemoire, maintenant: () => Date = () => new Date()): ApplicationsEntra & { readonly creees: ReadonlyMap<string, string> } => {
  const creees = new Map<string, string>() // objectId -> code
  return {
    creees,
    compteExiste: () => Promise.resolve(true),
    applicationDuCode: (code) => Promise.resolve([...creees.entries()].find(([, c]) => c === code)?.[0]),
    creerApplication: (a) => {
      const objectId = randomUUID()
      creees.set(objectId, a.code)
      const fin = new Date(maintenant().getTime())
      fin.setUTCMonth(fin.getUTCMonth() + 24)
      return Promise.resolve({ appId: randomUUID(), objectId, nom: nomApplication(a.nom, a.code), secret: `secret-fictif-${randomUUID()}`, secretExpire: fin.toISOString() })
    },
    attribuerPremierArchitecte: async (a) => {
      await annuaire.inviter({ code: a.code, appId: a.appId }, { adresse: a.adresse, nom: a.adresse, role: 'architecte' })
    },
    supprimerApplication: (a) => {
      creees.delete(a.objectId)
      return Promise.resolve()
    },
  }
}
