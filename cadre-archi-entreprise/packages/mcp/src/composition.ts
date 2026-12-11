import {
  composerUseCases, creerRegistre, FabriqueGabaritsMemoire, JournalEnvoisMemoire, LecteurClasseurMemoire, LecteurDocumentsMemoire, NotificationMemoire,
  ParametrageNotificationsMemoire, RenduFactice, StockageDocumentsMemoire, ZonePreparationMemoire,
  type DepotObjets, type DepotLots, type DepsApplication, type Horloge, type Identite, type Index, type JournalAcces, type Registre,
} from '@cadre/application'
import type { Extension } from '@cadre/domaine'
import { DepotLectureSeule } from './depot-lecture-seule.ts'

/**
 * Registre d'outils lié à **une identité** : les use cases sont composés pour le porteur du jeton, donc chaque outil s'exécute avec
 * son rôle et le contrôle d'accès du use case (aucun compte de service, aucun contournement).
 *
 * `composerUseCases` exige toutes les dépendances de l'application. Le serveur n'en utilise que quelques-unes (dépôt en lecture
 * seule, index, horloge, journal des refus) ; les autres sont des adaptateurs **inertes** (en mémoire, jamais joints à l'extérieur) :
 * le registre ne lance que des use cases de lecture, qui ne les touchent pas.
 */
/**
 * Use cases d'écriture par lots, composés pour une identité : **seul** chemin d'écriture du MCP. Le dépôt est le dépôt complet (celui de l'API) : les écritures
 * passent par les commandes de l'application, qui contrôlent le rôle du porteur ; aucun outil n'écrit autrement. À monter dans le processus qui écrit (un seul).
 */
export const fabriqueCasLots = (base: { depot: DepotObjets; index: Index; horloge: Horloge; journal: JournalAcces; lots: DepotLots; extensions?: readonly Extension[] | undefined }) => {
  const inertes = {
    documents: new StockageDocumentsMemoire(), preparation: new ZonePreparationMemoire(), lecteur: new LecteurClasseurMemoire(), lecteurDocuments: new LecteurDocumentsMemoire(),
    gabarits: new FabriqueGabaritsMemoire(), rendu: new RenduFactice(), notification: new NotificationMemoire(), parametrage: new ParametrageNotificationsMemoire(),
    envois: new JournalEnvoisMemoire(), courrier: { lienBase: 'https://inactif.invalide', langue: 'fr' },
  }
  return (identite: Identite) => composerUseCases({ ...inertes, ...base, identite, extensions: base.extensions } as DepsApplication)
}

export const fabriqueRegistre = (base: { depot: DepotObjets; index: Index; horloge: Horloge; journal: JournalAcces; extensions?: readonly Extension[] | undefined }) => {
  const inertes = {
    documents: new StockageDocumentsMemoire(),
    preparation: new ZonePreparationMemoire(),
    lecteur: new LecteurClasseurMemoire(),
    lecteurDocuments: new LecteurDocumentsMemoire(),
    gabarits: new FabriqueGabaritsMemoire(),
    rendu: new RenduFactice(),
    notification: new NotificationMemoire(),
    parametrage: new ParametrageNotificationsMemoire(),
    envois: new JournalEnvoisMemoire(),
    courrier: { lienBase: 'https://inactif.invalide', langue: 'fr' },
  }
  const depot = new DepotLectureSeule(base.depot)
  return (identite: Identite): Registre => {
    const deps: DepsApplication = { ...inertes, depot, index: base.index, horloge: base.horloge, journal: base.journal, identite, extensions: base.extensions }
    return creerRegistre(composerUseCases(deps), base.extensions)
  }
}
