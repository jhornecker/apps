/** Extensions acceptées pour une pièce jointe : celles du serveur (`TYPES_AUTORISES`) ; le serveur reste l'autorité. */
export const EXTENSIONS_ACCEPTEES = ['docx', 'pptx', 'xlsx', 'pdf', 'md', 'png', 'jpg'] as const

export const extensionDe = (nom: string): string => {
  const point = nom.lastIndexOf('.')
  return point <= 0 || point === nom.length - 1 ? '' : nom.slice(point + 1).toLowerCase()
}

/** Sépare les fichiers déposés : ceux dont le type est accepté, et les noms de ceux qui ne le sont pas (message immédiat, sans envoi). */
export const trierFichiers = <F extends { name: string }>(fichiers: readonly F[], acceptees: readonly string[]): { acceptes: F[]; refuses: string[] } => {
  const accepte = (f: F): boolean => acceptees.includes(extensionDe(f.name))
  return { acceptes: fichiers.filter(accepte), refuses: fichiers.filter((f) => !accepte(f)).map((f) => f.name) }
}

/** Famille de couleur d'un type de fichier, pour la pastille (jamais une couleur en dur : une variable de statut). */
export const familleDe = (extension: string): 'document' | 'tableur' | 'presentation' | 'image' | 'texte' => {
  switch (extension) {
    case 'xlsx':
      return 'tableur'
    case 'pptx':
      return 'presentation'
    case 'png':
    case 'jpg':
      return 'image'
    case 'md':
      return 'texte'
    default:
      return 'document'
  }
}

/** Contenu d'un fichier en base64, par blocs (un gros fichier ne passe pas d'un seul `fromCodePoint`) : l'enveloppe JSON des dépôts de pièces. */
export const octetsVersBase64 = (octets: Uint8Array): string => {
  let binaire = ''
  for (let i = 0; i < octets.length; i += 0x8000) binaire += String.fromCodePoint(...octets.subarray(i, i + 0x8000))
  return btoa(binaire)
}
