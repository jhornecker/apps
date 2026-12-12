import type { LecturePersonnesApi, LignePersonneApi, RoleUtilisateur } from '~/utils/utilisateurs'

const PERMIS = { permis: true } as const
const ligne = (id: string, nom: string, role: RoleUtilisateur | null, extra: Partial<LignePersonneApi> = {}): LignePersonneApi => ({
  id, nom, adresse: `${nom.toLowerCase().replace(' ', '.')}@bricodemo.exemple`, role, origine: 'sso', derniereConnexion: '2026-12-08T10:00:00.000Z', invitationEnvoyeeLe: null, moi: false,
  gestes: { changerRole: PERMIS, retirer: role === null ? { permis: false, raison: 'sans_role' } : PERMIS }, ...extra,
})

/** Lecture servie à un architecte seul de son rôle (maquette 01) : Camille est le dernier architecte, deux comptes SSO attendent un rôle. */
export const lectureArchitecte: LecturePersonnesApi = {
  client: 'Brico Démo',
  maintenant: '2026-12-11T12:00:00.000Z',
  moi: 'u-cam',
  domaines: ['bricodemo.exemple', 'it.bricodemo.exemple'],
  aTraiter: [
    ligne('u-man', 'Manon Leroy', null, { derniereConnexion: '2026-12-10T12:05:00.000Z' }),
    ligne('u-ant', 'Antoine Vidal', null, { derniereConnexion: '2026-12-08T12:00:00.000Z' }),
  ],
  personnes: [
    ligne('u-cam', 'Camille Durand', 'architecte', { moi: true, derniereConnexion: '2026-12-11T09:12:00.000Z', gestes: { changerRole: { permis: false, raison: 'dernier_architecte' }, retirer: { permis: false, raison: 'dernier_architecte' } } }),
    ligne('u-hug', 'Hugo Lambert', 'decideur', { derniereConnexion: '2026-12-10T17:40:00.000Z' }),
    ligne('u-jul', 'Julie Chevalier', 'lecteur', { origine: 'invite', derniereConnexion: '2026-12-02T10:00:00.000Z' }),
    ligne('u-lea', 'Léa Moreau', 'porteur'),
    ligne('u-nad', 'Nadia Perrin', 'lecteur', { origine: 'invite', derniereConnexion: null, invitationEnvoyeeLe: '2026-12-08T10:00:00.000Z' }),
  ],
  total: 5,
  filtres: [{ role: 'architecte', nombre: 1 }, { role: 'decideur', nombre: 1 }, { role: 'porteur', nombre: 1 }, { role: 'lecteur', nombre: 2 }],
  roles: ['architecte', 'decideur', 'porteur', 'lecteur'],
  roleParDefaut: 'lecteur',
}

/** Maquette 05 : l'architecte est seul, personne n'attend de rôle. */
export const lectureSeul: LecturePersonnesApi = {
  ...lectureArchitecte,
  aTraiter: [],
  personnes: [lectureArchitecte.personnes[0] as LignePersonneApi],
  total: 1,
  filtres: [{ role: 'architecte', nombre: 1 }, { role: 'decideur', nombre: 0 }, { role: 'porteur', nombre: 0 }, { role: 'lecteur', nombre: 0 }],
}
