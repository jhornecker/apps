import { type BilanEtape, type RepereSaisie, type Result, type SourceNote } from '@cadre/domaine'
import type { DepsEcriture, ErreurCommande } from '../../commandes/commun.ts'
import { empreinteObjet } from '../../commandes/empreinte.ts'
import type { CasSaisie } from './cas-saisie.ts'
import type { EtapeSaisie } from './planifier.ts'
import type { TraceSaisie } from './trace.ts'

/** Appelle la commande de l'étape (typée par `CasSaisie`) : une seule fonction qui connaît toutes les commandes de la saisie. */
const appeler = (c: CasSaisie, e: EtapeSaisie): Promise<Result<unknown, ErreurCommande>> => {
  switch (e.commande) {
    case 'modifierObjet': return c.modifierObjet(e.entree)
    case 'modifierRegle': return c.modifierRegle(e.entree)
    case 'mettreAJourApplication': return c.mettreAJourApplication(e.entree)
    case 'definirPriorite': return c.definirPriorite(e.entree)
    case 'noterValeur': return c.noterValeur(e.entree)
    case 'definirSousEnveloppes': return c.definirSousEnveloppes(e.entree)
    case 'definirRunInitiative': return c.definirRunInitiative(e.entree)
    case 'definirDemarrage': return c.definirDemarrage(e.entree)
    case 'definirStatutBudget': return c.definirStatutBudget(e.entree)
    case 'changerStatut': return c.changerStatut(e.entree)
    case 'modifierLot': return c.modifierLot(e.entree)
    case 'changerStatutLot': return c.changerStatutLot(e.entree)
    case 'definirTransversesInitiative': return c.definirTransversesInitiative(e.entree)
    case 'modulerTrimestres': return c.modulerTrimestres(e.entree)
    case 'chiffrerInitiative': return c.chiffrerInitiative(e.entree)
    case 'enregistrerLots': return c.enregistrerLots(e.entree)
  }
}

export const erreurDe = (e: ErreurCommande): NonNullable<BilanEtape['erreur']> => ({
  code: e.code, ...('chemin' in e && typeof e.chemin === 'string' ? { chemin: e.chemin } : {}), ...('detail' in e && typeof e.detail === 'string' ? { detail: e.detail } : {}),
})

/** Objet rendu par une commande (`definirStatutBudget` rend `{ initiative, alertes }`). */
const objetRendu = (valeur: unknown): Parameters<typeof empreinteObjet>[0] | undefined => {
  const v = valeur as { initiative?: unknown; type?: unknown } | null
  if (v !== null && typeof v === 'object' && 'initiative' in v) return v.initiative as Parameters<typeof empreinteObjet>[0]
  return v !== null && typeof v === 'object' && 'type' in v ? (valeur as Parameters<typeof empreinteObjet>[0]) : undefined
}

/**
 * Exécute les étapes dans l'ordre (RG-MOD-09), chacune par la commande existante avec l'identité de l'utilisateur et la trace de la saisie.
 * S'arrête au premier échec : les suivantes sont `non_tentee`. Une étape qui ne change rien est `inchangee` (aucune version d'historique :
 * les commandes n'écrivent pas sans changement réel). `source` (UX-E13-L3) : le genre et le nom de la source de la saisie, posés sur la note de chaque écriture.
 */
export const executerEtapes = async (
  deps: Pick<DepsEcriture, 'depot'>, casTraces: (trace: TraceSaisie) => CasSaisie, saisie: RepereSaisie, idObjet: string, etapes: readonly EtapeSaisie[],
  source: SourceNote | null = null,
): Promise<{ readonly bilan: BilanEtape[]; readonly erreur: NonNullable<BilanEtape['erreur']> | null }> => {
  const bilan: BilanEtape[] = []
  let erreur: NonNullable<BilanEtape['erreur']> | null = null
  for (const etape of etapes) {
    if (erreur !== null) {
      bilan.push({ commande: etape.commande, statut: 'non_tentee', erreur: null })
      continue
    }
    const avant = await deps.depot.lire(idObjet as never)
    // Le chiffrage exige l'empreinte de l'initiative : relue ici, les étapes précédentes de la même saisie ont pu l'écrire.
    const aJouer: EtapeSaisie = etape.commande === 'chiffrerInitiative' && avant.ok ? { ...etape, entree: { ...etape.entree, empreinte: empreinteObjet(avant.valeur) } } : etape
    const r = await appeler(casTraces({ saisie, action: etape.commande, source }), aJouer)
    if (!r.ok) {
      erreur = erreurDe(r.erreur)
      bilan.push({ commande: etape.commande, statut: 'echec', erreur })
      continue
    }
    const apres = objetRendu(r.valeur)
    const inchange = avant.ok && apres !== undefined && empreinteObjet(avant.valeur) === empreinteObjet(apres)
    bilan.push({ commande: etape.commande, statut: inchange ? 'inchangee' : 'appliquee', erreur: null })
  }
  return { bilan, erreur }
}

