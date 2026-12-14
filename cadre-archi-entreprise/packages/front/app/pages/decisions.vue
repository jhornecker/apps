<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { GroupeDecisionsEnAttenteApi } from '~/api/instances.types'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'

/** Décisions : la liste générique du registre (sept types), plus l'attente en jours des décisions soumises (`GET /decisions-en-attente`). */
const { t, te } = useI18n()
const api = useApiInstances()
const groupes = ref<readonly GroupeDecisionsEnAttenteApi[]>([])
onMounted(async () => {
  try {
    groupes.value = await api.lireDecisionsEnAttente({ groupe: 'enjeu' })
  } catch {
    groupes.value = []
  }
})
/** « Requis avant » : une valeur fixe ou un type d'instance se lit en clair, un identifiant ou une date reste tel quel. */
const libelleRequis = (v: string | null): string => {
  if (v === null) return ''
  for (const cle of [`reference.fixe.${v}`, `choix.type_instance.${v}`]) if (te(cle)) return t(cle)
  return v
}
const supplements = computed(() => ({
  colonnes: [{ cle: 'attente', libelle: t('liste.attente') }, { cle: 'requisAvant', libelle: t('fiche.champ.requisAvant') }],
  valeurs: Object.fromEntries(
    groupes.value.flatMap((g) => g.adrs.map((a) => [a.adr, { attente: t('flash.jours', { n: a.attenteJours }), requisAvant: libelleRequis(a.requisAvant) }] as const)),
  ),
}))
</script>

<template>
  <ListeObjets
    rubrique="decisions"
    :supplements="supplements"
  >
    <template #outils>
      <BoutonExportSlide
        commande="exporterSlideDecisions"
        :libelle="t('export.slide_decisions')"
        testid="exporter-slide-decisions"
      />
    </template>
  </ListeObjets>
</template>
