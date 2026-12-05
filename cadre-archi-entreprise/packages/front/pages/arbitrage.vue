<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauCampagne from '~/components/budget/BandeauCampagne.vue'
import BarreCampagne from '~/components/budget/BarreCampagne.vue'
import BarreVue from '~/components/budget/BarreVue.vue'
import BoutonOuvrirExercice from '~/components/budget/BoutonOuvrirExercice.vue'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import GrilleArbitrage from '~/components/budget/GrilleArbitrage.vue'
import CampagneBudget from '~/components/budget/roadmap/CampagneBudget.vue'
import CampagneCapacitaire from '~/components/budget/roadmap/CampagneCapacitaire.vue'
import CampagneSimplifiee from '~/components/budget/roadmap/CampagneSimplifiee.vue'
import SelecteurExercice from '~/components/budget/SelecteurExercice.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import { useBandeauCampagne } from '~/composables/useBandeauCampagne'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { actionPrendreSnapshot, type ListeExercicesApi, type ResumeExerciceApi } from '~/utils/budget'
import type { OngletFiche } from '~/utils/fiche-arbitrage'
import { VUE_PAR_DEFAUT, vueLivree, type CleVue } from '~/utils/campagne'
import { CRITERES_PAR_DEFAUT, chaineDeCriteres, criteresDeRequete, requeteDeCriteres, type CriteresGrilleApi, type GrilleApi } from '~/utils/grille'

/**
 * Campagne budgétaire (UX-E04-F08, F05) : le cadre commun (barre de vue, bandeau) et la vue courante, choisie par `?vue=`. L'exercice, la vue et
 * les critères de la grille sont dans l'URL (lien partageable). Tout chiffre vient du serveur ; après chaque écriture, la grille et le bandeau sont relus.
 * Les vues Roadmap (F09) relisent leurs données quand `version` change (après toute écriture) ; « Capacitaire » n'existe que si le bandeau annonce des ETP.
 * Sans l'extension Budget, la page n'existe pas : elle renvoie au Flash.
 */
const { t, d } = useI18n()
const api = useApi()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()
const requete = (): Record<string, unknown> => (route.query ?? {}) as Record<string, unknown>

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const exercices = ref<readonly ResumeExerciceApi[]>([])
const peutCreer = ref(false)
const courant = ref(typeof requete()['exercice'] === 'string' ? String(requete()['exercice']) : '')
const vue = ref<CleVue>(vueLivree(requete()['vue']))
const criteres = ref<CriteresGrilleApi>(criteresDeRequete(requete()))
const grille = ref<GrilleApi | undefined>(undefined)
/** Fiche d'arbitrage commune (F07) : une seule instance, ouverte depuis la vue courante, état dans l'URL (`?fiche=&onglet=`). */
const fiche = useFicheArbitrage()
fiche.depuisRequete(requete())
/** La relecture de la grille seule a échoué : l'erreur se montre dans la zone de la grille, le cadre reste. */
const erreurGrille = ref(false)
let requeteGrille = 0
const prendre = ref(false)
/** Incrémenté après chaque écriture : les vues Roadmap se relisent. */
const version = ref(0)
const information = ref('')
const { bandeau, erreur: erreurBandeau, deplie, basculer, charger: chargerBandeau } = useBandeauCampagne(vue)
const resume = computed(() => exercices.value.find((x) => x.id === courant.value))
const clos = computed(() => bandeau.value?.statut === 'clos')
const nomParDefaut = computed(() => t('budget.snapshot.nom_defaut', { date: d(new Date(), 'jourMois') }))

/**
 * URL de la page : exercice, vue, critères qui s'écartent du défaut et fiche ouverte. Elle remplace l'entrée courante de l'historique, sauf à l'ouverture de la
 * fiche (ou au changement d'initiative) : `remplacer = false` ajoute une entrée, pour que le retour arrière ferme la fiche (V7-6).
 */
const synchroniserUrl = (remplacer = true): void => {
  void navigateTo({ path: '/arbitrage', query: { ...(courant.value === '' ? {} : { exercice: courant.value }), vue: vue.value, ...requeteDeCriteres(criteres.value), ...fiche.requete() } }, { replace: remplacer })
}
const chargerGrille = async (): Promise<void> => {
  if (courant.value === '' || vue.value !== VUE_PAR_DEFAUT) return
  // Une réponse périmée (critères ou exercice changés entre-temps) est ignorée.
  const numero = ++requeteGrille
  try {
    const lue = await api.lire<GrilleApi>(`budget/exercices/${encodeURIComponent(courant.value)}/grille${chaineDeCriteres(criteres.value)}`)
    if (numero !== requeteGrille) return
    grille.value = lue
    erreurGrille.value = false
  } catch {
    if (numero !== requeteGrille) return
    grille.value = undefined
    erreurGrille.value = true
  }
}
/** Relecture après une écriture : la grille et le bandeau (le compteur de modifications, les totaux). */
const relire = async (): Promise<void> => {
  version.value++
  await Promise.all([chargerGrille(), chargerBandeau(courant.value)])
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
  // Par défaut, l'exercice ouvert le plus récent (la liste est du plus récent au plus ancien).
  if (!exercices.value.some((x) => x.id === courant.value)) courant.value = (exercices.value.find((x) => x.statut === 'ouvert') ?? exercices.value[0])?.id ?? ''
  if (courant.value === '') {
    etat.value = 'vide'
    return
  }
  await relire()
  if (etat.value === 'chargement') etat.value = 'pret'
}
onMounted(charger)

const choisirVue = (v: CleVue): void => {
  vue.value = vueLivree(v)
  synchroniserUrl()
}
const changerCriteres = (c: CriteresGrilleApi): void => {
  criteres.value = c
  synchroniserUrl()
  void chargerGrille()
}
const choisirPortefeuille = (code: string | null): void => changerCriteres({ ...criteres.value, portefeuille: code })
const reinitialiserCriteres = (): void => changerCriteres({ ...CRITERES_PAR_DEFAUT })
const changerExercice = (id: string): void => {
  courant.value = id
  // Le filtre portefeuille d'un exercice peut être inconnu de l'autre : on repart sans.
  criteres.value = { ...criteres.value, portefeuille: null }
  grille.value = undefined
  erreurGrille.value = false
  information.value = ''
  synchroniserUrl()
  void relire()
}
// « Capacitaire » n'existe qu'avec des ETP : sans eux (Capacité inactive), on retombe sur la vue Simplifiée.
watch(bandeau, (b) => {
  if (vue.value === 'capacitaire' && b !== undefined && b.synthese.capacite == null) choisirVue('simplifiee')
})
// Retour arrière, lien collé : l'URL redevient la source des critères.
watch(() => route.query, () => {
  const c = criteresDeRequete(requete())
  if (JSON.stringify(c) !== JSON.stringify(criteres.value)) {
    criteres.value = c
    void chargerGrille()
  }
  vue.value = vueLivree(requete()['vue'])
  fiche.depuisRequete(requete())
})
const ouvrirFiche = (id: string, onglet: OngletFiche): void => {
  const autreInitiative = fiche.initiative.value !== id
  fiche.ouvrir(id, onglet)
  synchroniserUrl(!autreInitiative)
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
  synchroniserUrl()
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
        <h2>
          {{ t('budget.campagne.titre') }}
          <Pill
            v-if="resume"
            type="exercice"
            :code="resume.statut"
          />
        </h2>
        <p class="intro">
          {{ clos ? t('budget.campagne.exercice_clos') : t('budget.campagne.intro') }}
        </p>
      </header>
      <div
        class="cadre"
        data-testid="cadre-campagne"
      >
        <SelecteurExercice
          :exercices="exercices"
          :model-value="courant"
          @update:model-value="changerExercice"
        />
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
      <div
        v-if="vue === 'grille' && erreurGrille"
        class="erreur-grille"
        data-testid="erreur-grille"
      >
        <Erreur
          :texte="t('budget.grille.erreur_lecture')"
          @reessayer="chargerGrille"
        />
        <button
          type="button"
          class="reinitialiser"
          data-testid="grille-reinitialiser"
          @click="reinitialiserCriteres"
        >
          {{ t('budget.grille.reinitialiser_criteres') }}
        </button>
      </div>
      <GrilleArbitrage
        v-else-if="vue === 'grille' && grille"
        :grille="grille"
        :libelle="libelle"
        @criteres="changerCriteres"
        @modifie="relire"
        @ouvrir="ouvrirFiche"
      />
      <CampagneSimplifiee
        v-else-if="vue === 'simplifiee' && courant !== ''"
        :exercice="courant"
        :portefeuille="criteres.portefeuille"
        :libelle="libelle"
        :version="version"
        @ouvrir="(id) => ouvrirFiche(id, 'arbitrer')"
        @modifie="relire"
      />
      <CampagneBudget
        v-else-if="vue === 'budget' && courant !== ''"
        :exercice="courant"
        :libelle="libelle"
        :version="version"
      />
      <CampagneCapacitaire
        v-else-if="vue === 'capacitaire' && courant !== '' && bandeau?.synthese.capacite != null"
        :exercice="courant"
        :portefeuille="criteres.portefeuille"
        :libelle="libelle"
        :version="version"
        @portefeuille="choisirPortefeuille"
        @modifie="relire"
      />
      <FicheArbitrage
        v-if="fiche.initiative.value !== null && courant !== ''"
        :id="fiche.initiative.value"
        :exercice="courant"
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
.campagne { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.1rem; }
.tete h2 { margin: 0; font-size: 1.45rem; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.intro { margin: 0.2rem 0 0; color: var(--texte-secondaire); max-width: 48rem; }
.cadre { position: sticky; top: 0; z-index: 10; display: flex; align-items: flex-end; flex-wrap: wrap; gap: 0.75rem 1.25rem; padding: 0.5rem 0; background: var(--fond); }
.erreur-grille { display: grid; gap: 0.6rem; justify-items: center; }
.reinitialiser { font: inherit; padding: 0.4rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.info { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-conforme); }
</style>
