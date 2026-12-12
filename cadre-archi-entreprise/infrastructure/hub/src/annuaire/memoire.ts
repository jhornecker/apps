import { randomUUID } from 'node:crypto'
import { adresseDansDomaines, normaliserAdresse } from './domaines.ts'
import { ErreurAnnuaire, type Annuaire, type ApplicationClient, type Personne, type Role } from './port.ts'

/**
 * Adaptateur `memoire` : un annuaire fictif dans le processus (tests, mode dev). Il imite le CIAM : les comptes sont globaux
 * (un compte peut exister « sans rôle »), les rôles sont attribués PAR APPLICATION.
 */

type Compte = { id: string; adresse: string; nom: string }

export type AnnuaireMemoire = Annuaire & {
  /** Ajoute un compte du CIAM (ex. arrivé par SSO), éventuellement avec un rôle sur une application. */
  readonly semer: (c: { adresse: string; nom: string }, attribution?: { appId: string; role: Role }) => string
}

export const annuaireMemoire = (): AnnuaireMemoire => {
  const comptes = new Map<string, Compte>()
  const roles = new Map<string, Role>() // clé : `${appId}\u0000${idCompte}`
  const cle = (app: ApplicationClient, id: string): string => `${app.appId}\u0000${id}`
  const vue = (app: ApplicationClient, c: Compte): Personne => ({ id: c.id, adresse: c.adresse, nom: c.nom, role: roles.get(cle(app, c.id)) ?? null })

  const semer: AnnuaireMemoire['semer'] = (c, attribution) => {
    const adresse = normaliserAdresse(c.adresse)
    if (adresse === undefined) throw new Error('adresse invalide')
    const id = randomUUID()
    comptes.set(id, { id, adresse, nom: c.nom })
    if (attribution !== undefined) roles.set(`${attribution.appId}\u0000${id}`, attribution.role)
    return id
  }

  return {
    semer,
    lister: (app, domaines) => Promise.resolve([...comptes.values()].filter((c) => adresseDansDomaines(c.adresse, domaines)).map((c) => vue(app, c))),
    obtenir: (app, id) => {
      const c = comptes.get(id)
      return Promise.resolve(c === undefined ? undefined : vue(app, c))
    },
    inviter: (app, p) => {
      const adresse = normaliserAdresse(p.adresse)
      if (adresse === undefined) return Promise.reject(new ErreurAnnuaire('refuse', 'adresse invalide'))
      const c = [...comptes.values()].find((x) => x.adresse === adresse) ?? comptes.get(semer({ adresse, nom: p.nom }))
      if (c === undefined) return Promise.reject(new ErreurAnnuaire('indisponible', 'compte non créé'))
      roles.set(cle(app, c.id), p.role)
      return Promise.resolve(vue(app, c))
    },
    changerRole: (app, id, role) => {
      const c = comptes.get(id)
      if (c === undefined) return Promise.reject(new ErreurAnnuaire('introuvable', 'personne inconnue'))
      roles.set(cle(app, id), role)
      return Promise.resolve(vue(app, c))
    },
    retirerAcces: (app, id) => {
      if (!comptes.has(id)) return Promise.reject(new ErreurAnnuaire('introuvable', 'personne inconnue'))
      roles.delete(cle(app, id))
      return Promise.resolve()
    },
  }
}
