import type { LectureTjmApi } from '~/utils/tjm'

/**
 * Lecture `GET /daily-rates` du monde fictif des écrans validés : global 520 / 680 ; Digital interne 560 ; Finance externe 640 ; l'équipe Portail (Digital) a son externe
 * 610, l'équipe Comptabilité (Finance) son interne 500. Les valeurs résolues sont celles que le serveur rendrait (jamais recalculées dans le front).
 */
export const lectureTjm = (surcharge: Partial<LectureTjmApi> = {}): LectureTjmApi => ({
  global: { interne: 520, externe: 680 },
  globalResolu: { interne: { valeur: 520, origine: 'global' }, externe: { valeur: 680, origine: 'global' } },
  portefeuilles: [
    { code: 'digital', libelle: 'Digital', propre: { interne: 560, externe: null }, resolu: { interne: { valeur: 560, origine: 'portefeuille' }, externe: { valeur: 680, origine: 'global' } } },
    { code: 'finance', libelle: 'Finance', propre: { interne: null, externe: 640 }, resolu: { interne: { valeur: 520, origine: 'global' }, externe: { valeur: 640, origine: 'portefeuille' } } },
    { code: 'data', libelle: 'Data', propre: { interne: null, externe: null }, resolu: { interne: { valeur: 520, origine: 'global' }, externe: { valeur: 680, origine: 'global' } } },
  ],
  equipes: [
    { code: 'portail', libelle: 'Équipe Portail', portefeuille: 'digital', active: true, propre: { interne: null, externe: 610 }, resolu: { interne: { valeur: 560, origine: 'portefeuille' }, externe: { valeur: 610, origine: 'equipe' } } },
    { code: 'comptabilite', libelle: 'Équipe Comptabilité', portefeuille: 'finance', active: true, propre: { interne: 500, externe: null }, resolu: { interne: { valeur: 500, origine: 'equipe' }, externe: { valeur: 640, origine: 'portefeuille' } } },
  ],
  surcharges: { portefeuilles: 2, equipes: 2 },
  modifiable: true,
  erreur: null,
  source: 'fichier',
  ...surcharge,
})

/** Refus du serveur tel que le client le reçoit (`FetchError` : `data.erreur`). */
export const refusServeur = (erreur: { code: string; detail?: string; chemin?: string }): Error => Object.assign(new Error('refus'), { statusCode: 400, data: { erreur } })
