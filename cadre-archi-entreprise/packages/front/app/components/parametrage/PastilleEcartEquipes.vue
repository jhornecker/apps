<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import Pill from '~/components/socle/Pill.vue'
import Infobulle from '~/components/socle/Infobulle.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import type { LigneEcartEquipesApi } from '~/utils/equipes'

/**
 * Signal « capacité fixée − coût des équipes » d'un portefeuille pour un trimestre, en lecture seule (Roadmap, Budget, Équipes). Le serveur
 * calcule l'écart et le statut ; ici on ne fait que les écrire. Un signal, jamais une limite : rien n'est bloqué. Sans équipe, la pastille s'efface.
 */
const props = defineProps<{ ligne: LigneEcartEquipesApi | undefined; trimestre: string; court?: boolean; annuel?: boolean }>()
const { t } = useI18n()
const { formaterMontantK } = useFormatBudget()
const t2 = computed(() => props.trimestre.split('-').toReversed().join(' '))
const annee = computed(() => props.trimestre.slice(0, 4))
const montant = (euros: number | null): string => formaterMontantK(Math.abs(euros ?? 0))
const montants = (l: LigneEcartEquipesApi): { enveloppe: string; staffing: string; ecart: string } => ({ enveloppe: montant(l.capaciteAnnuelle), staffing: montant(l.coutAnnuel), ecart: montant(l.ecartAnnuel) })
/** Capacité complète du portefeuille (enveloppe annuelle − staffing annuel), lue au serveur : la même chose que la fenêtre Équipes. */
const completAnnuel = computed(() => {
  const l = props.ligne
  if (l === undefined || l.statutAnnuel === 'aucune_equipe') return ''
  if (l.statutAnnuel === 'cout_non_renseigne') return t('equipes.ecart.cout_non_renseigne')
  if (l.statutAnnuel === 'capacite_non_fixee') return t('equipes.ecart.bande_sans_enveloppe', montants(l))
  const dit = l.statutAnnuel === 'depassement' ? 'annuel_depassement' : l.statutAnnuel === 'disponible' ? 'annuel_disponible' : 'annuel_equilibre'
  return t('equipes.ecart.bande', { ...montants(l), ecart: t(`equipes.ecart.${dit}`, { ecart: montant(l.ecartAnnuel), annee: annee.value }) })
})
const complet = computed(() => {
  const l = props.ligne
  if (props.annuel === true) return completAnnuel.value
  if (l === undefined || l.statut === 'aucune_equipe') return ''
  if (l.statut === 'cout_non_renseigne') return t('equipes.ecart.cout_non_renseigne')
  if (l.statut === 'capacite_non_fixee') return t('equipes.ecart.capacite_non_fixee', { cout: montant(l.coutTrimestre) })
  if (l.statut === 'depassement') return t('equipes.ecart.depassement', { trimestre: t2.value, ecart: montant(l.ecart) })
  if (l.statut === 'equilibre') return t('equipes.ecart.equilibre', { trimestre: t2.value })
  return t('equipes.ecart.disponible', { trimestre: t2.value, ecart: montant(l.ecart) })
})
// Version courte (étiquette étroite de la Roadmap) : le montant disponible du portefeuille ; le détail est dans l'infobulle.
const texte = computed(() => {
  const l = props.ligne
  if (props.court !== true || l === undefined || complet.value === '') return complet.value
  if (props.annuel === true) {
    if (l.statutAnnuel === 'disponible') return t('equipes.ecart.annuel_court_disponible', { ecart: montant(l.ecartAnnuel), annee: annee.value })
    if (l.statutAnnuel === 'depassement') return t('equipes.ecart.annuel_court_depassement', { ecart: montant(l.ecartAnnuel), annee: annee.value })
    if (l.statutAnnuel === 'equilibre') return t('equipes.ecart.annuel_equilibre', { annee: annee.value })
    return l.statutAnnuel === 'cout_non_renseigne' ? t('equipes.ecart.court_cout_non_renseigne') : t('equipes.ecart.court_incomplet')
  }
  if (l.statut === 'disponible') return t('equipes.ecart.court_disponible', { ecart: montant(l.ecart), trimestre: t2.value })
  if (l.statut === 'depassement') return t('equipes.ecart.court_depassement', { ecart: montant(l.ecart), trimestre: t2.value })
  return l.statut === 'cout_non_renseigne' ? t('equipes.ecart.court_cout_non_renseigne') : t('equipes.ecart.court_incomplet')
})
const couleur = computed(() => {
  const st = props.annuel === true ? props.ligne?.statutAnnuel : props.ligne?.statut
  return st === 'depassement' ? 'attente' : st === 'disponible' || st === 'equilibre' ? 'conforme' : 'brouillon'
})
</script>

<template>
  <Infobulle
    v-if="texte !== ''"
    :titre="complet"
    :liste="[t(props.annuel === true ? 'equipes.ecart.aide_annuel' : 'equipes.ecart.aide')]"
  >
    <span
      class="ecart-equipes"
      :data-testid="`ecart-equipes-${ligne?.portefeuille ?? ''}`"
    >
      <Pill
        :libelle="texte"
        :couleur="couleur"
      />
      <span class="sr-only">{{ complet }}</span>
    </span>
  </Infobulle>
</template>

<style scoped>
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
