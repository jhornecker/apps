/**
 * Le geste de décision (UX-E29, PNG figés le 14 décembre 2026, dossier projet `usabilite/geste-decision/`) : SIMULÉ dans la maquette.
 *
 * Le serveur calcule déjà la liste des options d'un arbitrage (`arbitrage.options`), pas leurs effets. Ce module fabrique, à partir de ce que la fiche
 * contient (nature, écart, options, initiatives), les effets d'exemple, la lecture d'une phrase d'option, les actions proposées par l'assistant et le
 * calendrier. Rien ici n'est une règle de gestion : à remplacer par la lecture serveur après la LLD. Ce qui est vraiment écrit : la décision
 * (`deciderAdr`) et les actions « à la main » gardées (`gererTacheAdr`). L'application automatique des effets n'est pas écrite.
 * Les textes d'exemple (effets, phrases) sont des données fictives ; les libellés de l'écran sont dans `locales/fr/geste_decision.json`.
 */
export type CodeOption = 'decaler' | 'avancer' | 'abandonner' | 'assumer' | 'autre'
export type TonEffet = 'neutre' | 'bien' | 'mal'
export type CelluleEffet = { texte: string; ton: TonEffet; calcule?: string }
export type LigneEffet = 'calendrier_a' | 'calendrier_b' | 'budget' | 'portefeuille' | 'equipe' | 'dependance' | 'accepte'
export const LIGNES_EFFET: readonly LigneEffet[] = ['calendrier_a', 'calendrier_b', 'budget', 'portefeuille', 'equipe', 'dependance', 'accepte']

export type OptionArbitrageBrute = { code: string; initiative: string | null; jours: number | null }
export type ArbitrageBrut = { nature: string; ecartJours: number | null; options: readonly OptionArbitrageBrute[] }

export type BarreFrise = { cle: 'a' | 'b'; debut: number; fin: number; abandonnee: boolean }
export type OptionGeste = {
  id: string
  code: CodeOption
  initiative: string | null
  /** Phrase d'option, rédigée par celui qui prépare la décision (ou proposée par l'assistant). */
  phrase: string
  recommandee: boolean
  effets: Readonly<Record<LigneEffet, CelluleEffet>>
  /** Clés (`geste_decision.auto.<clé>`) de ce que Cadre appliquerait tout seul si l'option est retenue (SIMULÉ : jamais écrit). */
  automatiques: readonly string[]
  /** Calendrier avec l'option : barres de la frise (trimestres 0 à 7). */
  barres: readonly BarreFrise[]
}
export type ActionProposee = { id: string; cle: string; responsable: string; delaiJours: number }

const TRIMESTRES = ['T1 2027', 'T2', 'T3', 'T4', 'T1 2028', 'T2', 'T3', 'T4'] as const
export const libelleFrise = (i: number): string => TRIMESTRES[i] ?? ''
/** Calendrier d'aujourd'hui, d'exemple : le prérequis (b) puis l'initiative décalable (a). */
export const BARRES_AUJOURDHUI: readonly BarreFrise[] = [{ cle: 'b', debut: 0, fin: 1, abandonnee: false }, { cle: 'a', debut: 1, fin: 6, abandonnee: false }]

const code = (c: string): CodeOption => (c === 'decaler' || c === 'avancer' || c === 'abandonner' || c === 'assumer' ? c : 'autre')

/** Effets d'exemple d'une option, par son code. `jours` est l'écart que l'arbitrage porte. */
const effetsDe = (c: CodeOption, jours: number): Record<LigneEffet, CelluleEffet> => {
  const inchange: CelluleEffet = { texte: 'inchangé', ton: 'neutre' }
  switch (c) {
    case 'decaler': return {
      calendrier_a: { texte: 'T3 2027 → T4 2028', ton: 'neutre', calcule: 'un trimestre plus tard' }, calendrier_b: inchange,
      budget: { texte: '530 k€', ton: 'bien', calcule: '265 k€ glissent sur 2028' }, portefeuille: { texte: 'reste 224 k€', ton: 'bien' },
      equipe: { texte: 'dans la capacité', ton: 'bien' }, dependance: { texte: 'tenue', ton: 'bien' },
      accepte: { texte: 'Les premiers livrables arrivent un trimestre plus tard.', ton: 'neutre' },
    }
    case 'avancer': return {
      calendrier_a: inchange, calendrier_b: { texte: 'T4 2026 → T1 2027', ton: 'neutre', calcule: `${jours} jours plus tôt · démarre dans 2 semaines` },
      budget: { texte: '795 k€', ton: 'neutre' }, portefeuille: { texte: 'dépassement 41 k€', ton: 'mal' },
      equipe: { texte: 'dépassée au T4 2026', ton: 'mal', calcule: '+ 0,8 ETP à trouver' }, dependance: { texte: 'tenue', ton: 'bien' },
      accepte: { texte: 'Un renfort externe, ou le report d\'un autre chantier de l\'équipe.', ton: 'neutre' },
    }
    case 'abandonner': return {
      calendrier_a: { texte: 'abandonnée', ton: 'mal' }, calendrier_b: inchange,
      budget: { texte: '0 k€', ton: 'neutre', calcule: '795 k€ libérés' }, portefeuille: { texte: 'reste 224 k€', ton: 'bien' },
      equipe: { texte: 'capacité libérée', ton: 'bien' }, dependance: { texte: 'plus de dépendance', ton: 'bien' },
      accepte: { texte: 'Les gains attendus de l\'initiative sont perdus.', ton: 'neutre' },
    }
    default: return {
      calendrier_a: inchange, calendrier_b: inchange, budget: { texte: '795 k€', ton: 'neutre' }, portefeuille: { texte: 'dépassement 41 k€', ton: 'mal' },
      equipe: { texte: 'dans la capacité', ton: 'bien' }, dependance: { texte: `non tenue · ${jours} jours`, ton: 'mal', calcule: 'assumée, signalée' },
      accepte: { texte: `${jours} jours de contournement provisoire. Motif obligatoire.`, ton: 'neutre' },
    }
  }
}
const AUTOMATIQUES: Record<CodeOption, readonly string[]> = {
  decaler: ['deplace_demarrage', 'reporte_budget', 'dependance_tenue'],
  avancer: ['avance_demarrage', 'dependance_tenue'],
  abandonner: ['abandonne_initiative', 'libere_budget'],
  assumer: ['dependance_assumee'],
  autre: [],
}
const barresDe = (c: CodeOption): readonly BarreFrise[] => {
  if (c === 'decaler') return [{ cle: 'b', debut: 0, fin: 1, abandonnee: false }, { cle: 'a', debut: 2, fin: 7, abandonnee: false }]
  if (c === 'abandonner') return [{ cle: 'b', debut: 0, fin: 1, abandonnee: false }, { cle: 'a', debut: 1, fin: 6, abandonnee: true }]
  return BARRES_AUJOURDHUI
}

/** Phrase d'option « comme on la dirait », fabriquée depuis le code (SIMULÉ : l'assistant ou l'auteur la rédigerait). */
const phraseDe = (c: CodeOption, initiative: string | null, jours: number | null, titre: (id: string) => string = (id) => id): string => {
  const i = initiative === null ? '' : titre(initiative)
  if (c === 'decaler') return `Décaler ${i} d'un trimestre${jours === null ? '' : ` pour absorber les ${jours} jours`}`
  if (c === 'avancer') return `Avancer ${i}${jours === null ? '' : ` de ${jours} jours`} pour tenir la date`
  if (c === 'abandonner') return `Abandonner ${i}`
  if (c === 'assumer') return 'On assume l\'écart, avec une solution provisoire'
  return ''
}

/**
 * Les options d'un arbitrage telles que la fiche les sert (`brut.arbitrage`). L'option « décaler » est recommandée (exemple : en vrai, la recommandation est
 * posée par l'architecte ou proposée par l'assistant). Les abandons sont rangés à part : le PNG les replie en une ligne.
 */
export const optionsDeLArbitrage = (a: ArbitrageBrut, titre: (id: string) => string = (id) => id): { principales: OptionGeste[]; autres: OptionGeste[] } => {
  const jours = a.ecartJours ?? 0
  const toutes = a.options.map((o, i): OptionGeste => {
    const c = code(o.code)
    return {
      id: `O${i + 1}`, code: c, initiative: o.initiative, phrase: phraseDe(c, o.initiative, o.jours ?? a.ecartJours, titre), recommandee: false,
      effets: effetsDe(c, o.jours ?? jours), automatiques: AUTOMATIQUES[c], barres: barresDe(c),
    }
  })
  const reco = toutes.find((o) => o.code === 'decaler')
  const marquees = toutes.map((o) => (o === reco ? { ...o, recommandee: true } : o))
  return { principales: marquees.filter((o) => o.code !== 'abandonner'), autres: marquees.filter((o) => o.code === 'abandonner') }
}

/** Actions « à faire à la main » que l'assistant proposerait pour une option (SIMULÉ). Les responsables sont des personnes du jeu fictif. */
export const actionsProposees = (c: CodeOption): readonly ActionProposee[] => {
  if (c === 'decaler') return [
    { id: 'A1', cle: 'prevenir_pilotes', responsable: 'k.leroy', delaiJours: 30 },
    { id: 'A2', cle: 'revoir_planning', responsable: 'a.durand', delaiJours: 45 },
  ]
  if (c === 'avancer') return [{ id: 'A1', cle: 'chercher_renfort', responsable: 'a.durand', delaiJours: 14 }]
  if (c === 'abandonner') return [{ id: 'A1', cle: 'prevenir_porteur', responsable: 'k.leroy', delaiJours: 14 }]
  if (c === 'assumer') return [{ id: 'A1', cle: 'solution_provisoire', responsable: 'a.durand', delaiJours: 20 }]
  return []
}

const iso = (d: Date): string => d.toISOString().slice(0, 10)
/** Ajoute des jours à une date ISO. */
export const ajouterJours = (de: Date, jours: number): string => iso(new Date(de.getTime() + jours * 86_400_000))

/** Phrase libre d'une action → qui et pour quand (SIMULÉ : lit « avant le 15/01 », « sous 2 semaines », un nom de personne connu). */
export const comprendreAction = (phrase: string, aujourdhui: Date, personnes: readonly { id: string; nom: string }[]): { libelle: string; responsable: string | null; echeance: string | null } => {
  const texte = phrase.trim()
  const bas = texte.toLowerCase()
  const responsable = personnes.find((p) => p.nom.split(/\s+/).some((m) => m.length > 2 && bas.includes(m.toLowerCase())))?.id ?? null
  let echeance: string | null = null
  const date = /(?:avant|d'ici|pour)\s+(?:le\s+)?(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?/.exec(bas)
  const duree = /(?:sous|dans)\s+(\d+)\s+(semaines?|jours?)/.exec(bas)
  if (date?.[1] !== undefined && date[2] !== undefined) {
    const a = date[3] === undefined ? aujourdhui.getUTCFullYear() : Number(date[3])
    let d = new Date(Date.UTC(a, Number(date[2]) - 1, Number(date[1])))
    if (date[3] === undefined && d < aujourdhui) d = new Date(Date.UTC(a + 1, Number(date[2]) - 1, Number(date[1])))
    echeance = iso(d)
  } else if (duree?.[1] !== undefined && duree[2] !== undefined) {
    echeance = ajouterJours(aujourdhui, Number(duree[1]) * (duree[2].startsWith('s') ? 7 : 1))
  }
  return { libelle: texte, responsable, echeance }
}

/** « Cadre a compris » : ce que Cadre déduit d'une phrase d'option (SIMULÉ, mots-clés). Vide : phrase non comprise, l'option reste en texte seul. */
export const comprendrePhrase = (phrase: string): string[] => {
  const p = phrase.toLowerCase()
  const initiative = /\bINI-\d{3}\b/i.exec(phrase)?.[0]?.toUpperCase()
  const avec = (x: string): string => (initiative === undefined ? x : `${initiative} · ${x}`)
  if (/d[ée]caler|reporter|repousser|plus tard/.test(p)) return [avec('démarrage repoussé d\'un trimestre'), 'budget de l\'année glissant sur la suivante', 'dépendance tenue']
  if (/avancer|acc[ée]l[ée]rer|plus t[ôo]t/.test(p)) return [avec('démarrage avancé'), 'charge de l\'équipe à vérifier', 'dépendance tenue']
  if (/abandonn|arr[êe]ter|stopper/.test(p)) return [avec('abandonnée'), 'budget libéré']
  if (/assum|accept|provisoire|tol[ée]r/.test(p)) return ['aucun changement de calendrier', 'dépendance non tenue, assumée']
  return []
}

/** « Proposer avec l'assistant » : des options à partir de la question (SIMULÉ : les trois options du modèle d'arbitrage, avec les initiatives citées). */
export const proposerOptions = (question: string): string[] => {
  const ini = [...new Set((question.match(/\bINI-\d{3}\b/gi) ?? []).map((x) => x.toUpperCase()))]
  const a = ini[0] ?? 'l\'initiative'
  const b = ini[1] ?? 'son prérequis'
  return [`Décaler ${a} d'un trimestre`, `Avancer ${b} pour tenir la date`, 'On assume l\'écart avec une solution provisoire']
}

/** Identifiant d'annuaire rendu lisible quand le nom n'est pas servi (`k.leroy` → « K. Leroy »). */
export const nomLisible = (id: string): string => id.split('.').map((m, i, a) => (i < a.length - 1 ? `${m.charAt(0).toUpperCase()}.` : m.charAt(0).toUpperCase() + m.slice(1))).join(' ')

/** Le décideur d'une décision, par son nom : celui de l'annuaire quand il est servi, sinon l'identifiant lisible (`c.bernard` → « C. Bernard »). */
export const nomDecideur = (p: unknown, noms: Readonly<Record<string, { readonly nom: string }>> | undefined): string => {
  const id = typeof p === 'string' ? p : typeof p === 'object' && p !== null && typeof (p as { annuaire?: unknown }).annuaire === 'string' ? (p as { annuaire: string }).annuaire : ''
  if (id === '') return ''
  const nom = noms?.[id]?.nom
  return nom ?? (/^[a-z]+(\.[a-z]+)+$/.test(id) ? nomLisible(id) : id)
}
