<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ParametrageCapacite from '~/components/capacite/ParametrageCapacite.vue'
import TaillesCharges from '~/components/capacite/TaillesCharges.vue'
import BacASable from '~/components/capacite/BacASable.vue'
import ComparaisonCapacite from '~/components/capacite/ComparaisonCapacite.vue'
import BandeTransverse from '~/components/capacite/BandeTransverse.vue'
import EchangesCapacite from '~/components/capacite/EchangesCapacite.vue'
import LissageCapacite from '~/components/capacite/LissageCapacite.vue'
import VerdictCapacite from '~/components/capacite/VerdictCapacite.vue'
import { lireErreurApi } from '~/utils/actions'
import { base64 } from '~/utils/base64'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import { hypothesesVides, type AnalyseImportApi, type ApplicationImportApi, type CapaciteScenarioApi, type ExportCapaciteApi, type HypothesesApi, type LigneComparaisonApi, type ParametresCapaciteApi, type VueLissageApi, type VueTransverseApi } from '~/utils/capacite'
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
const session = useSession()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const scenarios = ref<readonly LigneScenarioApi[]>([])
const scenario = ref(typeof route.query['scenario'] === 'string' ? route.query['scenario'] : '')
const onglet = ref(typeof route.query['onglet'] === 'string' ? route.query['onglet'] : 'verdict')
const donnees = ref<ParametresCapaciteApi | undefined>(undefined)
const capacite = ref<CapaciteScenarioApi | undefined>(undefined)
const erreur = ref('')
const occupe = ref(false)
const hypotheses = ref<HypothesesApi>({})
const comparaison = ref<readonly LigneComparaisonApi[]>([])
const selection = ref<readonly string[]>([])
const lissage = ref<VueLissageApi | undefined>(undefined)
const transverse = ref<VueTransverseApi | undefined>(undefined)
const apercu = ref<AnalyseImportApi | null>(null)
const resultatImport = ref<ApplicationImportApi | null>(null)
const exporte = ref<Pick<ExportCapaciteApi, 'nom' | 'taille'> | null>(null)
const refus = ref<readonly string[]>([])
let fichierImport: { nom: string; contenuBase64: string } | null = null
const propose = ref<{ id: string; horsTolerance: readonly string[] } | null>(null)
const decision = ref<{ id: string; mode: 'propose' | 'indisponible' } | null>(null)
let sequence = 0

const onglets = computed(() => [
  { cle: 'verdict', libelle: t('capacite.onglet.verdict') },
  { cle: 'tailles', libelle: t('capacite.onglet.tailles') },
  { cle: 'lissage', libelle: t('capacite.onglet.lissage') },
  { cle: 'transverse', libelle: t('capacite.onglet.transverse') },
  { cle: 'echanges', libelle: t('capacite.onglet.echanges') },
  { cle: 'parametrage', libelle: t('capacite.onglet.parametrage') },
])

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const detail = `erreur.detail.${err.detail ?? ''}`
  const code = `erreur.${err.code}`
  if (err.detail !== undefined && t(detail) !== detail) erreur.value = t(detail)
  else if (t(code) === code) erreur.value = t('erreur.generique')
  else erreur.value = t(code)
}

/** Lit la capacité du scénario ; avec des hypothèses, par la lecture « bac à sable » (POST, rien n'est écrit). La dernière réponse seule compte. */
const chargerScenario = async (): Promise<void> => {
  if (scenario.value === '') return
  const mien = ++sequence
  try {
    const c = hypothesesVides(hypotheses.value)
      ? await api.lire<CapaciteScenarioApi>(`capacite/${encodeURIComponent(scenario.value)}`)
      : await api.ecrire<CapaciteScenarioApi>('commandes/lireCapacite', 'POST', { scenario: scenario.value, hypotheses: hypotheses.value })
    if (mien !== sequence) return
    capacite.value = c
    etat.value = 'pret'
  } catch {
    if (mien === sequence) etat.value = 'erreur'
  }
}
const chargerComparaison = async (): Promise<void> => {
  if (selection.value.length < 2) {
    comparaison.value = []
    return
  }
  try {
    comparaison.value = (await api.lire<{ lignes: readonly LigneComparaisonApi[] }>(`capacite/comparaison?scenarios=${selection.value.map(encodeURIComponent).join(',')}&annee=${String(capacite.value?.annee ?? '')}`)).lignes
  } catch (e) {
    dire(e)
  }
}
const chargerLissage = async (squads?: number, tolerance?: number): Promise<void> => {
  if (scenario.value === '') return
  const p = new URLSearchParams()
  if (squads !== undefined) p.set('squads', String(squads))
  if (tolerance !== undefined) p.set('tolerance', String(tolerance))
  try {
    const requete = p.size === 0 ? '' : `?${p.toString()}`
    lissage.value = await api.lire<VueLissageApi>(`capacite/${encodeURIComponent(scenario.value)}/lissage${requete}`)
  } catch (e) {
    dire(e)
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
  selection.value = [scenario.value]
  await chargerScenario()
}
onMounted(charger)
watch(scenario, () => {
  erreur.value = ''
  hypotheses.value = {}
  selection.value = [scenario.value]
  lissage.value = undefined
  transverse.value = undefined
  apercu.value = null
  resultatImport.value = null
  propose.value = null
  decision.value = null
  void chargerScenario()
  if (onglet.value === 'lissage') void chargerLissage()
  if (onglet.value === 'transverse') void chargerTransverse()
})
const chargerTransverse = async (): Promise<void> => {
  if (scenario.value === '') return
  try {
    transverse.value = await api.lire<VueTransverseApi>(`capacite/${encodeURIComponent(scenario.value)}/transverse`)
  } catch (e) {
    dire(e)
  }
}
watch(onglet, (o) => {
  if (o === 'lissage' && lissage.value === undefined) void chargerLissage()
  if (o === 'transverse' && transverse.value === undefined) void chargerTransverse()
})
watch(selection, () => void chargerComparaison())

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
const changerHypotheses = async (h: HypothesesApi): Promise<void> => {
  hypotheses.value = h
  await chargerScenario()
}
const choisirComparaison = (ids: readonly string[]): void => {
  selection.value = [scenario.value, ...ids.filter((x) => x !== scenario.value)].slice(0, 3)
}
const ajouterSquad = (squad: { code: string; debut: string; fin: string; pretePar: string | null; decision: string | null }): Promise<void> => ecrire('ajouterSquadScenario', { id: scenario.value, squad: { ...squad, gabarit: null } })
const retirerSquad = (code: string): Promise<void> => ecrire('retirerSquadScenario', { id: scenario.value, code })
const proposerLisse = async (squads: number, tolerance: number): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    const r = await api.ecrire<{ scenario: { id: string }; horsTolerance: readonly string[] }>('commandes/proposerPlacementLisse', 'POST', { scenario: scenario.value, squads, tolerance })
    propose.value = { id: r.scenario.id, horsTolerance: r.horsTolerance }
    decision.value = null
    scenarios.value = await api.lire<LigneScenarioApi[]>('scenarios')
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const preparerDecision = async (id: string): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  try {
    const r = await api.ecrire<{ decision: { id: string }; mode: 'propose' | 'indisponible' }>('commandes/proposerDecisionLissage', 'POST', { scenario: id })
    decision.value = { id: r.decision.id, mode: r.mode }
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const surcharger = async (s: { initiative: string; equipe: string; pourcentage: number | null; jours: number | null; justification: string }): Promise<void> => {
  await ecrire('definirSurchargeTransverse', { id: s.initiative, equipe: s.equipe, pourcentage: s.pourcentage, jours: s.jours, justification: s.justification })
  await chargerTransverse()
}
const retirerSurcharge = async (initiative: string, equipe: string): Promise<void> => {
  await ecrire('retirerSurchargeTransverse', { id: initiative, equipe })
  await chargerTransverse()
}
const exporter = async (): Promise<void> => {
  if (occupe.value || portefeuille.value === '') return
  occupe.value = true
  erreur.value = ''
  try {
    const r = await api.ecrire<ExportCapaciteApi>('commandes/exporterCapacite', 'POST', { portefeuille: portefeuille.value, annee: capacite.value?.annee })
    declencherTelechargement(r.nom, r.type, octetsDepuisBase64(r.contenuBase64))
    exporte.value = { nom: r.nom, taille: r.taille }
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const deposer = async (fichier: File): Promise<void> => {
  if (occupe.value) return
  occupe.value = true
  erreur.value = ''
  refus.value = []
  resultatImport.value = null
  try {
    fichierImport = { nom: fichier.name, contenuBase64: base64(new Uint8Array(await fichier.arrayBuffer())) }
    apercu.value = await api.ecrire<AnalyseImportApi>('commandes/previsualiserImportCapacite', 'POST', fichierImport)
  } catch (e) {
    apercu.value = null
    fichierImport = null
    dire(e)
  } finally {
    occupe.value = false
  }
}
const appliquer = async (ids: readonly string[]): Promise<void> => {
  if (occupe.value || fichierImport === null) return
  occupe.value = true
  erreur.value = ''
  try {
    resultatImport.value = await api.ecrire<ApplicationImportApi>('commandes/appliquerImportCapacite', 'POST', { ...fichierImport, retenus: ids })
    apercu.value = null
    fichierImport = null
    await chargerScenario()
    transverse.value = undefined
    lissage.value = undefined
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const abandonner = (): void => {
  apercu.value = null
  fichierImport = null
}
const saisirInitiative = (id: string, champs: Record<string, string | number | null>): Promise<void> => ecrire('definirChargeInitiative', { id, ...champs })
const saisirLot = (lot: string, champs: Record<string, string | number | null>): Promise<void> => ecrire('definirChargeLot', { lot, ...champs })
const peutModifier = computed(() => capacite.value !== undefined && (capacite.value.scenario.statut === 'brouillon' || capacite.value.scenario.statut === 'soumis') && session.aRole('architecte', 'porteur'))
const peutProposer = computed(() => session.aRole('architecte'))
const peutModifierInitiatives = computed(() => session.aRole('architecte', 'porteur'))
const portefeuillesChoix = computed(() => (donnees.value?.portefeuilles ?? []).map((p) => ({ code: p.code, libelle: p.libelle })))
const choixComparaison = computed(() => scenarios.value.filter((s) => s.statut !== 'archive').map((s) => ({ id: s.id, libelle: libelleScenario(s) })))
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
        <div
          v-if="onglet === 'verdict' && capacite"
          class="verdict-ecran"
        >
          <VerdictCapacite
            :capacite="capacite"
            :modifiable="peutModifier"
            :occupe="occupe"
            :portefeuilles="portefeuillesChoix"
            @ajouter-squad="ajouterSquad"
            @retirer-squad="retirerSquad"
          />
          <BacASable
            :capacite="capacite"
            :occupe="occupe"
            @change="changerHypotheses"
          />
          <ComparaisonCapacite
            :lignes="comparaison"
            :choix="choixComparaison"
            :selection="selection"
            @choisir="choisirComparaison"
          />
        </div>
        <LissageCapacite
          v-else-if="onglet === 'lissage' && lissage"
          :vue="lissage"
          :peut-proposer="peutProposer"
          :occupe="occupe"
          :propose="propose"
          :decision="decision"
          @recalculer="chargerLissage"
          @proposer="proposerLisse"
          @decider="preparerDecision"
        />
        <BandeTransverse
          v-else-if="onglet === 'transverse' && transverse"
          :vue="transverse"
          :modifiable="peutModifierInitiatives"
          :occupe="occupe"
          @surcharger="surcharger"
          @retirer="retirerSurcharge"
        />
        <EchangesCapacite
          v-else-if="onglet === 'echanges'"
          :portefeuille="portefeuille"
          :libelle-portefeuille="libelle(portefeuille)"
          :peut-importer="peutProposer"
          :occupe="occupe"
          :apercu="apercu"
          :resultat="resultatImport"
          :exporte="exporte"
          :refus="refus"
          @exporter="exporter"
          @deposer="deposer"
          @refuser="refus = $event"
          @appliquer="appliquer"
          @abandonner="abandonner"
        />
        <ParametrageCapacite
          v-else-if="onglet === 'parametrage' && donnees"
          :donnees="donnees"
          :portefeuille="portefeuille"
          :libelle="libelle(portefeuille)"
        />
        <TaillesCharges
          v-else-if="onglet === 'tailles' && capacite"
          :saisies="capacite.saisies"
          :lots="capacite.lots"
          :occupe="occupe"
          :cout-dev-trimestre="capacite.coutDevTrimestre"
          @initiative="saisirInitiative"
          @lot="saisirLot"
        />
      </Onglets>
    </template>
  </div>
</template>

<style scoped>
.capacite, .verdict-ecran { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.intro { margin: 0; color: var(--texte-secondaire); }
.choix { display: grid; gap: 0.3rem; max-width: 34rem; font-weight: 600; }
.choix select { width: 100%; max-width: 34rem; font: inherit; padding: 0.4rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); color: var(--texte); }
.erreur { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-ecart); }
</style>
