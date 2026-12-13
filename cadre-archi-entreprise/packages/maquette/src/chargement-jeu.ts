/**
 * Chargement d'un jeu de données (UX-E19) : SIMULÉ en maquette. Le vrai serveur n'existe pas encore (LLD à écrire) ; la maquette lit seulement les noms
 * de fichiers du zip (annuaire central) pour compter les objets par dossier, et ne modifie rien. Signalé comme route prévue sans vrai serveur dans la concordance.
 */
export type LigneJeu = { type: string; avant: number; apres: number }
export type ApercuJeu = { nom: string; taille: number; valide: boolean; totalAvant: number; totalApres: number; rejetes: number; lignes: LigneJeu[] }

/** Dossier du zip → type d'objet de l'API ; les autres dossiers comptent dans le total sans ligne détaillée. */
export const DOSSIERS_AFFICHES: Readonly<Record<string, string>> = { applications: 'application', initiatives: 'initiative', enjeux: 'enjeu', capacites: 'capacite', gaps: 'gap' }
const DOSSIERS_OBJETS = ['applications', 'capacites', 'decisions', 'enjeux', 'gaps', 'initiatives', 'instances', 'nc', 'regles', 'technologies']

const octets = (base64: string): Uint8Array => Uint8Array.from(atob(base64), (c) => c.codePointAt(0) as number)

/** Noms des entrées d'un zip (annuaire central) ; liste vide si le fichier n'est pas un zip lisible. */
export const nomsDuZip = (zip: Uint8Array): string[] => {
  const v = new DataView(zip.buffer, zip.byteOffset, zip.byteLength)
  let fin = -1
  for (let i = zip.length - 22; i >= Math.max(0, zip.length - 65_557); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break }
  if (fin < 0) return []
  const total = v.getUint16(fin + 10, true)
  let p = v.getUint32(fin + 16, true)
  const noms: string[] = []
  for (let k = 0; k < total && p + 46 <= zip.length && v.getUint32(p, true) === 0x02014b50; k++) {
    const l = v.getUint16(p + 28, true)
    noms.push(new TextDecoder().decode(zip.subarray(p + 46, p + 46 + l)))
    p += 46 + l + v.getUint16(p + 30, true) + v.getUint16(p + 32, true)
  }
  return noms
}

/** Compte des objets par dossier : une fiche `.md` ou `.yaml` sous `<dossier>/` (avec ou sans dossier racine). */
export const compterParDossier = (noms: readonly string[]): Record<string, number> => {
  const c: Record<string, number> = {}
  for (const n of noms) {
    const segs = n.split('/').filter((s) => s !== '')
    const i = segs.findIndex((s) => DOSSIERS_OBJETS.includes(s))
    if (i < 0 || i === segs.length - 1 || !/\.(md|ya?ml)$/.test(n)) continue
    c[segs[i] as string] = (c[segs[i] as string] ?? 0) + 1
  }
  return c
}

export const apercuJeu = (nom: string, contenuBase64: string, actuels: Readonly<Record<string, number>>): ApercuJeu => {
  const zip = octets(contenuBase64)
  const compte = compterParDossier(nomsDuZip(zip))
  const totalApres = Object.values(compte).reduce((a, b) => a + b, 0)
  const lignes = Object.entries(DOSSIERS_AFFICHES).map(([dossier, type]) => ({ type, avant: actuels[type] ?? 0, apres: compte[dossier] ?? 0 }))
  const totalAvant = Object.values(actuels).reduce((a, b) => a + b, 0)
  return { nom, taille: zip.length, valide: totalApres > 0, totalAvant, totalApres, rejetes: 0, lignes }
}

/** Petit zip « sauvegarde » (méthode stockée, un seul LISEZMOI) : la maquette ne monte pas le vrai export. */
export const zipSauvegardeSimulee = (texte: string): Uint8Array => {
  const nom = new TextEncoder().encode('LISEZMOI.txt')
  const data = new TextEncoder().encode(texte)
  const crc = (() => { let c, s = 0xffffffff; for (const b of data) { c = (s ^ b) & 0xff; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; s = (s >>> 8) ^ c } return (s ^ 0xffffffff) >>> 0 })()
  const loc = new Uint8Array(30 + nom.length + data.length); const l = new DataView(loc.buffer)
  l.setUint32(0, 0x04034b50, true); l.setUint16(4, 20, true); l.setUint32(14, crc, true); l.setUint32(18, data.length, true); l.setUint32(22, data.length, true); l.setUint16(26, nom.length, true)
  loc.set(nom, 30); loc.set(data, 30 + nom.length)
  const cen = new Uint8Array(46 + nom.length); const c = new DataView(cen.buffer)
  c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, nom.length, true)
  cen.set(nom, 46)
  const fin = new Uint8Array(22); const f = new DataView(fin.buffer)
  f.setUint32(0, 0x06054b50, true); f.setUint16(8, 1, true); f.setUint16(10, 1, true); f.setUint32(12, cen.length, true); f.setUint32(16, loc.length, true)
  return Uint8Array.from([...loc, ...cen, ...fin])
}

export const versBase64 = (o: Uint8Array): string => btoa(Array.from(o, (b) => String.fromCodePoint(b)).join(''))
