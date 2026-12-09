import { champSaisie, type BilanLigneMasse, type BilanMasse, type LigneMasse, type RepereSaisie, type SourceNote } from '@cadre/domaine'
import { empreinteObjet } from '../../commandes/empreinte.ts'
import type { DepsChat } from '../deps.ts'
import type { CasSaisie } from '../modification/cas-saisie.ts'
import { executerEtapes } from '../modification/executer.ts'
import { estInchange, planifierSaisie } from '../modification/planifier.ts'
import type { TraceSaisie } from '../modification/trace.ts'
import { LIMITES_CHAT } from '../limites.ts'
import { chargerCible } from '../outils-modification.ts'

const bilanLigne = (statut: BilanLigneMasse['statut'], erreur: BilanLigneMasse['erreur'] = null, etapes: BilanLigneMasse['etapes'] = []): BilanLigneMasse => ({ statut, etapes, erreur })

/** Une ligne dont le bilan est connu (appliquée, inchangée, en conflit ou en échec) n'est jamais retentée ; `non_tentee` et sans bilan : à faire. */
const aFaire = (l: LigneMasse): boolean => l.issue === 'modifiee' && (l.bilan === null || l.bilan.statut === 'non_tentee')

/** Lignes `modifiee` dont le sort est connu : ce que `traitees` compte. */
export const lignesTraitees = (lignes: readonly LigneMasse[]): number => lignes.filter((l) => l.issue === 'modifiee' && l.bilan !== null && l.bilan.statut !== 'non_tentee').length

/** Un compte par statut de ligne ; les refusées sont celles de l'aperçu, jamais tentées. */
export const bilanDeMasse = (lignes: readonly LigneMasse[]): BilanMasse => {
  const n = (f: (l: LigneMasse) => boolean): number => lignes.filter(f).length
  const conflits = n((l) => l.bilan?.statut === 'conflit')
  const echecs = n((l) => l.bilan?.statut === 'echec')
  const nonTentees = n((l) => l.issue === 'modifiee' && (l.bilan === null || l.bilan.statut === 'non_tentee'))
  return {
    appliquees: n((l) => l.bilan?.statut === 'appliquee'),
    inchangees: n((l) => l.issue === 'inchangee' || (l.issue === 'modifiee' && l.bilan?.statut === 'inchangee')),
    conflits, echecs, nonTentees,
    refusees: n((l) => l.issue === 'refusee'),
    nonAppliquees: conflits + echecs + nonTentees,
    creees: 0, liensCrees: 0,
  }
}

/** Une ligne : objet relu, déjà à ses cibles → `inchangee` ; modifié depuis l'aperçu → `conflit` ; sinon les commandes de la saisie, une à une. */
const appliquerLigne = async (
  deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, saisie: RepereSaisie, source: SourceNote | null, l: LigneMasse,
): Promise<BilanLigneMasse> => {
  const chargee = await chargerCible(deps, l.cible)
  if (typeof chargee === 'string') return bilanLigne('echec', { code: 'objet_introuvable' })
  const { cible } = chargee
  // Réentrance (RG-SEG-07) : l'objet porte déjà **toutes** ses valeurs cibles (reprise, relance), quelle que soit son empreinte : rien n'est recalculé ni réécrit.
  const dejaLa = l.cibles.every((c) => { const champ = champSaisie(cible.type, c.champ); return champ !== undefined && estInchange(champ, c, cible) })
  if (dejaLa) return bilanLigne('inchangee')
  if (empreinteObjet(chargee.objet) !== l.empreinte) return bilanLigne('conflit', { code: 'conflit_modification' })
  const fait = await executerEtapes(deps, casTraces, saisie, chargee.objet.id, planifierSaisie(cible, l.cibles), source)
  if (fait.erreur !== null) return bilanLigne('echec', fait.erreur, fait.bilan)
  return bilanLigne(fait.bilan.every((e) => e.statut === 'inchangee') ? 'inchangee' : 'appliquee', null, fait.bilan)
}

/**
 * RG-SEG-07, 08 : applique les lignes `modifiee`, une à une, **sous les verrous habituels de chaque commande**, avec l'identité de l'utilisateur et la trace de
 * la saisie (`saisie` : `<conversation>.<PRO-n>`, `source` : le genre et le nom de la source, nuls pour un segment, D3). Réentrant : une ligne dont l'objet porte
 * **déjà** ses `cibles` est `inchangee` (quelle que soit son empreinte) ; sinon empreinte différente : `conflit` ; sinon `planifierSaisie` puis `executerEtapes`.
 * Une ligne en échec n'arrête pas les autres. `progres` est appelé tous les `LIMITES_CHAT.paquetMasse` lignes (`traitees`, lignes et leurs bilans) et rend `true` si l'arrêt a été demandé. Une exception
 * rend `interrompue: true`, un arrêt demandé (`progres` rend `true`) `arretee: true` : dans les deux cas les lignes non atteintes sont `non_tentee`. Les lignes `refusee` et `inchangee` de l'aperçu ne sont jamais tentées.
 * À la reprise, une ligne déjà traitée (bilan connu) garde son bilan : seules celles sans bilan ou `non_tentee` sont tentées, sur les mêmes cibles.
 */
export const executerMasse = async (
  deps: DepsChat, casTraces: (trace: TraceSaisie) => CasSaisie, saisie: RepereSaisie, source: SourceNote | null, lignes: readonly LigneMasse[],
  progres: (lignes: readonly LigneMasse[], traitees: number) => Promise<boolean>,
): Promise<{ readonly lignes: LigneMasse[]; readonly bilan: BilanMasse; readonly interrompue: boolean; readonly arretee: boolean }> => {
  // Les lignes inchangées de l'aperçu n'ont rien à écrire : leur bilan le dit ; les refusées restent sans bilan (jamais tentées).
  const sortie: LigneMasse[] = lignes.map((l) => (l.issue === 'inchangee' && l.bilan === null ? { ...l, bilan: bilanLigne('inchangee') } : l))
  let interrompue = false
  let arretee = false
  let depuisPaquet = 0
  for (let i = 0; i < sortie.length && !interrompue && !arretee; i++) {
    const l = sortie[i]
    if (l === undefined || !aFaire(l)) continue
    try {
      sortie[i] = { ...l, bilan: await appliquerLigne(deps, casTraces, saisie, source, l) }
      depuisPaquet++
      if (depuisPaquet >= LIMITES_CHAT.paquetMasse) {
        depuisPaquet = 0
        // `progres` enregistre le paquet et dit si l'utilisateur a demandé l'arrêt : l'exécution s'arrête ici, à la fin du paquet.
        arretee = await progres(sortie, lignesTraitees(sortie))
      }
    } catch {
      interrompue = true
    }
  }
  if (interrompue || arretee) {
    for (let i = 0; i < sortie.length; i++) {
      const l = sortie[i]
      if (l !== undefined && aFaire(l)) sortie[i] = { ...l, bilan: bilanLigne('non_tentee') }
    }
  }
  return { lignes: sortie, bilan: bilanDeMasse(sortie), interrompue, arretee }
}
