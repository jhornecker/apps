import { AnnuairePersonnesMemoire } from '@cadre/application'
import type { PersonneAnnuaire } from '@cadre/domaine'

/**
 * Paramétrage > Utilisateurs (UX-E15-F07) : personnes fictives du client « Brico Démo » (écrans validés 01 à 05). Exception maquette : l'annuaire est
 * en mémoire (le vrai passe par le hub) ; le compte « moi » est l'architecte de la maquette (`a.durand`), seul architecte : « dernier architecte ».
 */
export const NOM_CLIENT_MAQUETTE = 'Brico Démo'
export const DOMAINES_MAQUETTE: readonly string[] = ['bricodemo.exemple', 'it.bricodemo.exemple']

const p = (id: string, nom: string, adresse: string, role: PersonneAnnuaire['role'], extra: Partial<PersonneAnnuaire> = {}): PersonneAnnuaire => ({
  id, nom, adresse, role, origine: 'sso', derniereConnexion: null, invitationEnvoyeeLe: null, ...extra,
})

export const personnesMaquette = (): PersonneAnnuaire[] => [
  p('a.durand', 'Camille Durand', 'camille.durand@bricodemo.exemple', 'architecte', { derniereConnexion: '2026-11-29T08:12:00.000Z' }),
  p('u-hugo', 'Hugo Lambert', 'hugo.lambert@bricodemo.exemple', 'decideur', { derniereConnexion: '2026-11-28T16:40:00.000Z' }),
  p('u-remi', 'Rémi Garnier', 'remi.garnier@bricodemo.exemple', 'responsable_production', { derniereConnexion: '2026-11-27T17:20:00.000Z' }),
  p('u-ines', 'Inès Roux', 'ines.roux@it.bricodemo.exemple', 'porteur', { derniereConnexion: '2026-11-27T10:00:00.000Z' }),
  p('u-julie', 'Julie Chevalier', 'julie.chevalier@bricodemo.exemple', 'lecteur', { origine: 'invite', derniereConnexion: '2026-11-20T10:00:00.000Z' }),
  p('u-karim', 'Karim Benali', 'karim.benali@bricodemo.exemple', 'decideur', { derniereConnexion: '2026-11-25T09:30:00.000Z' }),
  p('u-lea', 'Léa Moreau', 'lea.moreau@bricodemo.exemple', 'porteur', { derniereConnexion: '2026-11-26T14:00:00.000Z' }),
  p('u-nadia', 'Nadia Perrin', 'nadia.perrin@bricodemo.exemple', 'lecteur', { origine: 'invite', invitationEnvoyeeLe: '2026-11-24T10:00:00.000Z' }),
  p('u-paul', 'Paul Fabre', 'paul.fabre@bricodemo.exemple', 'lecteur', { derniereConnexion: '2026-11-18T11:00:00.000Z' }),
  p('u-sophie', 'Sophie Martin', 'sophie.martin@bricodemo.exemple', 'porteur', { derniereConnexion: '2026-11-28T09:00:00.000Z' }),
  p('u-thomas', 'Thomas Girard', 'thomas.girard@it.bricodemo.exemple', 'porteur', { derniereConnexion: '2026-11-22T15:00:00.000Z' }),
  p('u-manon', 'Manon Leroy', 'manon.leroy@bricodemo.exemple', null, { derniereConnexion: '2026-11-28T12:05:00.000Z' }),
  p('u-antoine', 'Antoine Vidal', 'antoine.vidal@it.bricodemo.exemple', null, { derniereConnexion: '2026-11-26T12:00:00.000Z' }),
  // Personnes de l'idéation (UX-E17), sans rôle : un seul registre pour la maquette. Les directions viennent de l'annuaire, jamais d'une saisie dans Cadre.
  p('c.lefevre', 'Chloé Lefèvre', 'chloe.lefevre@bricodemo.exemple', null, { direction: 'Direction commerciale' }),
  p('m.pinel', 'Marc Pinel', 'marc.pinel@bricodemo.exemple', null, { direction: 'Magasins' }),
  p('s.benali', 'Sonia Benali', 'sonia.benali@bricodemo.exemple', null, { direction: 'Logistique' }),
  // Personnes citées par le jeu (porteurs, responsables, auteurs des seeds) : toute personne citée par le jeu est dans l'annuaire (LLD annuaire-partout-suite § 2.3).
  p('l.petit', 'Laure Petit', 'laure.petit@bricodemo.exemple', null, { direction: 'Finance' }),
  p('j.roux', 'Julien Roux', 'julien.roux@bricodemo.exemple', null, { direction: 'Opérations' }),
  p('a.dubois', 'Alice Dubois', 'alice.dubois@it.bricodemo.exemple', null),
  // Personnes du bandeau de la maquette (une par rôle) : même registre, le rôle vient d'ici et nulle part ailleurs.
  p('c.bernard', 'Claire Bernard', 'claire.bernard@bricodemo.exemple', 'decideur'),
  p('m.martin', 'Marc Martin', 'marc.martin@bricodemo.exemple', 'porteur'),
  p('k.leroy', 'Karine Leroy', 'karine.leroy@bricodemo.exemple', 'lecteur'),
  p('e.moreau', 'Élise Moreau', 'elise.moreau@bricodemo.exemple', 'lecteur'),
  p('p.lambert', 'Pierre Lambert', 'pierre.lambert@bricodemo.exemple', 'responsable_production'),
]

export const creerAnnuaireMaquette = (): AnnuairePersonnesMemoire => new AnnuairePersonnesMemoire(personnesMaquette(), DOMAINES_MAQUETTE)

/** Personne désignée d'un jeu ou d'un scénario : un identifiant de l'annuaire de la maquette passe en forme `{ annuaire: id }`, un texte libre (direction, nom externe) reste un texte. */
export const designeeMaquette = <T>(valeur: T): T | { annuaire: string } => (typeof valeur === 'string' && personnesMaquette().some((x) => x.id === valeur) ? { annuaire: valeur } : valeur)
