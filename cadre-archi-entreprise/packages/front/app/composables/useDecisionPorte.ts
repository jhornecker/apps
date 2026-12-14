import { computed, onMounted, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiBudget } from '~/api/budget'
import { lireCoutTotalDemande } from '~/utils/budget'
import { useApiParametrage } from '~/api/parametrage'
import { codeLot, dejaValidePorteA, demandePorteB, perimetres } from '~/utils/revue-engagement-simulee'
import { estAnnuaire, nomAffiche } from '~/utils/personnes'
import type { FicheVue } from '~/utils/fiches/types'
import type { ValidationApi } from '~/utils/validation'

/**
 * Données d'une décision de porte (UX-E21, R1), partagées par les tuiles du haut de fiche et par la synthèse : l'initiative visée, sa validation,
 * la séance, le décideur et les chiffres de chaque option. SIMULÉ : le serveur n'a ni options ni périmètre de décision ; les montants se déduisent du
 * coût de build (voir `utils/revue-engagement-simulee.ts`).
 */
export const useDecisionPorte = (fiche: Ref<FicheVue>) => {
  const { t, te } = useI18n()
  const api = useApiObjets()
  const apiBudget = useApiBudget()
  const coutDemande = ref(0)
  const apiPersonnes = useApiParametrage()
  /** Noms de l'annuaire (SIMULÉ : le serveur ne sert pas encore `noms` pour le décideur d'une décision de porte). */
  const annuaire = ref<Record<string, string>>({})
  const lien = computed(() => (Array.isArray(fiche.value.brut['liens']) ? (fiche.value.brut['liens'] as { type: string; cible: string; porte?: string }[]).find((l) => l.type === 'franchit') : undefined))
  const idInitiative = computed(() => lien.value?.cible ?? '')
  const porteCode = computed(() => lien.value?.porte ?? 'b')
  const initiative = ref<Record<string, unknown> | null>(null)
  const validation = ref<ValidationApi | null>(null)
  const charger = async (): Promise<void> => {
    if (idInitiative.value === '') return
    try { initiative.value = (await api.lireFiche({ id: idInitiative.value })).objet } catch { initiative.value = null }
    try { coutDemande.value = (await lireCoutTotalDemande(apiBudget, idInitiative.value)) ?? 0 } catch { coutDemande.value = 0 }
    try { validation.value = await api.lireValidation({ id: idInitiative.value }) } catch { validation.value = null }
  }
  const chargerAnnuaire = async (): Promise<void> => {
    try { annuaire.value = Object.fromEntries((await apiPersonnes.lirePersonnes()).personnes.map((p) => [p.id, p.nom])) } catch { annuaire.value = {} }
  }
  onMounted(() => { void charger(); void chargerAnnuaire() })
  watch(() => fiche.value.id, charger)

  const tranchee = computed(() => fiche.value.statut !== 'brouillon' && fiche.value.statut !== 'soumise')
  /** Le coût total demandé de la synthèse budgétaire (même source que l'en-tête de la fiche initiative). */
  const build = computed(() => coutDemande.value)
  const lots = computed(() => (Array.isArray(initiative.value?.['lots']) ? (initiative.value?.['lots'] as { id: string }[]).map((l) => l.id) : []))
  const debut = computed(() => (typeof initiative.value?.['dateSouhaitee'] === 'string' ? initiative.value['dateSouhaitee'] : ''))
  const titreInitiative = computed(() => (typeof initiative.value?.['titre'] === 'string' ? initiative.value['titre'] : idInitiative.value))
  const porte = computed(() => validation.value?.portes.find((p) => p.code === porteCode.value))
  const decideur = computed(() => {
    // Personne de l'annuaire : son nom (repli sur l'identifiant) ; un texte libre passe par la lecture ci-dessous.
    const brut = fiche.value.brut['decideur']
    if (estAnnuaire(brut)) return nomAffiche(fiche.value.noms, brut.annuaire)
    const d = typeof fiche.value.brut['decideur'] === 'string' ? fiche.value.brut['decideur'] : null
    return d !== null && fiche.value.noms?.[d] === undefined && te(`validation.porte.instance.${d}`) ? t('revue.instance_investissement') : (d !== null && annuaire.value[d]) || nomAffiche(fiche.value.noms, d)
  })
  const seance = computed(() => porte.value?.prevue ?? (typeof fiche.value.brut['dateDecision'] === 'string' ? fiche.value.brut['dateDecision'] : null))

  /** Deux options simulées : les lots sauf le dernier d'abord (le dernier repasse en revue), ou toute l'initiative en une fois. */
  const nbLots = computed(() => lots.value.length)
  const demandeTotale = computed(() => (porteCode.value === 'a' ? dejaValidePorteA(build.value) : demandePorteB(build.value)))
  const optionsChiffrees = computed(() => {
    const n = nbLots.value
    const codes = lots.value.map(codeLot)
    // Porte A : un montant seul, sans périmètre de lots (D31).
    const partiel = n >= 2 && porteCode.value !== 'a'
    const lotsPartiels = partiel ? codes.slice(0, -1) : codes
    const montantPartiel = partiel ? Math.round((demandeTotale.value * (n - 1)) / n / 10_000) * 10_000 : demandeTotale.value
    const libelle = (l: readonly string[]): string => (l.length <= 1 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} et ${l.at(-1) ?? ''}`)
    return [
      { lots: lotsPartiels, libelleLots: libelle(lotsPartiels), montant: montantPartiel, duree: 3, horsDemande: partiel ? codes.slice(-1) : [] },
      { lots: codes, libelleLots: libelle(codes), montant: demandeTotale.value, duree: partiel ? 5 : 3, horsDemande: [] as string[] },
    ]
  })
  const perimetreCarte = computed(() => (porteCode.value === 'a' ? '' : optionsChiffrees.value[0]?.lots.length ? optionsChiffrees.value[0].libelleLots : perimetres(lots.value).at(-1)?.libelle ?? ''))
  return { idInitiative, porteCode, initiative, validation, tranchee, build, lots, debut, titreInitiative, porte, decideur, seance, optionsChiffrees, perimetreCarte, demandeTotale }
}
