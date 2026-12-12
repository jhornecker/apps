import { createHash, createPrivateKey, randomUUID, sign, X509Certificate, type KeyObject } from 'node:crypto'

/**
 * Connexion du hub à Graph par CERTIFICAT (assertion client signée, RFC 7523) plutôt que par secret partagé : la clé privée ne quitte jamais
 * la machine du hub, rien de réutilisable ne transite sur le réseau, et le certificat se révoque dans Entra. Un vol de `.env` ne suffit plus.
 * Fichier PEM attendu : la clé privée (RSA) et le certificat déposé dans l'appli du hub (Certificats et secrets › Certificats).
 */
export type CertificatHub = { readonly cle: KeyObject; readonly empreinteS256: string }

export class ErreurCertificat extends Error {}

const b64url = (b: Buffer | string): string => Buffer.from(b).toString('base64url')

/** Lit la clé et le certificat d'un PEM ; message fixe sans contenu du fichier. */
export const lireCertificat = (pem: string): CertificatHub => {
  const blocCert = /-----BEGIN CERTIFICATE-----[\s\S]+?-----END CERTIFICATE-----/.exec(pem)?.[0]
  if (blocCert === undefined) throw new ErreurCertificat('certificat absent du fichier PEM (bloc BEGIN CERTIFICATE)')
  let cle: KeyObject
  try {
    cle = createPrivateKey(pem)
  } catch {
    throw new ErreurCertificat('clé privée absente ou illisible dans le fichier PEM (non chiffrée attendue)')
  }
  if (cle.asymmetricKeyType !== 'rsa') throw new ErreurCertificat('clé RSA attendue')
  const cert = new X509Certificate(blocCert)
  if (!cert.checkPrivateKey(cle)) throw new ErreurCertificat('la clé privée ne correspond pas au certificat')
  return { cle, empreinteS256: b64url(createHash('sha256').update(cert.raw).digest()) }
}

/** Assertion client pour le point de jeton Entra : RS256, en-tête `x5t#S256`, valable 5 minutes, `jti` unique. */
export const assertionClient = (c: CertificatHub, clientId: string, pointJeton: string, maintenantS: number): string => {
  const entete = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT', 'x5t#S256': c.empreinteS256 }))
  const charge = b64url(JSON.stringify({ aud: pointJeton, iss: clientId, sub: clientId, jti: randomUUID(), nbf: maintenantS, iat: maintenantS, exp: maintenantS + 300 }))
  const signature = sign('sha256', Buffer.from(`${entete}.${charge}`), c.cle)
  return `${entete}.${charge}.${b64url(signature)}`
}
