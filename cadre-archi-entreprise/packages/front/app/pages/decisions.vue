<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { GroupeDecisionsEnAttenteApi } from '~/api/instances.types'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import FenetreNouvelleDecision from '~/components/decision/FenetreNouvelleDecision.vue'

/** Décisions : la liste générique du registre (sept types), plus l'attente en jours des décisions soumises (`GET /decisions-en-attente`). */
const { t } = useI18n()
const api = useApiInstances()
const { etat: session } = useSession()
const nouvelle = ref(false)
const peutProposer = computed(() => session.value.roles.includes('architecte'))
const groupes = ref<readonly GroupeDecisionsEnAttenteApi[]>([])
onMounted(async () => {
  try {
    groupes.value = await api.lireDecisionsEnAttente({ groupe: 'enjeu' })
  } catch {
    groupes.value = []
  }
})
const supplements = computed(() => ({
  colonnes: [{ cle: 'attente', libelle: t('liste.attente') }, { cle: 'requisAvant', libelle: t('fiche.champ.requisAvant') }],
  valeurs: Object.fromEntries(
    groupes.value.flatMap((g) => g.adrs.map((a) => [a.adr, { attente: t('flash.jours', { n: a.attenteJours }), requisAvant: a.requisAvant ?? '' }] as const)),
  ),
}))
</script>

<template>
  <ListeObjets
    rubrique="decisions"
    :supplements="supplements"
  >
    <template #outils>
      <button
        v-if="peutProposer"
        type="button"
        class="bouton ambre"
        data-testid="nouvelle-decision"
        @click="nouvelle = true"
      >
        {{ t('geste_decision.creer.bouton') }}
      </button>
      <BoutonExportSlide
        commande="exporterSlideDecisions"
        :libelle="t('export.slide_decisions')"
        testid="exporter-slide-decisions"
      />
    </template>
  </ListeObjets>
  <FenetreNouvelleDecision
    v-if="nouvelle"
    @ferme="nouvelle = false"
  />
</template>

<style scoped>
.ambre { border-color: var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
</style>
