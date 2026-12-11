import { adresseDansDomaines, err, normaliserAdresse, ok, type PersonneAnnuaire, type Result } from '@cadre/domaine'
import type { AnnuairePersonnes, ErreurAnnuaire } from '../ports/annuaire-personnes.ts'

/** Annuaire en mémoire (tests et maquette) : les mêmes refus que le hub pour un compte inconnu ou déjà doté d'un rôle ; les règles de rôle sont celles des use cases. */
export class AnnuairePersonnesMemoire implements AnnuairePersonnes {
  readonly actif = true
  readonly #domaines: readonly string[]
  #personnes: PersonneAnnuaire[]
  /** Appels reçus (méthode, `par`) : les tests vérifient qu'un refus n'a rien appelé. */
  readonly appels: { readonly methode: string; readonly par: string }[] = []
  #indisponible = false

  constructor(personnes: readonly PersonneAnnuaire[] = [], domaines: readonly string[] = []) {
    this.#personnes = personnes.map((p) => ({ ...p }))
    this.#domaines = domaines
  }

  /** Simule une panne du fournisseur. */
  rendreIndisponible(indisponible = true): void {
    this.#indisponible = indisponible
  }
  domainesAutorises(): readonly string[] {
    return this.#domaines
  }
  async lister(): Promise<Result<readonly PersonneAnnuaire[], ErreurAnnuaire>> {
    if (this.#indisponible) return err({ code: 'annuaire_indisponible' })
    return ok(this.#personnes.filter((p) => adresseDansDomaines(p.adresse, this.#domaines)).map((p) => ({ ...p })))
  }
  async inviter(d: { adresse: string; nom: string; role: PersonneAnnuaire['role'] & string; par: string }): Promise<Result<PersonneAnnuaire, ErreurAnnuaire>> {
    this.appels.push({ methode: 'inviter', par: d.par })
    if (this.#indisponible) return err({ code: 'annuaire_indisponible' })
    const adresse = normaliserAdresse(d.adresse)
    if (adresse === undefined) return err({ code: 'personne_refusee', raison: 'adresse_invalide' })
    if (!adresseDansDomaines(adresse, this.#domaines)) return err({ code: 'personne_refusee', raison: 'domaine_non_autorise' })
    const existante = this.#personnes.find((p) => p.adresse === adresse)
    if (existante?.role !== undefined && existante.role !== null) return err({ code: 'personne_refusee', raison: 'deja_present' })
    if (existante !== undefined) {
      existante.role = d.role
      return ok({ ...existante })
    }
    const p: PersonneAnnuaire = { id: `u-${String(this.#personnes.length + 1).padStart(3, '0')}`, nom: d.nom, adresse, role: d.role, origine: 'invite', derniereConnexion: null, invitationEnvoyeeLe: '2026-12-11T09:00:00.000Z' }
    this.#personnes.push(p)
    return ok({ ...p })
  }
  async changerRole(id: string, role: PersonneAnnuaire['role'] & string, par: string): Promise<Result<PersonneAnnuaire, ErreurAnnuaire>> {
    this.appels.push({ methode: 'changerRole', par })
    if (this.#indisponible) return err({ code: 'annuaire_indisponible' })
    const p = this.#personnes.find((x) => x.id === id)
    if (p === undefined) return err({ code: 'personne_refusee', raison: 'personne_inconnue' })
    p.role = role
    return ok({ ...p })
  }
  async retirerAcces(id: string, par: string): Promise<Result<null, ErreurAnnuaire>> {
    this.appels.push({ methode: 'retirerAcces', par })
    if (this.#indisponible) return err({ code: 'annuaire_indisponible' })
    const p = this.#personnes.find((x) => x.id === id)
    if (p === undefined) return err({ code: 'personne_refusee', raison: 'personne_inconnue' })
    // Le compte reste chez le fournisseur : il perd seulement son rôle (il réapparaît « sans rôle » s'il venait du SSO).
    p.role = null
    return ok(null)
  }
}

/** Adaptateur `aucun` : pas d'annuaire configuré, l'écran est masqué ; toute demande répond « indisponible ». */
export class AnnuairePersonnesAucun implements AnnuairePersonnes {
  readonly actif = false
  domainesAutorises(): readonly string[] {
    return []
  }
  async lister(): Promise<Result<readonly PersonneAnnuaire[], ErreurAnnuaire>> {
    return err({ code: 'annuaire_indisponible' })
  }
  async inviter(): Promise<Result<PersonneAnnuaire, ErreurAnnuaire>> {
    return err({ code: 'annuaire_indisponible' })
  }
  async changerRole(): Promise<Result<PersonneAnnuaire, ErreurAnnuaire>> {
    return err({ code: 'annuaire_indisponible' })
  }
  async retirerAcces(): Promise<Result<null, ErreurAnnuaire>> {
    return err({ code: 'annuaire_indisponible' })
  }
}
