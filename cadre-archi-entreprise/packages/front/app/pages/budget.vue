<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { useApiTjm } from '~/api/tjm'
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import ArbitragesBudgetaires from '~/components/budget/ArbitragesBudgetaires.vue'
import BarreCampagne from '~/components/budget/BarreCampagne.vue'
import BoutonOuvrirExercice from '~/components/budget/BoutonOuvrirExercice.vue'
import EtapeArbitrage from '~/components/budget/campagne/EtapeArbitrage.vue'
import EtapeClotureSuivi from '~/components/budget/cloture/EtapeClotureSuivi.vue'
import EtapesExercice, { type EtapeExercice } from '~/components/budget/EtapesExercice.vue'
import ChoixCampagne from '~/components/budget/exercice/ChoixCampagne.vue'
import PassageExercice from '~/components/budget/PassageExercice.vue'
import SelecteurExercice from '~/components/budget/SelecteurExercice.vue'
import HistoriqueExercice from '~/components/budget/HistoriqueExercice.vue'
import ParametresExercice from '~/components/budget/ParametresExercice.vue'
import SnapshotsExercice from '~/components/budget/SnapshotsExercice.vue'
import FormulaireCommande from '~/components/socle/FormulaireCommande.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Onglets from '~/components/socle/Onglets.vue'
import BasculeEdition from '~/components/socle/BasculeEdition.vue'
import Pill from '~/components/socle/Pill.vue'
import type { SaisieExercice } from '~/api/budget.types'
import { actionPrendreSnapshot, type ListeSnapshotsApi, type LectureExerciceApi, type ResumeExerciceApi } from '~/utils/budget'
import { useModeEdition } from '~/composables/useModeEdition'
import { useFormatSnapshot } from '~/composables/useFormatSnapshot'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useEtatEtapesExercice } from '~/composables/useEtatEtapesExercice'

/**
 * Budget (extension Budget, UX-E04) : l'exercice (Paramètres), ses snapshots et l'historique de la campagne. Tout chiffre vient du serveur (`GET /budget/exercices/:id`) ;
 * la page présente et émet les saisies (une saisie = une commande avec l'empreinte de la dernière lecture, puis relecture).
 * Le compteur « N modifications depuis le dernier snapshot » vient de la liste des snapshots (serveur). Sans l'extension, la page
 * n'existe pas : elle renvoie au Flash.
 */
const { t, d } = useI18n()
const api = useApiBudget()
const apiTjm = useApiTjm()
const route = useRoute()
const { active, charger: chargerExtensions } = useExtensions()
const { charger: chargerParametrage, libelle } = useParametrage()
const { edition, mode } = useModeEdition()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
/** Extension inactive : la page part vers le Flash, elle n'affiche rien. */
const redirige = ref(false)
const exercices = ref<readonly ResumeExerciceApi[]>([])
/** Annoncé par le serveur (rôle architecte ou décideur) : le front ne connaît aucun rôle ; `creerExercice` revalide. */
const peutCreer = ref(false)
/** Exercice désigné par le serveur : le plus récent ouvert qui a une campagne en cours, à défaut le plus récent ouvert. */
const parDefaut = ref<string | null>(null)
const courant = ref(typeof route.query['exercice'] === 'string' ? route.query['exercice'] : '')
const lecture = ref<LectureExerciceApi | undefined>(undefined)
// Premier écran : le choix de la campagne ; `?etape=campagnes|enveloppes|arbitrage|cloture` ouvre directement l'étape voulue (anciens liens `parametres` et `suivi` repris).
const ETAPE_URL: Readonly<Record<string, string>> = { campagnes: 'choix', enveloppes: 'parametres', arbitrage: 'arbitrage', cloture: 'cloture', parametres: 'parametres', suivi: 'cloture' }
const ONGLET_ETAPE: Readonly<Record<string, EtapeExercice>> = { choix: 'campagnes', parametres: 'enveloppes', arbitrage: 'arbitrage', cloture: 'cloture' }
const onglet = ref(ETAPE_URL[String(route.query['etape'])] ?? 'choix')
const etape = computed<EtapeExercice>(() => ONGLET_ETAPE[onglet.value] ?? 'campagnes')
const { sousTitres, charger: chargerEtat } = useEtatEtapesExercice()
/** Campagne dont la clôture s'ouvre (« Consulter » du premier écran, ou lien) ; sans elle, l'étape 4 propose la clôture de l'annuelle. */
const campagneCloture = ref<string | undefined>(onglet.value === 'cloture' && typeof route.query['campagne'] === 'string' ? route.query['campagne'] : undefined)
const choisirEtape = async (e: EtapeExercice): Promise<void> => {
  campagneCloture.value = undefined
  // L'Arbitrage s'ouvre sur l'annuelle : l'URL est remise à zéro avant qu'il ne lise `?campagne=` (celle d'une étape précédente ne le suit pas).
  if (e === 'arbitrage') await navigateTo({ path: '/budget', query: { ...(courant.value === '' ? {} : { exercice: courant.value }), etape: 'arbitrage' } }, { replace: true })
  onglet.value = ETAPE_URL[e] ?? 'choix'
}
/** L'étape est dans l'URL (un lien ou un retour arrière la garde) ; l'Arbitrage y ajoute ses propres critères (vue, tri, fiche). */
watch(onglet, (o) => {
  const e = ONGLET_ETAPE[o]
  if (e === undefined || e === 'arbitrage' || route.query['etape'] === e) return
  void navigateTo({ path: '/budget', query: { ...(courant.value === '' ? {} : { exercice: courant.value }), etape: e } }, { replace: true })
})
watch(() => route.query['etape'], (e) => {
  const o = ETAPE_URL[String(e)]
  if (o !== undefined && o !== onglet.value) onglet.value = o
})
/** Ouvrir (ou consulter) une campagne du premier écran : sa grille d'arbitrage, ou sa clôture. */
const allerCampagne = async (campagne: string, vue: 'grille' | 'cloture'): Promise<void> => {
  await navigateTo({ path: '/budget', query: { exercice: courant.value, etape: vue === 'grille' ? 'arbitrage' : 'cloture', campagne, ...(vue === 'grille' ? { vue } : {}) } })
  campagneCloture.value = vue === 'cloture' ? campagne : undefined
  onglet.value = vue === 'grille' ? 'arbitrage' : 'cloture'
}
const { erreur: message, dire } = useEnvoi()
const occupe = ref(false)

const snapshots = ref<ListeSnapshotsApi | undefined>(undefined)
const actualisation = ref(0)
const prendre = ref(false)
const menuAutres = ref<HTMLDetailsElement | null>(null)
const fermerMenu = (): void => { if (menuAutres.value) menuAutres.value.open = false }
/** Un choix du menu « … » le referme : l'onglet choisi s'affiche, rien ne reste ouvert par-dessus. */
const aller = (cle: string): void => { onglet.value = cle; fermerMenu() }
/** « Figer une image » : le geste est à portée du menu, sans chercher le bouton dans le panneau. */
const figerUneImage = (): void => { onglet.value = 'snapshots'; prendre.value = true; fermerMenu() }
const { nom: nomSnapshot } = useFormatSnapshot()
const onglets = computed(() => [
  { cle: 'choix', libelle: t('budget.onglet.choix') },
  { cle: 'parametres', libelle: t('budget.onglet.parametres') },
  { cle: 'arbitrage', libelle: t('budget.onglet.arbitrage') },
  { cle: 'cloture', libelle: t('budget.onglet.cloture') },
  { cle: 'snapshots', libelle: t('budget.onglet.snapshots') },
  { cle: 'historique', libelle: t('budget.onglet.historique') },
])
const annee = computed(() => exercices.value.find((x) => x.id === courant.value)?.annee ?? 0)
const nomDe = (id: string): string | undefined => {
  const s = snapshots.value?.snapshots.find((x) => x.id === id)
  return s === undefined ? undefined : nomSnapshot(s)
}
const dernierInstant = computed(() => snapshots.value?.snapshots.find((x) => x.id === snapshots.value?.dernier)?.horodatage)
const nomParDefaut = computed(() => t('budget.snapshot.nom_defaut', { date: d(new Date(), 'jourMois') }))
/** Exercice ouvert et rôle permettant la saisie : annoncé par le serveur, rien n'est recalculé ici. Le mode édition (masque) est appliqué par `ParametresExercice`. */
const modifiable = computed(() => lecture.value?.modifiable === true)

const chargerExercice = async (): Promise<void> => {
  if (courant.value === '') return
  try {
    lecture.value = await api.lireExercice({ exercice: courant.value })
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
  await chargerSnapshots()
  await chargerEtat(courant.value)
}

/** Liste des snapshots : sert à l'onglet Snapshots, au compteur de la barre et au nom des repères de l'historique. */
const chargerSnapshots = async (): Promise<void> => {
  if (courant.value === '') return
  try {
    snapshots.value = await api.listerSnapshots({ exercice: courant.value })
  } catch {
    snapshots.value = undefined
  }
  actualisation.value += 1
}

const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  // Extensions et paramétrage partent ensemble (pas de cascade) ; la page affiche « Chargement » tout ce temps, jamais un écran blanc.
  await Promise.all([chargerExtensions(), chargerParametrage()])
  if (!active('budget')) {
    redirige.value = true
    await navigateTo('/flash')
    return
  }
  try {
    const liste = await api.listerExercices()
    exercices.value = liste.exercices
    peutCreer.value = liste.peutCreer
    parDefaut.value = liste.campagneParDefaut
  } catch {
    etat.value = 'erreur'
    return
  }
  // Sans exercice (valide) dans l'URL : celui que le serveur désigne (campagne en cours de préférence), inscrit dans l'URL.
  if (!exercices.value.some((x) => x.id === courant.value)) {
    courant.value = parDefaut.value ?? ''
    if (courant.value !== '') synchroniserUrl(true)
  }
  if (courant.value === '') {
    etat.value = 'vide'
    return
  }
  await chargerExercice()
}
onMounted(charger)
/** L'exercice choisi est dans l'URL : un lien ou un retour arrière le garde. Un choix de l'utilisateur ajoute une entrée d'historique. */
const synchroniserUrl = (remplacer: boolean): void => {
  if (courant.value === '' || route.query['exercice'] === courant.value) return
  void navigateTo({ path: '/budget', query: { exercice: courant.value, ...(route.query['etape'] === undefined ? {} : { etape: route.query['etape'] }) } }, { replace: remplacer })
}
const choisirExercice = (id: string): void => {
  courant.value = id
  synchroniserUrl(false)
}
watch(() => route.query['exercice'], (id) => {
  if (typeof id === 'string' && id !== courant.value && exercices.value.some((x) => x.id === id)) courant.value = id
})
watch(courant, () => {
  message.value = ''
  information.value = ''
  void chargerExercice()
})

/** Une saisie : commande de l'exercice avec l'empreinte de la dernière lecture ; la page est relue, refus compris (elle montre ce que le serveur retient). */
const saisir = async (...saisie: SaisieExercice): Promise<void> => {
  const l = lecture.value
  if (l === undefined || occupe.value) return
  occupe.value = true
  message.value = ''
  try {
    const cible = { id: l.exercice.id, empreinte: l.empreinte }
    if (saisie[0] === 'definirParametresExercice') await api.definirParametresExercice({ ...cible, ...saisie[1] })
    else if (saisie[0] === 'definirParametresPortefeuilleExercice') await api.definirParametresPortefeuilleExercice({ ...cible, ...saisie[1] })
    else if (saisie[0] === 'heriterTjmExercice') await apiTjm.heriterTjmExercice(cible)
    else await api.definirFonctionTransverse({ ...cible, ...saisie[1] })
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
  await chargerExercice()
}

/** Le stylo d'un portefeuille : les enveloppes et la capacité se saisissent dans l'onglet Paramètres, en mode Édition. */
const modifierPortefeuille = (): void => {
  mode.value = 'edition'
  onglet.value = 'parametres'
}

/** Une écriture d'un onglet (snapshot pris ou acté) : message de confirmation, puis relecture de la page. */
const ecrit = async (info: string): Promise<void> => {
  prendre.value = false
  message.value = ''
  information.value = info
  await chargerExercice()
}
const information = ref('')

/** Un exercice vient d'être ouvert : la page se recharge sur lui, à l'onglet Paramètres. */
const ouvert = async (resultat: unknown): Promise<void> => {
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') courant.value = id
  onglet.value = 'parametres'
  await charger()
}
/** Le passage à l'exercice suivant est fait (une seule commande côté serveur) : la page s'ouvre sur le nouvel exercice, à l'onglet Paramètres, où les enveloppes vides sont à saisir. */
const passe = async (resultat: { suivant: string }): Promise<void> => {
  courant.value = resultat.suivant
  onglet.value = 'parametres'
  await charger()
  information.value = t('budget.passage.fait', { suivant: resultat.suivant })
}
</script>

<template>
  <div
    v-if="active('budget') || (etat === 'chargement' && !redirige)"
    class="budget"
  >
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.erreur_chargement')"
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
    <template v-else-if="lecture">
      <header class="tete">
        <div class="ligne-titre">
          <h2>
            {{ t('budget.exercice_titre', { annee: lecture.exercice.annee }) }}
            <Pill
              type="exercice"
              :code="lecture.exercice.statut"
            />
          </h2>
          <div class="outils">
            <SelecteurExercice
              v-if="exercices.length > 1"
              :model-value="courant"
              :exercices="exercices"
              @update:model-value="choisirExercice"
            />
            <BasculeEdition :desactive="lecture.exercice.statut === 'clos'" />
            <!-- Menu « … » : Snapshots et Historique, puis les deux gestes d'exercice (ouvrir un exercice, passer au suivant). -->
            <details
              ref="menuAutres"
              class="autres"
              data-testid="menu-autres"
            >
              <summary
                :aria-label="t('budget.exercice_budgetaire.autres')"
                :title="t('budget.exercice_budgetaire.autres')"
              >
                {{ t('budget.exercice_budgetaire.points') }}
              </summary>
              <div class="contenu-autres">
                <button
                  v-for="o in onglets.filter((x) => x.cle === 'snapshots' || x.cle === 'historique')"
                  :key="o.cle"
                  type="button"
                  class="geste"
                  :data-autre="o.cle"
                  @click="aller(o.cle)"
                >
                  {{ o.libelle }}
                </button>
                <button
                  type="button"
                  class="geste"
                  data-testid="menu-figer-image"
                  :disabled="!modifiable"
                  :title="modifiable ? undefined : t('budget.snapshot.lecture')"
                  @click="figerUneImage"
                >
                  {{ t('budget.barre.prendre') }}
                </button>
                <hr class="separateur">
                <BoutonOuvrirExercice
                  discret
                  :peut-creer="peutCreer"
                  :exercices="exercices"
                  @ouvert="ouvert"
                />
                <PassageExercice
                  :exercice="lecture.exercice.id"
                  :titre="lecture.exercice.titre"
                  :annee="lecture.exercice.annee"
                  :peut-passer="lecture.peutPasser"
                  :empreinte="lecture.empreinte"
                  :tjm="lecture.tjm.parametrage"
                  @ouvert="passe"
                />
              </div>
            </details>
          </div>
        </div>
        <p class="intro">
          {{ t(`budget.intro_${onglet}`) }}
        </p>
        <EtapesExercice
          class="etapes-page"
          :etape="etape"
          :sous-titres="sousTitres"
          @choisir="choisirEtape"
        />
        <BarreCampagne
          v-if="onglet === 'snapshots'"
          sans-bascule
          :compteur="snapshots?.depuisDernierSnapshot ?? 0"
          :modifiable="modifiable"
          avec-snapshot
          @prendre="prendre = true"
        />
      </header>
      <MessageErreur
        :message="message"
      />
      <p
        v-if="information !== ''"
        class="info"
        role="status"
        data-testid="information"
      >
        {{ information }}
      </p>
      <!-- La barre d'étapes remplace la rangée d'onglets, masquée (les onglets restent la structure de la page) ; Snapshots et Historique sont dans le menu « … ». -->
      <div class="sans-rangee">
        <Onglets
          v-model="onglet"
          :onglets="onglets"
          :etiquette="t('budget.onglets')"
        >
          <ChoixCampagne
            v-if="onglet === 'choix'"
            :lecture="lecture"
            :annee="annee"
            :modifiable="modifiable"
            :libelle="libelle"
            @change="ecrit"
            @arbitrer="allerCampagne($event, 'grille')"
            @consulter="allerCampagne($event, 'cloture')"
          />
          <EtapeArbitrage
            v-else-if="onglet === 'arbitrage'"
            :exercice="courant"
            :resume="exercices.find((x) => x.id === courant)"
            @modifie="chargerEtat(courant)"
          />
          <EtapeClotureSuivi
            v-else-if="onglet === 'cloture'"
            :lecture="lecture"
            :resume="exercices.find((x) => x.id === courant)"
            :campagne-demandee="campagneCloture"
            :modifiable="modifiable"
            :libelle="libelle"
            @change="ecrit"
            @modifier="modifierPortefeuille"
            @arbitrer="onglet = 'arbitrage'"
            @modifie="chargerExercice"
          />
          <ParametresExercice
            v-else-if="onglet === 'parametres'"
            :lecture="lecture"
            :modifiable="modifiable"
            :libelle="libelle"
            :avec-capacite="active('capacite')"
            @saisir="saisir"
            @change="chargerExercice"
          />
          <SnapshotsExercice
            v-else-if="onglet === 'snapshots' && snapshots"
            :liste="snapshots"
            :annee="annee"
            :libelle="libelle"
            :edition="edition"
            @change="ecrit"
          />
          <template v-else-if="onglet === 'historique'">
            <ArbitragesBudgetaires
              :exercice="lecture.exercice.id"
              :actualisation="actualisation"
            />
            <HistoriqueExercice
              :exercice="lecture.exercice.id"
              :actualisation="actualisation"
              :dernier-snapshot="dernierInstant"
              :nom-snapshot="nomDe"
              :libelle="libelle"
            />
          </template>
        </Onglets>
      </div>
      <FormulaireCommande
        v-if="prendre"
        :action="actionPrendreSnapshot(nomParDefaut)"
        :id-objet="lecture.exercice.id"
        @fait="ecrit(t('budget.snapshot.pris'))"
        @ferme="prendre = false"
      />
    </template>
  </div>
</template>

<style scoped>
.budget { display: grid; gap: 1.25rem; }
@media (max-width: 56.25rem) { .budget { grid-template-columns: minmax(0, 1fr); } }
.tete { display: grid; gap: 0.6rem; }
@media (max-width: 56.25rem) { .tete { grid-template-columns: minmax(0, 1fr); } }
.ligne-titre { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem 1rem; }
.outils { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 1rem; justify-content: flex-end; font-size: 0.85rem; color: var(--texte-secondaire); }
h2 { margin: 0; font-size: 1.45rem; display: flex; align-items: center; gap: 0.75rem; flex-wrap: wrap; }
.intro { margin: 0; color: var(--texte-secondaire); max-width: 44rem; }
.info { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-conforme); }
.erreur { margin: 0; padding: 0.6rem 0.9rem; border-radius: var(--rayon); border: 1px solid var(--statut-ecart); color: inherit; }
.sans-rangee :deep([role='tablist']) { display: none; }
.autres { position: relative; }
.autres summary { list-style: none; cursor: pointer; padding: 0.2rem 0.7rem; border: 1px solid var(--bordure); border-radius: 99px; background: var(--surface); }
.autres[open] .contenu-autres { position: absolute; right: 0; top: calc(100% + 0.3rem); display: grid; gap: 0.25rem; min-width: 14rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.4rem; z-index: 5; box-shadow: 0 0.3rem 0.8rem rgb(0 0 0 / 0.12); }
@media (max-width: 56.25rem) { .autres[open] .contenu-autres { grid-template-columns: minmax(0, 1fr); } }
.contenu-autres :deep(button) { width: 100%; text-align: left; }
.separateur { width: 100%; margin: 0.2rem 0; border: 0; border-top: 1px solid var(--bordure); }
.geste:disabled { color: var(--texte-secondaire); cursor: not-allowed; }
.geste { font: inherit; border: 0; background: none; text-align: left; cursor: pointer; color: var(--couleur-accent); padding: 0.35rem 0.6rem; }
</style>
