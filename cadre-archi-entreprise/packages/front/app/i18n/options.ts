import { createI18n, type I18nOptions } from 'vue-i18n'
import { LANGUE_PAR_DEFAUT, messages } from './messages'

/** Formats Intl nommés : les composants ne passent jamais d'options de format en dur. */
export const datetimeFormats = {
  fr: {
    court: { day: '2-digit', month: '2-digit', year: 'numeric' },
    /** Un seul format de date complète partout (UX-E27) : 17/12/2026. `long` et `jourUtc` en sont des alias. */
    long: { day: '2-digit', month: '2-digit', year: 'numeric' },
    jourUtc: { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' },
    mois: { month: 'long', year: 'numeric' },
    moisBref: { month: 'short', timeZone: 'UTC' },
    moisCourt: { month: 'short', year: '2-digit', timeZone: 'UTC' },
    heure: { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' },
    /** Jour et mois seuls (nom d'un snapshot automatique : « avant restauration du 06/01 »). */
    jourMois: { day: '2-digit', month: '2-digit' },
    /** Calendrier des instances : « lundi 30 novembre », « lun. », « 30 », « 30 novembre ». */
    jourSemaine: { weekday: 'long', day: 'numeric', month: 'long' },
    jourSemaineCourt: { weekday: 'short' },
    jourNumero: { day: 'numeric' },
    jourMoisLong: { day: 'numeric', month: 'long' },
    /** Jour, mois et heure sans l'année (historique de la campagne : « 10/01 09:12 »). */
    jourHeure: { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' },
    /** Écran Utilisateurs : heure seule (« 09:12 »), jour court avec l'année (« 9 déc. 2026 ») et sans (« 8 déc. »). */
    heureSeule: { hour: '2-digit', minute: '2-digit' },
    jourCourtAnnee: { day: '2-digit', month: '2-digit', year: 'numeric' },
    jourCourt: { day: 'numeric', month: 'short' },
  },
} satisfies I18nOptions['datetimeFormats']

export const numberFormats = {
  fr: {
    entier: { maximumFractionDigits: 0 },
    decimal: { minimumFractionDigits: 0, maximumFractionDigits: 2 },
    decimal1: { minimumFractionDigits: 0, maximumFractionDigits: 1 },
    /** Valeur sur 5 (niveau, moyenne des axes ; UX-E08, décision du 7 décembre 2026) : toujours un dixième (« 3,0 »), partout où elle s'affiche. */
    dixieme: { minimumFractionDigits: 1, maximumFractionDigits: 1 },
    /** Valeur d'un champ de saisie : jusqu'au millième (un montant en euros peut s'afficher en milliers). */
    saisie: { minimumFractionDigits: 0, maximumFractionDigits: 3 },
    montant: { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 },
    pourcentage: { style: 'percent', maximumFractionDigits: 0 },
    /** Consigne d'une mise à jour en masse (UX-E13-L4) : variation signée en pourcentage (« +10 % », « −5 % »), jamais un zéro signé. */
    variation_pourcent: { style: 'percent', signDisplay: 'exceptZero', maximumFractionDigits: 1 },
  },
} satisfies I18nOptions['numberFormats']

export const creerI18n = () =>
  createI18n({
    legacy: false,
    locale: LANGUE_PAR_DEFAUT,
    fallbackLocale: LANGUE_PAR_DEFAUT,
    messages,
    datetimeFormats,
    numberFormats,
    missingWarn: import.meta.dev === true,
    fallbackWarn: false,
  })
