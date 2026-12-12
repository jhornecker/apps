import { masquerAdresse, type Journal } from '../journal.ts'
import { adresseDansDomaines, normaliserAdresse } from './domaines.ts'
import { ErreurAnnuaire, estRole, type Annuaire, type ApplicationClient, type Personne, type Role } from './port.ts'

/**
 * Règles de l'annuaire du hub (LLD § 2.4 bis), indépendantes de l'adaptateur : domaines du client, dernier architecte, propre
 * rôle, journal. Le client (code, application, domaines) vient TOUJOURS du jeton de l'appelant, jamais d'un paramètre libre.
 */

export type ClientAnnuaire = ApplicationClient & { readonly domaines: readonly string[] }

export type CodeRefus =
  | 'domaine_non_autorise'
  | 'adresse_invalide'
  | 'nom_invalide'
  | 'role_invalide'
  | 'par_requis'
  | 'dernier_architecte'
  | 'propre_role'
  | 'deja_present'
  | 'personne_inconnue'
  | 'annuaire_indisponible'
  | 'annuaire_refuse'
  | 'annuaire_mal_configure'

const STATUTS: Readonly<Record<CodeRefus, number>> = {
  domaine_non_autorise: 422,
  adresse_invalide: 422,
  nom_invalide: 422,
  role_invalide: 422,
  par_requis: 400,
  dernier_architecte: 409,
  propre_role: 409,
  deja_present: 409,
  personne_inconnue: 404,
  annuaire_indisponible: 502,
  annuaire_refuse: 502,
  annuaire_mal_configure: 502,
}

export class RefusAnnuaire extends Error {
  readonly code: CodeRefus
  readonly statut: number
  constructor(code: CodeRefus, message: string) {
    super(message)
    this.code = code
    this.statut = STATUTS[code]
  }
}

const MESSAGES: Readonly<Record<CodeRefus, string>> = {
  domaine_non_autorise: 'Cette adresse n\'est pas dans les domaines de messagerie autorisés du client.',
  adresse_invalide: 'Adresse de courriel invalide.',
  nom_invalide: 'Nom attendu (1 à 200 caractères).',
  role_invalide: 'Rôle attendu : architecte, decideur, responsable_production, porteur ou lecteur.',
  par_requis: 'L\'identifiant de la personne qui agit (par) est requis.',
  dernier_architecte: 'Le dernier architecte du client ne peut être ni retiré ni rétrogradé.',
  propre_role: 'On ne peut pas retirer son propre rôle d\'architecte.',
  deja_present: 'Cette personne a déjà un rôle sur ce client.',
  personne_inconnue: 'Personne inconnue pour ce client.',
  annuaire_indisponible: 'L\'annuaire du CIAM est indisponible.',
  annuaire_refuse: 'L\'annuaire du CIAM a refusé la demande.',
  annuaire_mal_configure: 'L\'application du client est mal configurée dans le CIAM (rôles d\'application absents).',
}

export const refus = (code: CodeRefus): RefusAnnuaire => new RefusAnnuaire(code, MESSAGES[code])

const depuisAnnuaire = (e: unknown): RefusAnnuaire => {
  if (e instanceof RefusAnnuaire) return e
  if (e instanceof ErreurAnnuaire) {
    // Cause technique pour l'exploitant (console du hub) : les messages d'ErreurAnnuaire ne portent ni secret ni adresse.
    if (e.code !== 'introuvable') console.warn(`Annuaire (${e.code}) : ${e.message}`)
    if (e.code === 'introuvable') return refus('personne_inconnue')
    if (e.code === 'mal_configure') return refus('annuaire_mal_configure')
    return refus(e.code === 'refuse' ? 'annuaire_refuse' : 'annuaire_indisponible')
  }
  return refus('annuaire_indisponible')
}

const memePersonne = (p: Personne, par: string): boolean => {
  const x = par.trim().toLowerCase()
  return x === p.id.toLowerCase() || x === p.adresse.toLowerCase()
}

export type ServiceAnnuaire = {
  readonly lister: (c: ClientAnnuaire) => Promise<readonly Personne[]>
  readonly inviter: (c: ClientAnnuaire, e: { adresse: unknown; nom: unknown; role: unknown; par: string | undefined }) => Promise<Personne>
  readonly changerRole: (c: ClientAnnuaire, id: string, e: { role: unknown; par: string | undefined }) => Promise<Personne>
  readonly retirer: (c: ClientAnnuaire, id: string, e: { par: string | undefined }) => Promise<void>
}

export const serviceAnnuaire = (annuaire: Annuaire, journal: Journal): ServiceAnnuaire => {
  const lister = async (c: ClientAnnuaire): Promise<readonly Personne[]> => {
    try {
      const toutes = await annuaire.lister(c, c.domaines)
      // Défense en profondeur : même si l'adaptateur renvoie trop, seuls les comptes des domaines du client sortent.
      return toutes.filter((p) => adresseDansDomaines(p.adresse, c.domaines))
    } catch (e) {
      throw depuisAnnuaire(e)
    }
  }

  /** Journalise puis relance un refus métier (409, 422) : une tentative refusée est elle aussi tracée. */
  const tracerRefus = async (c: ClientAnnuaire, action: string, par: string | undefined, r: RefusAnnuaire, detail: string): Promise<never> => {
    if (par !== undefined && r.statut < 500) await journal.ajouter({ qui: { type: 'cadre', id: par }, client: c.code, action: 'personne.refus', detail: `${action} refusé (${r.code}) ${detail}`.trim() })
    throw r
  }

  const exigerPar = (par: string | undefined): string => {
    const v = par?.trim() ?? ''
    if (v === '' || v.length > 200) throw refus('par_requis')
    return v
  }

  /** Retrouve la personne ET vérifie qu'elle relève des domaines du client (jamais d'accès à un compte d'un autre client). */
  const trouver = async (c: ClientAnnuaire, id: string): Promise<Personne> => {
    let p: Personne | undefined
    try {
      p = await annuaire.obtenir(c, id)
    } catch (e) {
      throw depuisAnnuaire(e)
    }
    if (p === undefined || !adresseDansDomaines(p.adresse, c.domaines)) throw refus('personne_inconnue')
    return p
  }

  const verifierQuitteArchitecte = async (c: ClientAnnuaire, cible: Personne, par: string): Promise<void> => {
    if (cible.role !== 'architecte') return
    const architectes = (await lister(c)).filter((p) => p.role === 'architecte')
    if (architectes.length <= 1) throw refus('dernier_architecte')
    if (memePersonne(cible, par)) throw refus('propre_role')
  }

  return {
    lister,

    inviter: async (c, e) => {
      const par = exigerPar(e.par)
      const adresse = typeof e.adresse === 'string' ? normaliserAdresse(e.adresse) : undefined
      const masque = adresse !== undefined ? masquerAdresse(adresse) : typeof e.adresse === 'string' ? masquerAdresse(e.adresse.trim().toLowerCase()) : '***'
      try {
        if (adresse === undefined) throw refus('adresse_invalide')
        if (!adresseDansDomaines(adresse, c.domaines)) throw refus('domaine_non_autorise')
        const nom = typeof e.nom === 'string' ? e.nom.trim() : ''
        if (nom === '' || nom.length > 200 || /[\r\n]/.test(nom)) throw refus('nom_invalide')
        if (!estRole(e.role)) throw refus('role_invalide')
        const role: Role = e.role
        const existante = (await lister(c)).find((p) => p.adresse === adresse)
        if (existante?.role !== undefined && existante.role !== null) throw refus('deja_present')
        let p: Personne
        try {
          p = await annuaire.inviter(c, { adresse, nom, role })
        } catch (err) {
          throw depuisAnnuaire(err)
        }
        await journal.ajouter({ qui: { type: 'cadre', id: par }, client: c.code, action: 'personne.inviter', detail: `${masque} · rôle : ${role}` })
        return p
      } catch (err) {
        if (err instanceof RefusAnnuaire) return tracerRefus(c, 'invitation', par, err, masque)
        throw err
      }
    },

    changerRole: async (c, id, e) => {
      const par = exigerPar(e.par)
      try {
        if (!estRole(e.role)) throw refus('role_invalide')
        const role: Role = e.role
        const cible = await trouver(c, id)
        if (cible.role === role) return cible
        if (cible.role === 'architecte') await verifierQuitteArchitecte(c, cible, par)
        let p: Personne
        try {
          p = await annuaire.changerRole(c, id, role)
        } catch (err) {
          throw depuisAnnuaire(err)
        }
        await journal.ajouter({ qui: { type: 'cadre', id: par }, client: c.code, action: 'personne.role', detail: `${masquerAdresse(cible.adresse)} · ${cible.role ?? 'sans rôle'} → ${role}` })
        return p
      } catch (err) {
        if (err instanceof RefusAnnuaire) return tracerRefus(c, 'changement de rôle', par, err, '')
        throw err
      }
    },

    retirer: async (c, id, e) => {
      const par = exigerPar(e.par)
      try {
        const cible = await trouver(c, id)
        if (cible.role === null) return
        if (cible.role === 'architecte') await verifierQuitteArchitecte(c, cible, par)
        try {
          await annuaire.retirerAcces(c, id)
        } catch (err) {
          throw depuisAnnuaire(err)
        }
        await journal.ajouter({ qui: { type: 'cadre', id: par }, client: c.code, action: 'personne.retirer', detail: `${masquerAdresse(cible.adresse)} · accès retiré (rôle : ${cible.role})` })
      } catch (err) {
        if (err instanceof RefusAnnuaire) return tracerRefus(c, 'retrait d\'accès', par, err, '')
        throw err
      }
    },
  }
}
