<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BarreVue from '~/components/budget/BarreVue.vue'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import EnteteCampagne from '~/components/budget/campagne/EnteteCampagne.vue'
import EtapeArbitrer from '~/components/budget/campagne/EtapeArbitrer.vue'
import EtapeCloturer from '~/components/budget/campagne/EtapeCloturer.vue'
import EtapePlanifier from '~/components/budget/campagne/EtapePlanifier.vue'
import EtapesCampagne from '~/components/budget/campagne/EtapesCampagne.vue'
import SansExerciceCampagne from '~/components/budget/campagne/SansExerciceCampagne.vue'
import SelecteurCampagne from '~/components/budget/campagne/SelecteurCampagne.vue'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { useCampagneCourante } from '~/composables/useCampagneCourante'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { useLibellesCampagne } from '~/composables/useLibellesCampagne'
import { useModeEdition } from '~/composables/useModeEdition'
import type { ListeExercicesApi, ResumeExerciceApi } from '~/utils/budget'
import { vueLivree, type CleVue } from '~/utils/campagne'
import { criteresCampagneDeRequete, etapeDeVue, exerciceDeCampagne, requeteDeCriteresCampagne, vueDEtape, type CriteresCampagneApi, type EtapeCampagne } from '~/utils/grille-campagne'

/** Campagne budgétaire (UX-E04-F17, F18, F19) : étapes Arbitrer (`grille`), Planifier (`simplifiee`, `budget`, `capacitaire`), Clôturer (`cloture`) ; état dans l'URL. */
const { t } = useI18n()
const api = useApi()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()
const { edition } = useModeEdition()
const requete = (): Record<string, unknown> => (route.query ?? {}) as Record<string, unknown>

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercices = ref<readonly ResumeExerciceApi[]>([])
const peutCreer = ref(false)
const parDefaut = ref<string | null>(null)
const courant = ref(exerciceDeCampagne(requete()['campagne']) ?? String(requete()['exercice'] ?? ''))
const vue = ref<CleVue>(vueLivree(requete()['vue']))
const etape = computed(() => etapeDeVue(vue.value))
const criteres = ref<CriteresCampagneApi>(criteresCampagneDeRequete(requete()))
const fiche = useFicheArbitrage((remplacer) => synchroniserUrl(remplacer))
fiche.depuisRequete(requete())
const campagnes = useCampagneCourante(criteres)
const version = ref(0)
const resume = computed(() => exercices.value.find((x) => x.id === courant.value))
const clos = computed(() => resume.value?.statut === 'clos')
const synthese = computed(() => campagnes.synthese.value?.synthese)
const { annee, annuelle, court, nom, portee, mois, titre } = useLibellesCampagne(synthese, resume, etape, libelle)
const avecCapacite = computed(() => active('capacite'))

/** URL de la page ; elle remplace l'entrée courante, sauf à l'ouverture de la fiche (le retour arrière la ferme, V7-6). */
const synchroniserUrl = (remplacer = true): void => {
  void navigateTo({ path: '/arbitrage', query: {
    ...(courant.value === '' ? {} : { exercice: courant.value }), ...(campagnes.campagne.value === null ? {} : { campagne: campagnes.campagne.value }), vue: vue.value,
    ...requeteDeCriteresCampagne(criteres.value), ...fiche.requete(),
  } }, { replace: remplacer })
}
const lireExercices = async (): Promise<void> => {
  ({ exercices: exercices.value, peutCreer: peutCreer.value, campagneParDefaut: parDefaut.value } = await api.lire<ListeExercicesApi>('budget/exercices'))
}
/** Relit la campagne et les exercices (statut clos après la clôture de l'annuelle). */
const relire = async (): Promise<void> => {
  version.value++
  await Promise.all([campagnes.relire(etape.value === 'arbitrer'), lireExercices().catch(() => undefined)])
}
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  await chargerExtensions()
  if (!active('budget')) {
    await navigateTo('/flash')
    return
  }
  await chargerParametrage()
  try {
    await lireExercices()
  } catch {
    etat.value = 'erreur'
    return
  }
  // Sans exercice dans l'URL (menu « Arbitrage ») : celui que le serveur désigne, qui a une campagne en cours de préférence.
  if (!exercices.value.some((x) => x.id === courant.value)) courant.value = parDefaut.value ?? ''
  if (courant.value === '') {
    etat.value = 'vide'
    return
  }
  await campagnes.charger(courant.value, requete()['campagne'], etape.value === 'arbitrer')
  etat.value = 'pret'
  synchroniserUrl()
}
onMounted(charger)

const choisirEtape = (e: EtapeCampagne): void => {
  vue.value = vueDEtape(e)
  synchroniserUrl()
  if (e === 'arbitrer') void campagnes.relire()
}
const choisirVue = (v: CleVue): void => {
  vue.value = vueLivree(v)
  synchroniserUrl()
}
const choisirCampagne = (c: string): void => {
  void campagnes.choisir(c, etape.value === 'arbitrer')
  synchroniserUrl()
}
const changerCriteres = (c: CriteresCampagneApi): void => {
  criteres.value = c
  synchroniserUrl()
  void campagnes.relire()
}
// « Capacitaire » n'existe qu'avec l'extension Capacité : sans elle, vue Simplifiée.
watch([vue, avecCapacite, etat], () => { if (etat.value === 'pret' && vue.value === 'capacitaire' && !avecCapacite.value) choisirVue('simplifiee') })
// Retour arrière, lien collé : l'URL redevient la source de la vue, des critères et de la fiche.
watch(() => route.query, () => {
  const c = criteresCampagneDeRequete(requete())
  if (JSON.stringify(c) !== JSON.stringify(criteres.value)) {
    criteres.value = c
    void campagnes.relire()
  }
  vue.value = vueLivree(requete()['vue'])
  fiche.depuisRequete(requete())
})
const ouvert = async (resultat: unknown): Promise<void> => {
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') courant.value = id
  await charger()
}
</script>

<template>
  <div
    v-if="active('budget')"
    class="campagne"
  >
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.campagne.erreur_chargement')"
      @reessayer="charger"
    />
    <SansExerciceCampagne
      v-else-if="etat === 'vide'"
      :peut-creer="peutCreer"
      :exercices="exercices"
      @ouvert="ouvert"
    />
    <template v-else>
      <EnteteCampagne
        :annee="resume?.annee ?? ''"
        :nom="nom"
        :mois="mois"
        :titre="titre"
        :etape="etape"
        :etat="synthese?.etat ?? null"
      >
        <BarreVue
          v-if="etape === 'planifier'"
          :vue="vue"
          :avec-capacite="avecCapacite"
          @choisir="choisirVue"
        />
        <BasculeEdition
          v-if="etape !== 'cloturer'"
          :desactive="clos"
        />
      </EnteteCampagne>
      <EtapesCampagne
        :etape="etape"
        :annuelle="annuelle"
        :cloture-en-fin-exercice="campagnes.synthese.value?.bandeau.clotureEnFinExercice ?? false"
        @choisir="choisirEtape"
      />
      <SelecteurCampagne
        v-if="campagnes.ouvertes.value.length > 0 && campagnes.campagne.value !== null"
        :campagnes="campagnes.ouvertes.value"
        :model-value="campagnes.campagne.value"
        :libelle="libelle"
        @update:model-value="choisirCampagne"
      />
      <EtatVide
        v-if="campagnes.campagne.value === null && !campagnes.erreur.value"
        :titre="t('budget.arbitrer.aucune_campagne')"
        :texte="t('budget.arbitrer.aucune_campagne_texte')"
      />
      <Erreur
        v-else-if="campagnes.erreur.value"
        :texte="t('budget.arbitrer.erreur_lecture')"
        @reessayer="campagnes.relire(etape === 'arbitrer')"
      />
      <template v-else>
        <BandeauCampagnePeriode
          v-if="campagnes.synthese.value"
          :synthese="campagnes.synthese.value"
          :portee="portee"
          :libelle="libelle"
        />
        <EtapeArbitrer
          v-if="etape === 'arbitrer'"
          v-bind="{ grille: campagnes.grille.value, criteres, nom }"
          :portee="portee"
          :libelle="libelle"
          :edition="edition && !clos"
          @criteres="changerCriteres"
          @modifie="relire"
          @ouvrir="(id) => fiche.afficher(id)"
        />
        <EtapePlanifier
          v-else-if="etape === 'planifier'"
          :exercice="courant"
          :campagne="campagnes.campagne.value"
          :vue="vue === 'capacitaire' && !avecCapacite ? 'simplifiee' : vue"
          :annuelle="annuelle"
          :portee="portee"
          :libelle="libelle"
          :version="version"
          @ouvrir="(id) => fiche.afficher(id)"
          @modifie="relire"
        />
        <EtapeCloturer
          v-else-if="campagnes.campagne.value !== null"
          :campagne="campagnes.campagne.value"
          :exercice="courant"
          :annee="annee"
          :nom="nom"
          :court="court"
          :portee="portee"
          :libelle="libelle"
          :version="version"
          @revenir="choisirEtape('arbitrer')"
          @modifie="relire"
        />
      </template>
      <FicheArbitrage
        v-if="fiche.initiative.value !== null && courant !== ''"
        :id="fiche.initiative.value"
        :exercice="courant"
        :campagne="campagnes.campagne.value"
        :onglet="fiche.onglet.value"
        :libelle="libelle"
        @ferme="fiche.masquer"
        @onglet="fiche.allerA"
        @modifie="relire"
      />
    </template>
  </div>
</template>

<style scoped>
.campagne { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
</style>
