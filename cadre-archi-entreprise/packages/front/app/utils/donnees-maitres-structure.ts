/**
 * Structure d'une donnée maître (maquette, 17 déc.) : l'agrégat (la donnée) et les Value objects qui lui sont rattachés, avec les références vers
 * d'autres données maîtres. SIMULÉ côté front : le serveur ne sert pas encore cette structure (LLD à écrire). Rien ne persiste au-delà de la session.
 * Ce fichier ne contient que des données fictives du jeu de la maquette et des fonctions pures d'édition.
 */
export type Cardinalite = 'un' | 'un_n' | 'zero_n'
export const CARDINALITES: readonly Cardinalite[] = ['un', 'un_n', 'zero_n']
export type ValueObject = { cle: string; nom: string; cardinalite: Cardinalite; attributs: string[] }
export type Structure = { attributs: string[]; valueObjects: ValueObject[]; references: string[] }

const vo = (nom: string, cardinalite: Cardinalite, attributs: string[]): ValueObject => ({ cle: nom.toLowerCase().normalize('NFD').replaceAll(/[̀-ͯ]/g, '').replaceAll(/\W+/g, '_'), nom, cardinalite, attributs })
const adresse = vo('Adresse', 'un_n', ['Rue, complément', 'Code postal, ville', 'Pays', 'Usage : postale, facturation'])
const contact = vo('Contact', 'zero_n', ['Email', 'Téléphone', 'Canal préféré'])

/** Structures fictives des données maîtres de la maquette, par titre. */
const CATALOGUE: Record<string, Structure> = {
  client: { attributs: ['Identifiant client (clé)', 'Type : entreprise ou particulier', 'Statut : actif, inactif', 'Date de création'], valueObjects: [vo('Identité', 'un', ['Raison sociale', 'SIRET', 'Secteur']), adresse, contact, vo('Consentement', 'zero_n', ['Finalité', 'Date', 'Statut : accordé, retiré'])], references: ['Commande', 'Contrat'] },
  commande: { attributs: ['Numéro de commande (clé)', 'Date de commande', 'Statut : en cours, livrée'], valueObjects: [vo('Ligne de commande', 'un_n', ['Produit', 'Quantité', 'Prix unitaire']), vo('Livraison', 'un', ['Adresse de livraison', 'Date prévue', 'Transporteur']), vo('Conditions de paiement', 'un', ['Échéance', 'Mode de règlement'])], references: ['Client', 'Produit'] },
  produit: { attributs: ['Référence (clé)', 'Libellé', 'Statut : actif, retiré'], valueObjects: [vo('Gamme', 'un', ['Famille', 'Sous-famille']), vo('Tarif', 'un_n', ['Prix', 'Devise', 'Début de validité']), vo('Disponibilité', 'un', ['Stock', 'Délai de réappro.'])], references: [] },
  distributeur: { attributs: ['Identifiant distributeur (clé)', 'Statut : actif, suspendu'], valueObjects: [vo('Identité', 'un', ['Raison sociale', 'SIRET']), vo('Zone', 'un_n', ['Région', 'Pays']), vo('Conditions commerciales', 'un', ['Remise', 'Franco de port'])], references: ['Contrat'] },
  facture: { attributs: ['Numéro de facture (clé)', 'Date d\u2019émission', 'Statut : émise, payée, relancée'], valueObjects: [vo('Montant', 'un', ['Hors taxe', 'TVA', 'Devise']), vo('Relance', 'zero_n', ['Date', 'Niveau'])], references: ['Client', 'Commande'] },
  contrat: { attributs: ['Numéro de contrat (clé)', 'Statut : en cours, échu'], valueObjects: [vo('Durée', 'un', ['Début', 'Fin', 'Reconduction']), vo('Clause', 'un_n', ['Type', 'Texte résumé']), vo('Échéance', 'zero_n', ['Date', 'Objet'])], references: ['Distributeur'] },
  utilisateur: { attributs: ['Identifiant (clé)', 'Statut : actif, bloqué'], valueObjects: [vo('Identité', 'un', ['Nom, prénom', 'Email professionnel']), vo('Droit d\u2019accès', 'un_n', ['Application', 'Profil'])], references: [] },
  document: { attributs: ['Identifiant du document (clé)', 'Type', 'Date de dépôt'], valueObjects: [vo('Fichier', 'un', ['Nom', 'Format', 'Taille']), vo('Classement', 'un_n', ['Dossier', 'Mots-clés'])], references: ['Client', 'Contrat'] },
  prestataire: { attributs: ['Identifiant prestataire (clé)', 'Type : expert, réparateur, autre', 'Statut : actif, suspendu'], valueObjects: [vo('Identité', 'un', ['Raison sociale', 'SIRET', 'Contact principal']), vo('Spécialité', 'un_n', ['Domaine', 'Zone d\u2019intervention']), vo('Agrément', 'zero_n', ['Numéro', 'Autorité', 'Date de fin de validité']), adresse], references: ['Sinistre'] },
  patient: { attributs: ['Identifiant patient (clé)', 'Statut : actif, archivé'], valueObjects: [vo('Identité', 'un', ['Nom, prénom', 'Date de naissance']), adresse, contact, vo('Couverture', 'zero_n', ['Organisme', 'Numéro', 'Validité'])], references: ['Séjour'] },
}
const normaliser = (s: string): string => s.normalize('NFD').replaceAll(/[̀-ͯ]/g, '').trim().toLowerCase()

/** Structure de départ d'une donnée : celle du catalogue fictif, sinon une identité seule, à compléter. */
export const structureDe = (titre: string): Structure => {
  const connue = CATALOGUE[normaliser(titre)]
  const s: Structure = connue ?? { attributs: [`Identifiant ${titre.toLowerCase()} (clé)`, 'Statut'], valueObjects: [vo('Identité', 'un', ['Nom', 'Description'])], references: [] }
  return { attributs: [...s.attributs], valueObjects: s.valueObjects.map((v) => ({ ...v, attributs: [...v.attributs] })), references: [...s.references] }
}

/** Clé unique pour un nouveau Value object. */
const cleLibre = (s: Structure, base: string): string => {
  let n = s.valueObjects.length + 1
  while (s.valueObjects.some((v) => v.cle === `${base}_${String(n)}`)) n++
  return `${base}_${String(n)}`
}
export const ajouterValueObject = (s: Structure, nom: string): { structure: Structure; cle: string } => {
  const cle = cleLibre(s, 'vo')
  return { cle, structure: { ...s, valueObjects: [...s.valueObjects, { cle, nom, cardinalite: 'un', attributs: [] }] } }
}
export const modifierValueObject = (s: Structure, cle: string, maj: Partial<Omit<ValueObject, 'cle'>>): Structure => ({ ...s, valueObjects: s.valueObjects.map((v) => (v.cle === cle ? { ...v, ...maj } : v)) })
export const retirerValueObject = (s: Structure, cle: string): Structure => ({ ...s, valueObjects: s.valueObjects.filter((v) => v.cle !== cle) })
export const ajouterReference = (s: Structure, titre: string): Structure => (s.references.includes(titre) ? s : { ...s, references: [...s.references, titre] })
export const retirerReference = (s: Structure, titre: string): Structure => ({ ...s, references: s.references.filter((r) => r !== titre) })
