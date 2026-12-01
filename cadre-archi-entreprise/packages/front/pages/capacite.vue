<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ParametrageCapacite from '~/components/capacite/ParametrageCapacite.vue'
import TaillesCharges from '~/components/capacite/TaillesCharges.vue'
import { lireErreurApi } from '~/utils/actions'
import type { CapaciteScenarioApi, ParametresCapaciteApi } from '~/utils/capacite'
import type { LigneScenarioApi } from '~/utils/scenarios'

/**
 * Capacité (extension, L5-E01) : la capacité à faire en squads d'un scénario de portefeuille. Un onglet par sujet : paramétrage des
 * gabarits, tailles et charges, et (selon l'avancement de l'epic) verdict, lissage, ressources transverses, export et import. Tout chiffre
 * vient du serveur (`GET /capacite/:scenario`) ; cette page ne fait que présenter et émettre les gestes. Sans l'extension, la page
 * n'existe pas : elle renvoie au Flash.
 */
const { t } = useI18n()
const api = useApi()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const scenarios = ref<readonly LigneScenarioApi[]>([])
const scenario = ref(typeof route.query['scenario'] === 'string' ? route.query['scenario'] : '')
const onglet = ref(typeof route.query['onglet'] === 'string' ? route.query['onglet'] : 'tailles')
const donnees = ref<ParametresCapaciteApi | undefined>(undefined)
const capacite = ref<CapaciteScenarioApi | undefined>(undefined)
const erreur = ref('')
const occupe = ref(false)

const onglets = computed(() => [
  { cle: 'parametrage', libelle: t('capacite.onglet.parametrage') },
  { cle: 'tailles', libelle: t('capacite.onglet.tailles') },
])

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const detail = `erreur.detail.${err.detail ?? ''}`
  const code = `erreur.${err.code}`
  erreur.value = err.detail !== undefined && t(detail) !== detail ? t(detail) : t(code) !== code ? t(code) : t('erreur.generique')
}

const chargerScenario = async (): Promise<void> => {
  if (scenario.value === '') return
  try {
    capacite.value = await api.lire<CapaciteScenarioApi>(`capacite/${encodeURIComponent(scenario.value)}`)
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}

const charger = async (): Promise<void> => {
  await chargerExtensions()
  if (!active('capacite')) {
    await navigateTo('/flash')
    return
  }
  await chargerParametrage()
  try {
    donnees.value = await api.lire<ParametresCapaciteApi>('capacite/parametres')
    scenarios.value = await api.lire<LigneScenarioApi[]>('scenarios')
  } catch {
    etat.value = 'erreur'
    return
  }
  const visibles = scenarios.value.filter((s) => s.statut !== 'archive')
  if (scenario.value === '' || !visibles.some((s) => s.id === scenario.value)) scenario.value = (visibles.find((s) => s.statut === 'elu') ?? visibles[0])?.id ?? ''
  if (scenario.value === '') {
    etat.value = 'vide'
    return
  }
  await chargerScenario()
}
onMounted(charger)
watch(scenario, () => {
  erreur.value = ''
  void chargerScenario()
})

const portefeuille = computed(() => capacite.value?.portefeuille.code ?? '')

const ecrire = async (commande: string, corps: Record<string, unknown>): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corps)
    await chargerScenario()
  } catch (e) {
    dire(e)
    await chargerScenario()
  } finally {
    occupe.value = false
  }
}
const saisirInitiative = (id: string, champs: Record<string, string | number | null>): Promise<void> => ecrire('definirChargeInitiative', { id, ...champs })
const saisirLot = (lot: string, champs: Record<string, string | number | null>): Promise<void> => ecrire('definirChargeLot', { lot, ...champs })
const libelleScenario = (s: LigneScenarioApi): string =>
  t('capacite.scenario_option', { id: s.id, titre: s.titre, portefeuille: libelle(s.portefeuille), statut: t(`statut.scenario.${s.statut}`) })
</script>

<template>
  <div
    v-if="active('capacite')"
    class="capacite"
  >
    <p class="intro">
      {{ t('capacite.intro') }}
    </p>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <EtatVide
      v-else-if="etat === 'vide'"
      :titre="t('capacite.aucun_scenario')"
      :texte="t('capacite.aucun_scenario_texte')"
    />
    <template v-else>
      <label class="choix">
        {{ t('capacite.scenario') }}
        <select v-model="scenario">
          <option
            v-for="s in scenarios.filter((x) => x.statut !== 'archive')"
            :key="s.id"
            :value="s.id"
          >{{ libelleScenario(s) }}</option>
        </select>
      </label>
      <p
        v-if="erreur !== ''"
        class="erreur"
        role="alert"
      >
        {{ erreur }}
      </p>
      <Onglets
        v-model="onglet"
        :onglets="onglets"
        :etiquette="t('capacite.onglet.titre')"
      >
        <ParametrageCapacite
          v-if="onglet === 'parametrage' && donnees"
          :donnees="donnees"
          :portefeuille="portefeuille"
          :libelle="libelle(portefeuille)"
        />
        <TaillesCharges
          v-else-if="onglet === 'tailles' && capacite"
          :saisies="capacite.saisies"
          :lots="capacite.lots"
          :occupe="occupe"
          @initiative="saisirInitiative"
          @lot="saisirLot"
        />
      </Onglets>
    </template>
  </div>
</template>

<style scoped>
.capacite { display: grid; gap: 1.25rem; }
.intro { margin: 0; color: var(--texte-secondaire); }
.choix { display: grid; gap: 0.3rem; max-width: 34rem; font-weight: 600; }
.choix select { font: inherit; padding: 0.4rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.erreur { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-ecart); }
</style>
