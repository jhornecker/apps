import { brut, h, type Brut, type Fragment } from '../html.ts'
import type { Etat, NomBrique } from '../spawner.ts'

export type Operateur = { readonly nom: string; readonly groupe: string }

const FUSEAU = 'Europe/Paris'
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'] as const

const parties = (d: Date): { jour: number; mois: string; annee: string; heure: string; minute: string } => {
  const p = new Map(new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map((x) => [x.type, x.value]))
  return { jour: Number(p.get('day')), mois: MOIS[Number(p.get('month')) - 1] ?? '', annee: p.get('year') ?? '', heure: p.get('hour') ?? '', minute: p.get('minute') ?? '' }
}

/** `11 déc. 2026, 14:32` (heure de Paris). */
export const formaterDate = (v: Date | string): string => {
  const d = typeof v === 'string' ? new Date(v) : v
  if (Number.isNaN(d.getTime())) return '—'
  const p = parties(d)
  return `${String(p.jour)} ${p.mois} ${p.annee}, ${p.heure}:${p.minute}`
}

/** `11/12/2026 20:42` (heure de Paris). */
export const formaterDateCourte = (v: Date | string): string => {
  const d = typeof v === 'string' ? new Date(v) : v
  if (Number.isNaN(d.getTime())) return '—'
  return `${new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d)} ${formaterHeure(d)}`
}

export const formaterHeure = (v: Date | string): string => {
  const d = typeof v === 'string' ? new Date(v) : v
  const p = parties(d)
  return `${p.heure}:${p.minute}`
}

/** `il y a 20 s`, `il y a 5 min`, `il y a 3 h`, `il y a 2 j`. */
export const ilYa = (iso: string, maintenant: Date): string => {
  const s = Math.max(0, Math.round((maintenant.getTime() - new Date(iso).getTime()) / 1000))
  if (s < 60) return `il y a ${String(s)} s`
  if (s < 3600) return `il y a ${String(Math.round(s / 60))} min`
  if (s < 86400) return `il y a ${String(Math.round(s / 3600))} h`
  return `il y a ${String(Math.round(s / 86400))} j`
}

/** `1g` → `1 Go`, `512m` → `512 Mo`. */
export const formaterMemoire = (m: string): string => {
  const u = m.slice(-1).toLowerCase()
  return `${m.slice(0, -1)} ${u === 'g' ? 'Go' : u === 'm' ? 'Mo' : 'Ko'}`
}

export const formaterOctets = (n: number): string => {
  if (n >= 1024 ** 3) return `${(n / 1024 ** 3).toFixed(1).replace('.', ',')} Go`
  if (n >= 1024 ** 2) return `${(n / 1024 ** 2).toFixed(1).replace('.', ',')} Mo`
  return `${String(Math.max(1, Math.round(n / 1024)))} Ko`
}

export const hoteDe = (url: string): string => {
  try {
    return new URL(url).hostname
  } catch {
    return url
  }
}

export const LIBELLES_ETAT: Readonly<Record<Etat['etat'], { readonly libelle: string; readonly classe: string }>> = {
  actif: { libelle: 'Actif', classe: 'ok' },
  arrete: { libelle: 'Arrêté', classe: 'ar' },
  'en-erreur': { libelle: 'En erreur', classe: 'ko' },
  'en-attente': { libelle: 'En attente', classe: 'att' },
}

export const pastilleEtat = (etat: Etat['etat']): Brut => h`<span class="pill ${LIBELLES_ETAT[etat].classe}">${LIBELLES_ETAT[etat].libelle}</span>`

export const CLASSE_POINT: Readonly<Record<Etat['briques'][number]['etat'], string>> = {
  repond: '',
  'ne-repond-pas': ' ko',
  demarrage: ' att',
  arretee: ' ar',
  desactivee: ' ar',
  inconnu: ' ar',
}

export const LIBELLE_BRIQUE: Readonly<Record<Etat['briques'][number]['etat'], string>> = {
  repond: 'répond',
  'ne-repond-pas': 'ne répond pas',
  demarrage: 'démarre',
  arretee: 'arrêtée',
  desactivee: 'désactivé',
  inconnu: 'inconnu',
}

export const ARTICLE_BRIQUE: Readonly<Record<NomBrique, string>> = { front: 'le front', api: 'l\'api', rendu: 'le rendu', mcp: 'le mcp' }

export type OptionsPage = {
  readonly titre: string
  readonly operateur: Operateur
  readonly csrf: string
  /** Mode développement : la bande jaune des maquettes devient l'avertissement « opérateur fictif ». */
  readonly dev: boolean
  readonly contenu: Fragment
  readonly dense?: boolean
  /** Barre fixe en bas de page (formulaire de création). */
  readonly barre?: Fragment
  /** Habillage d'une page par-dessus la fiche (fenêtre de suppression). */
  readonly voile?: Fragment
}

export const page = (o: OptionsPage): Brut => h`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${o.titre} · Hub Cadre</title><link rel="stylesheet" href="/hub.css"><script src="/hub.js" defer></script></head><body>
${o.dev ? h`<div class="maq">Mode développement · opérateur fictif · aucune donnée réelle</div>` : ''}
<div class="top"><b>Cadre</b><span class="sep">|</span><a href="/">Hub des clients</a><span class="op">Opérateur : ${o.operateur.nom} · groupe ${o.operateur.groupe}</span><form method="post" action="/deconnexion"><input type="hidden" name="_csrf" value="${o.csrf}"><button class="quitter" type="submit">Se déconnecter</button></form></div>
<div class="${o.dense === true ? 'page dense' : 'page'}">${o.contenu}</div>
${o.barre ?? ''}${o.voile ?? ''}</body></html>
`

/** Page sans session (accès refusé, erreurs de connexion) : aucun menu. */
export const pageSimple = (titre: string, corps: Fragment): Brut => h`<!doctype html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${titre} · Hub Cadre</title><link rel="stylesheet" href="/hub.css"><script src="/hub.js" defer></script></head><body>
<div class="top"><b>Cadre</b><span class="sep">|</span><span>Hub des clients</span></div>
<div class="card boite">${corps}</div></body></html>
`

export const champCsrf = (csrf: string): Brut => h`<input type="hidden" name="_csrf" value="${csrf}">`
export { brut }
