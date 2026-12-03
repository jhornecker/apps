<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ParametrageBudget from '~/components/budget/ParametrageBudget.vue'
import { lireErreurApi } from '~/utils/actions'
import type { CorpsBudget, ParametrageBudgetApi } from '~/utils/budget'

/**
 * Budget (extension, UX-E03-F01) : paramétrage de l'exercice fiscal, du coût moyen du j·h, des enveloppes et des seuils. Lecture ouverte
 * (permission de lecture du budget), écriture réservée à l'architecte ; le serveur valide et écrit. Sans l'extension, la page n'existe
 * pas : elle renvoie au Flash.
 */
const { t, te } = useI18n()
const api = useApi()
const { aRole } = useSession()
const { active, charger: chargerExtensions } = useExtensions()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const donnees = ref<ParametrageBudgetApi | undefined>(undefined)
const occupe = ref(false)
const erreur = ref('')
const confirmation = ref('')

const charger = async (): Promise<void> => {
  await chargerExtensions()
  if (!active('budget')) {
    await navigateTo('/flash')
    return
  }
  try {
    donnees.value = await api.lire<ParametrageBudgetApi>('budget/parametrage')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

const enregistrer = async (corps: CorpsBudget): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  confirmation.value = ''
  try {
    donnees.value = await api.ecrire<ParametrageBudgetApi>('commandes/definirParametrageBudget', 'POST', corps)
    confirmation.value = t('budget.enregistre')
  } catch (e) {
    const err = lireErreurApi(e)
    const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
    erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}

onMounted(charger)
definirEcran({ titre: t('budget.titre') })
</script>

<template>
  <div class="page-budget">
    <p
      v-if="etat === 'pret'"
      class="intro"
    >
      {{ t('budget.intro') }}
    </p>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur' || donnees === undefined"
      :texte="t('budget.erreur_chargement')"
      @reessayer="charger"
    />
    <template v-else>
      <p
        v-if="confirmation"
        class="confirmation"
        role="status"
      >
        {{ confirmation }}
      </p>
      <ParametrageBudget
        :donnees="donnees"
        :modifiable="aRole('architecte')"
        :occupe="occupe"
        :erreur="erreur"
        @enregistrer="enregistrer"
      />
    </template>
  </div>
</template>

<style scoped>
.page-budget { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.intro { margin: 0; color: var(--texte-secondaire); }
.confirmation { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); background: var(--surface-douce); border: 1px solid var(--statut-ok, var(--bordure)); }
</style>
