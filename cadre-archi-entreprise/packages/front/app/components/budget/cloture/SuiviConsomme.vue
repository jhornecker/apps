<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import type { SuiviConsommeApi } from '~/api/budget.types'
import Tableau, { type Colonne } from '~/components/socle/Tableau.vue'
import Chargement from '~/components/socle/Chargement.vue'
import { useFormatBudget } from '~/composables/useFormatBudget'
import { useTitresObjets } from '~/composables/useTitresObjets'

/**
 * Signal de dépassement projeté par portefeuille (UX-E36, « Clôture et suivi ») : lu sur `GET budget/consumption-follow-up`, calculé par le serveur.
 * C'est un signal, pas une contrainte : rien n'est bloqué, il montre où l'atterrissage des initiatives dépasse leur budget et où il reste de la marge.
 */
const props = defineProps<{ exercice: string; version?: number }>()
const { t } = useI18n()
const api = useApiBudget()
const f = useFormatBudget()
const { charger: chargerTitres, titre } = useTitresObjets()
const suivi = ref<SuiviConsommeApi | null>(null)
const erreur = ref(false)
const lire = async (): Promise<void> => {
  try {
    suivi.value = await api.lireSuiviConsomme({ exercice: props.exercice })
    erreur.value = false
    await chargerTitres(suivi.value.portefeuilles.map((p) => p.portefeuille))
  } catch { suivi.value = null; erreur.value = true }
}
const colonnes = computed<Colonne[]>(() => [
  { cle: 'portefeuille', libelle: t('budget.suivi_consomme.portefeuille'), entete: true },
  { cle: 'initiatives', libelle: t('budget.suivi_consomme.initiatives') },
  { cle: 'depassement', libelle: t('budget.suivi_consomme.depassement'), aligne: 'droite' },
  { cle: 'marge', libelle: t('budget.suivi_consomme.marge'), aligne: 'droite' },
])
const lignes = computed(() => (suivi.value?.portefeuilles ?? []).map((p) => ({
  portefeuille: titre(p.portefeuille),
  initiatives: t('budget.suivi_consomme.n_en_depassement', { n: p.enDepassement, total: p.initiatives }),
  depassement: p.depassement > 0 ? f.formaterMontant(p.depassement) : t('budget.suivi_consomme.aucun'),
  marge: f.formaterMontant(p.marge),
  depassementBrut: p.depassement,
})))
onMounted(lire)
watch(() => [props.exercice, props.version], () => void lire())
</script>

<template>
  <section
    class="suivi-consomme"
    data-testid="suivi-consomme"
  >
    <h4>{{ t('budget.suivi_consomme.titre') }}</h4>
    <p class="aide">
      {{ t('budget.suivi_consomme.aide') }}
    </p>
    <p
      v-if="erreur"
      class="aide"
      role="alert"
    >
      {{ t('budget.suivi_consomme.erreur') }}
    </p>
    <Chargement v-else-if="suivi === null" />
    <p
      v-else-if="suivi.portefeuilles.length === 0"
      class="aide"
    >
      {{ t('budget.suivi_consomme.vide') }}
    </p>
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="lignes"
      cle-ligne="portefeuille"
      :classe-ligne="(l) => (Number(l['depassementBrut']) > 0 ? 'alerte' : undefined)"
      dense
    />
  </section>
</template>

<style scoped>
.suivi-consomme { display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { .suivi-consomme { grid-template-columns: minmax(0, 1fr); } }
h4 { margin: 0; font-size: 0.95rem; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.suivi-consomme :deep(tr.alerte td) { color: var(--graphe-alerte); font-weight: 600; }
</style>
