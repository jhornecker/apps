<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauCampagne from '~/components/budget/BandeauCampagne.vue'
import BarreCampagne from '~/components/budget/BarreCampagne.vue'
import BarreVue from '~/components/budget/BarreVue.vue'
import BoutonOuvrirExercice from '~/components/budget/BoutonOuvrirExercice.vue'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import EtapesCampagne from '~/components/budget/campagne/EtapesCampagne.vue'
import GrilleCampagne from '~/components/budget/campagne/GrilleCampagne.vue'
import SansBudgetCampagne from '~/components/budget/campagne/SansBudgetCampagne.vue'
import SelecteurCampagne from '~/components/budget/campagne/SelecteurCampagne.vue'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import CampagneBudget from '~/components/budget/roadmap/CampagneBudget.vue'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import CampagneSimplifiee from '~/components/budget/roadmap/CampagneSimplifiee.vue'
import SelecteurExercice from '~/components/budget/SelecteurExercice.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import { useBandeauCampagne } from '~/composables/useBandeauCampagne'
import { useCampagneCourante } from '~/composables/useCampagneCourante'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { useModeEdition } from '~/composables/useModeEdition'
import { actionPrendreSnapshot, type ListeExercicesApi, type ResumeExerciceApi } from '~/utils/budget'
import { vueLivree, type CleVue } from '~/utils/campagne'
import type { OngletFiche } from '~/utils/fiche-arbitrage'
import { criteresCampagneDeRequete, etapeDeVue, exerciceDeCampagne, moisDeCampagne, requeteDeCriteresCampagne, type CriteresCampagneApi, type EtapeCampagne } from '~/utils/grille-campagne'

/**
 * Campagne budgétaire (UX-E04-F17, F08) : les étapes, le sélecteur de campagne, puis l'étape courante. « 1 · Arbitrer » (`?vue=grille`) : bandeau de la
 * campagne, initiatives sans budget, `GrilleCampagne` ; « 2 · Planifier » : les vues Roadmap (F09), sous leur cadre F08 jusqu'au lot L11. Exercice, campagne,
 * vue, critères et fiche ouverte sont dans l'URL. Tout chiffre vient du serveur ; après chaque écriture, l'étape et ses bandeaux sont relus.
 */
const { t, d } = useI18n()
const api = useApi()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()
const { edition } = useModeEdition()
const requete = (): Record<string, unknown> => (route.query ?? {}) as Record<string, unknown>
const texte = (v: unknown): string => (typeof v === 'string' ? v : '')

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercices = ref<readonly ResumeExerciceApi[]>([])
const peutCreer = ref(false)
const courant = ref(exerciceDeCampagne(requete()['campagne']) ?? texte(requete()['exercice']))
const vue = ref<CleVue>(vueLivree(requete()['vue']))
const etape = computed(() => etapeDeVue(vue.value))
const criteres = ref<CriteresCampagneApi>(criteresCampagneDeRequete(requete()))
const portefeuille = ref<string | null>(texte(requete()['portefeuille']) || null)
const fiche = useFicheArbitrage()
fiche.depuisRequete(requete())
const campagnes = useCampagneCourante(criteres)
const prendre = ref(false)
const version = ref(0)
const information = ref('')
const { bandeau, erreur: erreurBandeau, deplie, basculer, charger: chargerBandeau } = useBandeauCampagne(vue)
const resume = computed(() => exercices.value.find((x) => x.id === courant.value))
const clos = computed(() => bandeau.value?.statut === 'clos')
const grille = computed(() => campagnes.grille.value)
const synthese = computed(() => campagnes.synthese.value?.synthese)
const annuelle = computed(() => synthese.value?.nature === 'annuelle')
const court = computed(() => (synthese.value === undefined ? '' : t(`budget.periode_campagne.${synthese.value.periode}`)))
const nom = computed(() => (synthese.value === undefined ? '' : annuelle.value ? t('budget.arbitrer.nom_annuelle', { annee: resume.value?.annee ?? '' }) : t('budget.arbitrer.nom', { periode: court.value, annee: resume.value?.annee ?? '' })))
const portee = computed(() => (synthese.value === undefined || annuelle.value ? t('budget.arbitrer.tous_portefeuilles') : synthese.value.portefeuilles.map((p) => libelle(p.portefeuille)).join(', ')))
const mois = computed(() => {
  const m = synthese.value === undefined || resume.value === undefined ? null : moisDeCampagne(synthese.value.trimestres, resume.value.annee, resume.value.debutMois)
  return m === null ? '' : t('budget.arbitrer.fil_mois', { debut: d(m.debut, 'moisBref'), fin: d(m.fin, 'moisBref') })
})
const nomParDefaut = computed(() => t('budget.snapshot.nom_defaut', { date: d(new Date(), 'jourMois') }))

/** URL de la page ; elle remplace l'entrée courante, sauf à l'ouverture de la fiche (le retour arrière la ferme, V7-6). */
const synchroniserUrl = (remplacer = true): void => {
  void navigateTo({ path: '/arbitrage', query: {
    ...(courant.value === '' ? {} : { exercice: courant.value }), ...(campagnes.campagne.value === null ? {} : { campagne: campagnes.campagne.value }), vue: vue.value,
    ...requeteDeCriteresCampagne(criteres.value), ...(portefeuille.value === null ? {} : { portefeuille: portefeuille.value }), ...fiche.requete(),
  } }, { replace: remplacer })
}
const relire = async (): Promise<void> => {
  version.value++
  await Promise.all([campagnes.relire(etape.value === 'arbitrer'), chargerBandeau(courant.value)])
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
    const liste = await api.lire<ListeExercicesApi>('budget/exercices')
    exercices.value = liste.exercices
    peutCreer.value = liste.peutCreer
  } catch {
    etat.value = 'erreur'
    return
  }
  if (!exercices.value.some((x) => x.id === courant.value)) courant.value = (exercices.value.find((x) => x.statut === 'ouvert') ?? exercices.value[0])?.id ?? ''
  if (courant.value === '') {
    etat.value = 'vide'
    return
  }
  await Promise.all([campagnes.charger(courant.value, requete()['campagne'], etape.value === 'arbitrer'), chargerBandeau(courant.value)])
  etat.value = 'pret'
  synchroniserUrl()
}
onMounted(charger)

const choisirEtape = (e: EtapeCampagne): void => {
  vue.value = e === 'arbitrer' ? 'grille' : 'simplifiee'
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
const changerExercice = (id: string): void => {
  courant.value = id
  portefeuille.value = null
  information.value = ''
  campagnes.campagne.value = null
  void campagnes.charger(id, null, etape.value === 'arbitrer').then(() => synchroniserUrl())
  void chargerBandeau(id)
}
// « Capacitaire » n'existe qu'avec des ETP : sans eux, on retombe sur la vue Simplifiée.
watch(bandeau, (b) => {
  if (vue.value === 'capacitaire' && b !== undefined && b.synthese.capacite == null) choisirVue('simplifiee')
})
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
const ouvrirFiche = (id: string, onglet: OngletFiche = 'arbitrer'): void => {
  const autre = fiche.initiative.value !== id
  fiche.ouvrir(id, onglet)
  synchroniserUrl(!autre)
}
const fermerFiche = (): void => {
  fiche.fermer()
  synchroniserUrl()
}
const changerOnglet = (onglet: OngletFiche): void => {
  if (fiche.initiative.value !== null) fiche.ouvrir(fiche.initiative.value, onglet)
  synchroniserUrl()
}
const ouvert = async (resultat: unknown): Promise<void> => {
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') courant.value = id
  await charger()
}
const snapshotPris = async (): Promise<void> => {
  prendre.value = false
  information.value = t('budget.snapshot.pris')
  await relire()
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
    <EtatVide
      v-else-if="etat === 'vide'"
      :titre="t('budget.aucun_exercice')"
      :texte="peutCreer ? t('budget.aucun_exercice_texte') : t('budget.aucun_exercice_demander')"
    >
      <template
        v-if="peutCreer"
        #action
      >
        <BoutonOuvrirExercice
          :peut-creer="peutCreer"
          :exercices="exercices"
          @ouvert="ouvert"
        />
      </template>
    </EtatVide>
    <template v-else>
      <header class="tete">
        <div class="titres">
          <p class="fil">
            <NuxtLink to="/budget">
              {{ t('budget.arbitrer.fil', { annee: resume?.annee ?? '' }) }}
            </NuxtLink>
            <template v-if="nom !== ''">
              <span
                class="sep"
                aria-hidden="true"
              >{{ t('budget.arbitrer.separateur') }}</span><b>{{ nom }} {{ mois }}</b>
            </template>
          </p>
          <h2>
            {{ nom === '' ? t('budget.campagne.titre') : t(annuelle ? 'budget.arbitrer.titre_annuelle' : 'budget.arbitrer.titre_periode', { nom }) }}
            <Pill
              v-if="synthese"
              :libelle="t(`budget.etat_campagne.${synthese.etat}`)"
              couleur="accent"
            />
          </h2>
        </div>
        <div class="droite">
          <SelecteurExercice
            v-if="etape === 'planifier'"
            :exercices="exercices"
            :model-value="courant"
            @update:model-value="changerExercice"
          />
          <BasculeEdition
            v-if="etape === 'arbitrer'"
            :desactive="clos"
          />
        </div>
      </header>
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
      <template v-if="etape === 'arbitrer'">
        <EtatVide
          v-if="campagnes.campagne.value === null && !campagnes.erreur.value"
          :titre="t('budget.arbitrer.aucune_campagne')"
          :texte="t('budget.arbitrer.aucune_campagne_texte')"
        />
        <Erreur
          v-else-if="campagnes.erreur.value"
          :texte="t('budget.arbitrer.erreur_lecture')"
          @reessayer="campagnes.relire()"
        />
        <template v-else>
          <BandeauCampagnePeriode
            v-if="campagnes.synthese.value"
            :synthese="campagnes.synthese.value"
            :portee="portee"
            :libelle="libelle"
          />
          <SansBudgetCampagne
            v-if="grille"
            :initiatives="grille.sansBudget"
            :portee="portee"
          />
          <GrilleCampagne
            v-if="grille"
            :grille="grille"
            :portee="portee"
            :libelle="libelle"
            :edition="edition && !clos"
            @criteres="changerCriteres"
            @modifie="relire"
            @ouvrir="(id) => ouvrirFiche(id)"
          />
          <Chargement v-else />
        </template>
      </template>
      <template v-else>
        <div
          class="cadre"
          data-testid="cadre-campagne"
        >
          <BarreVue
            :vue="vue"
            :avec-capacite="bandeau?.synthese.capacite != null"
            @choisir="choisirVue"
          />
          <BarreCampagne
            :compteur="bandeau?.edition.modifications ?? 0"
            :modifiable="bandeau?.edition.peutPrendre === true"
            :clos="clos"
            avec-snapshot
            @prendre="prendre = true"
          />
          <BoutonOuvrirExercice
            discret
            :peut-creer="peutCreer"
            :exercices="exercices"
            @ouvert="ouvert"
          />
        </div>
        <BandeauCampagne
          v-if="bandeau"
          :synthese="bandeau.synthese"
          :deplie="deplie"
          :libelle="libelle"
          @basculer="basculer"
        />
        <MessageErreur :message="erreurBandeau" />
        <p
          v-if="information !== ''"
          class="info"
          role="status"
          data-testid="information"
        >
          {{ information }}
        </p>
        <CampagneSimplifiee
          v-if="vue === 'simplifiee'"
          :exercice="courant"
          :portefeuille="portefeuille"
          :libelle="libelle"
          :version="version"
          @ouvrir="(id) => ouvrirFiche(id)"
          @modifie="relire"
        />
        <CampagneBudget
          v-else-if="vue === 'budget'"
          :exercice="courant"
          :libelle="libelle"
          :version="version"
        />
        <CampagneCapacitaire
          v-else-if="vue === 'capacitaire' && bandeau?.synthese.capacite != null"
          :exercice="courant"
          :portefeuille="portefeuille"
          :libelle="libelle"
          :version="version"
          @portefeuille="(p) => { portefeuille = p; synchroniserUrl() }"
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
        @ferme="fermerFiche"
        @onglet="changerOnglet"
        @modifie="relire"
      />
    </template>
    <FormulaireCommande
      v-if="prendre && resume"
      :action="actionPrendreSnapshot(nomParDefaut)"
      :id-objet="resume.id"
      @fait="snapshotPris"
      @ferme="prendre = false"
    />
  </div>
</template>

<style scoped>
.campagne { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.tete { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: flex-end; gap: 0.75rem 1.25rem; }
.titres { min-width: 0; }
.fil { margin: 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.fil a { color: var(--couleur-accent); }
.fil .sep { margin: 0 0.35rem; }
.tete h2 { margin: 0.15rem 0 0; font-size: 1.45rem; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.droite { display: flex; align-items: flex-end; flex-wrap: wrap; gap: 0.75rem; }
.cadre { position: sticky; top: 0; z-index: 10; display: flex; align-items: flex-end; flex-wrap: wrap; gap: 0.75rem 1.25rem; padding: 0.5rem 0; background: var(--fond); }
.info { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-conforme); }
</style>
