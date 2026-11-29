<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'

/** Décisions / ADR : la liste générique, plus l'attente en jours des ADR proposés (`GET /adr-en-attente`). */
type Groupe = { cle: string | null; adrs: { adr: string; attenteJours: number; requisAvant: string | null }[] }
const { t } = useI18n()
const api = useApi()
const groupes = ref<readonly Groupe[]>([])
onMounted(async () => {
  try {
    groupes.value = await api.lire<Groupe[]>('adr-en-attente?groupe=enjeu')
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
    rubrique="adr"
    :supplements="supplements"
  />
</template>
