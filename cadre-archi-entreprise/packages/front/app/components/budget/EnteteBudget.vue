<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { AtterrissageApi, EnteteBandeApi } from '~/api/budget.types'
import InfoCalcul from '~/components/socle/InfoCalcul.vue'

/**
 * La ligne de pilotage du budget, le modèle de l'en-tête de la Roadmap : « N initiatives · enveloppe · engagé · projeté · atterrissage · reste ou dépassement ».
 * Un seul composant pour la Clôture, les bandeaux, le Récapitulatif et le Suivi. Tous les chiffres viennent de la synthèse budgétaire du serveur (`entete`) ;
 * rien n'est calculé ici. Le reste et le dépassement sont toujours en positif et nommés (décision du porteur, 13 déc.).
 */
const props = defineProps<{ entete: EnteteBandeApi; nom?: string; total?: boolean; sansInitiatives?: boolean; /** Décomposition de l'atterrissage servie par le serveur : sans elle, le « i » ne donne que la définition. */ atterrissage?: Pick<AtterrissageApi, 'engage' | 'restant' | 'reserveComptee' | 'total' | 'disponible' | 'ecart'> | undefined }>()
const { t } = useI18n()
const f = useFormatBudget()
const k = (v: number | null): string => (v === null ? t('budget.roadmap.indefini') : `${f.formaterK(v)} k€`)
const kLigne = (v: number | null): string => (v === null ? t('budget.roadmap.indefini') : f.formaterK(v))
const ligne = (cle: string, v: number | null): { libelle: string; valeur: string } => ({ libelle: t(`definitions_budget.ligne.${cle}`), valeur: kLigne(v) })
const etiquette = (terme: string): string => t('definitions_budget.etiquette', { terme })
/** Calcul de l'atterrissage : chaque ligne est un montant du serveur, rien n'est additionné ici. */
const calculAtterrissage = computed(() => {
  const a = props.atterrissage
  if (a === undefined || a.total === null) return undefined
  return [ligne('consomme', a.engage), ligne('non_traites', a.restant), ...(a.reserveComptee === null ? [] : [ligne('reserve', a.reserveComptee)]), ligne('egal_atterrissage', a.total)]
})
const calculEcart = computed(() => {
  const a = props.atterrissage
  if (a === undefined || a.total === null || a.disponible === null) return undefined
  return [ligne('egal_atterrissage', a.total), ligne('moins_enveloppe', a.disponible), { libelle: t('definitions_budget.ligne.egal_ecart'), valeur: f.resteOuDepassement(a.ecart) }]
})
</script>

<template>
  <p
    class="entete-budget"
    :class="{ total }"
    data-testid="entete-budget"
  >
    <strong
      v-if="nom"
      class="nom"
    >{{ nom }}</strong>
    <span v-if="!sansInitiatives">{{ t('budget.roadmap.entete.initiatives', { n: entete.initiatives }, entete.initiatives) }}</span>
    <span>{{ t('budget.roadmap.entete.enveloppe') }} <b>{{ k(entete.enveloppe) }}</b><InfoCalcul
      :definition="t('definitions_budget.enveloppe')"
      :etiquette="etiquette(t('budget.roadmap.entete.enveloppe'))"
    /></span>
    <span>{{ t('budget.roadmap.entete.engage') }} <b>{{ k(entete.engage) }}</b><InfoCalcul
      :definition="t('definitions_budget.engage')"
      :etiquette="etiquette(t('budget.roadmap.entete.engage'))"
    /></span>
    <span>{{ t('budget.roadmap.entete.projete') }} <b>{{ k(entete.projete) }}</b><InfoCalcul
      :definition="t('definitions_budget.projete')"
      :etiquette="etiquette(t('budget.roadmap.entete.projete'))"
    /></span>
    <span>{{ t('budget.roadmap.entete.atterrissage') }} <b>{{ k(entete.atterrissage) }}</b><InfoCalcul
      :definition="t('definitions_budget.atterrissage')"
      :lignes="calculAtterrissage"
      :etiquette="etiquette(t('budget.roadmap.entete.atterrissage'))"
    /></span>
    <span v-if="entete.ecart !== null"><b
      :class="entete.ecart > 0 ? 'depasse' : 'reste'"
      data-testid="entete-ecart"
    >{{ t('budget.format.montant_k', { valeur: f.resteOuDepassement(entete.ecart) }) }} {{ t('budget.format.a_l_atterrissage') }}</b><InfoCalcul
      :definition="t('definitions_budget.ecart')"
      :lignes="calculEcart"
      :etiquette="etiquette(t('budget.roadmap.entete.atterrissage'))"
    /></span>
    <span class="extra"><slot /></span>
  </p>
</template>

<style scoped>
.entete-budget { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.3rem 1.1rem; margin: 0.3rem 0; padding: 0.5rem 0.75rem; font-size: 0.8125rem; background: var(--surface-douce); border-left: 3px solid var(--couleur-accent); border-radius: var(--rayon-petit); }
.entete-budget.total { font-weight: 600; background: var(--surface-douce); }
.nom { min-width: 7rem; }
.depasse { color: var(--texte-ecart); }
.reste { color: var(--statut-conforme); }
.extra { margin-left: auto; font-size: 0.75rem; color: var(--texte-secondaire); }
</style>
