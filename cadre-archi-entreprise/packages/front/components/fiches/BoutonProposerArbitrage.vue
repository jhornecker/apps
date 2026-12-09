<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { lireErreurApi } from '~/utils/actions'
import { lienFiche } from '~/utils/ids'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * « Proposer un arbitrage » : crée en un clic un brouillon de décision d'arbitrage depuis une alerte (correspondance non tenue,
 * adhérence en conflit), puis ouvre sa fiche. L'écart et les options viennent du serveur (calculées par du code) ; l'assistant
 * rédige le corps en brouillon, ou le corps reste vide. Réservé à l'architecte (le serveur contrôle de toute façon).
 */
const props = defineProps<{
  nature: 'dependance_non_tenue' | 'adherence_conflit'
  /** Les deux initiatives en jeu (la dépendante, puis la prérequise). */
  initiatives: readonly [string, string]
  ecartJours?: number | null | undefined
  portefeuille?: string | null | undefined
}>()
const { t, te } = useI18n()
const api = useApi()
const { etat: session } = useSession()
const visible = computed(() => session.value.roles.includes('architecte'))
const occupe = ref(false)
const erreur = ref('')
const corps = ref<'redige' | 'vide' | ''>('')

const proposer = async (): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  corps.value = ''
  try {
    const r = await api.ecrire<{ decision: { id: string }; corps: 'redige' | 'vide' }>('commandes/proposerArbitrage', 'POST', {
      nature: props.nature, initiatives: [...props.initiatives],
      ...(props.ecartJours === undefined || props.ecartJours === null ? {} : { ecartJours: props.ecartJours }),
      ...(props.portefeuille === undefined || props.portefeuille === null ? {} : { portefeuille: props.portefeuille }),
    })
    corps.value = r.corps
    await navigateTo(lienFiche(r.decision.id))
  } catch (e) {
    const err = lireErreurApi(e)
    erreur.value = te(`erreur.${err.code}`) ? t(`erreur.${err.code}`, { champ: err.chemin ?? '' }) : t('erreur.generique')
  } finally {
    occupe.value = false
  }
}
</script>

<template>
  <span
    v-if="visible"
    class="arbitrage"
  >
    <button
      type="button"
      :disabled="occupe"
      @click="proposer"
    >
      {{ occupe ? t('action.envoi') : t('arbitrage.proposer') }}
    </button>
    <span
      v-if="corps === 'vide'"
      role="status"
      class="info"
    >{{ t('arbitrage.corps_vide') }}</span>
    <MessageErreur
      :message="erreur"
      balise="span"
    />
  </span>
</template>

<style scoped>
.arbitrage { display: inline-flex; align-items: center; gap: 0.6rem; }
.info { color: var(--texte-secondaire); font-size: 0.85rem; }
.erreur { color: var(--statut-ecart); font-size: 0.85rem; }
</style>
