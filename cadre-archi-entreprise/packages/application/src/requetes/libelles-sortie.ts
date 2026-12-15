import type { NiveauFinDeSupport } from '@cadre/domaine'

// Libellés que le serveur rend à côté des valeurs codées lues par l'assistant (rejeu du 14 décembre : « dedans » et « hors_support » étaient recopiés tels quels).
// Du texte écrit par le code, jamais une donnée de l'utilisateur ; le code reste dans la sortie, c'est lui que les filtres comparent.

/** État d'un montant face à son enveloppe (portefeuille ou exercice). */
export type EtatEnveloppe = 'dedans' | 'depasse' | 'sans_enveloppe'
const ETAT_ENVELOPPE: Readonly<Record<EtatEnveloppe, string>> = { dedans: "dans l'enveloppe", depasse: "au-dessus de l'enveloppe", sans_enveloppe: 'sans enveloppe' }
export const libelleEtatEnveloppe = (etat: EtatEnveloppe | null): string | null => (etat === null ? null : ETAT_ENVELOPPE[etat])

/** Niveau de fin de support (RG-CRI-03) : même vocabulaire que l'écran. */
const NIVEAU_FIN_SUPPORT: Readonly<Record<NiveauFinDeSupport, string>> = { supportee: 'supportée', moins_de_2_ans: 'fin de support dans moins de 2 ans', hors_support: 'hors support' }
export const libelleNiveauFinSupport = (niveau: NiveauFinDeSupport | null): string | null => (niveau === null ? null : NIVEAU_FIN_SUPPORT[niveau])
