<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { messageErreur } from '~/utils/erreurs'
import ListeAffichages from '~/components/budget/ListeAffichages.vue'
import BandeauCampagnePeriode from '~/components/budget/campagne/BandeauCampagnePeriode.vue'
import EtapeArbitrer from '~/components/budget/campagne/EtapeArbitrer.vue'
import BandeauCampagneCourante from '~/components/budget/campagne/BandeauCampagneCourante.vue'
import EtapePlanifier from '~/components/budget/campagne/EtapePlanifier.vue'
import SelecteurCampagne from '~/components/budget/campagne/SelecteurCampagne.vue'
import RecapVoyants from '~/components/budget/exercice/RecapVoyants.vue'
import FicheArbitrage from '~/components/budget/fiche/FicheArbitrage.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import InterrupteurChoix from '~/components/socle/InterrupteurChoix.vue'
import { useApiRoadmap } from '~/api/roadmap'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import { useContextePage } from '~/composables/useContextePage'
import { declarationCampagne } from '~/utils/contexte-page'
import { useCampagneCourante } from '~/composables/useCampagneCourante'
import { useFicheArbitrage } from '~/composables/useFicheArbitrage'
import { useLibellesCampagne } from '~/composables/useLibellesCampagne'
import { useModeEdition } from '~/composables/useModeEdition'
import type { ResumeExerciceApi } from '~/utils/budget'
import { vueLivree, type CleVue } from '~/utils/campagne'
import { criteresCampagneDeRequete, etapeDeVue, requeteDeCriteresCampagne, type CriteresCampagneApi } from '~/utils/grille-campagne'

/**
 * Étape 3 « Arbitrage » de l'exercice budgétaire (UX-E04-F17, F18, UX-E25-F03) : une seule campagne, deux présentations choisies par le bouton « Tableau / Planning ».
 * Tableau = la grille d'arbitrage (`?vue=grille`) ; Planning = la Roadmap de la campagne (`?vue=simplifiee|budget|capacitaire`, les trois affichages restent des options du Planning).
 * Les trois chiffres de tête sont ceux de la campagne, identiques dans les deux vues. La clôture n'est plus ici : elle est l'étape 4. État dans l'URL de la page Budget (`?etape=arbitrage`).
 */
const props = defineProps<{ exercice: string; resume: ResumeExerciceApi | undefined }>()
const emit = defineEmits<{ modifie: [] }>()
const { t, te } = useI18n()
const route = useRoute()
const { active } = useExtensions()
const { libelle } = useParametrage()
const { edition } = useModeEdition()
const requete = (): Record<string, unknown> => (route.query ?? {}) as Record<string, unknown>

// Vue Tableau : le gros bandeau reste dans le flux ; dès qu'il a défilé hors écran, une fine ligne (budget, retenu, reste ou dépassement) reste en haut,
// et l'en-tête du tableau se fige dessous. Le repère est un élément de hauteur nulle posé juste après le gros bandeau.
const repere = ref<HTMLElement | null>(null)
const defile = ref(false)
const racine = ref<HTMLElement | null>(null)
/** Hauteur que la grille perd quand son en-tête se resserre (en-tête plus bas, lignes qui ne passent plus à la ligne) : on la rend sous l'en-tête (cale) pour que la page ne raccourcisse pas, donc ne saute pas au défilement. */
const cale = ref(0)
const hauteurGrille = (): number => racine.value?.querySelector<HTMLElement>('[data-testid="grille-campagne"] table')?.offsetHeight ?? 0
const majDefile = (): void => {
  const suivant = repere.value !== null && repere.value.getBoundingClientRect().top <= 0
  if (suivant === defile.value) return
  const avant = hauteurGrille() - cale.value
  cale.value = 0
  defile.value = suivant
  if (!suivant) return
  void nextTick(() => { cale.value = Math.max(0, avant - hauteurGrille()) })
}
onMounted(() => window.addEventListener('scroll', majDefile, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('scroll', majDefile))

/** Pastille « Exporter en slide » : même export que celui du récapitulatif (slide du budget de l'exercice), rien n'est calculé ici. */
const apiRoadmap = useApiRoadmap()
const exportEnCours = ref(false)
const exportInfo = ref('')
const exportErreur = ref('')
const exporterSlide = async (): Promise<void> => {
  if (exportEnCours.value) return
  exportEnCours.value = true
  exportInfo.value = ''
  exportErreur.value = ''
  try {
    const f = await apiRoadmap.exporterSlideBudget({ exercice: props.exercice })
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    exportInfo.value = t('budget.recap.export_fait', { nom: f.nom })
  } catch (e) { exportErreur.value = messageErreur(e, t, te) } finally { exportEnCours.value = false }
}
/** La vue et la campagne se posent sur la ligne de la frise des étapes (page Budget) quand elle est là. */
const cibleEtapes = ref(false)
onMounted(() => { cibleEtapes.value = document.getElementById('etapes-droite') !== null })
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const courant = computed(() => props.exercice)
/** `?vue=cloture` (ancien lien) tombe sur le Tableau : la clôture est l'étape 4. */
const lireVue = (v: unknown): CleVue => { const x = vueLivree(v); return x === 'cloture' ? 'grille' : x }
const vue = ref<CleVue>(lireVue(requete()['vue']))
/** Dernière vue du Planning, pour y revenir d'un clic depuis le Tableau. */
const derniereVuePlanning = ref<CleVue>(vue.value === 'grille' ? 'simplifiee' : vue.value)
const etape = computed(() => etapeDeVue(vue.value))
const tableau = computed(() => etape.value === 'arbitrer')
const criteres = ref<CriteresCampagneApi>(criteresCampagneDeRequete(requete()))
const fiche = useFicheArbitrage((remplacer) => synchroniserUrl(remplacer))
fiche.depuisRequete(requete())
const campagnes = useCampagneCourante(criteres)
const version = ref(0)
const resume = computed(() => props.resume)
const clos = computed(() => resume.value?.statut === 'clos')
const synthese = computed(() => campagnes.synthese.value?.synthese)
const { annuelle, nom, portee, mois } = useLibellesCampagne(synthese, resume, etape, libelle)
// L'assistant connaît la campagne affichée (UX-E13-F01).
useContextePage(() => (etat.value === 'pret' && campagnes.campagne.value !== null ? declarationCampagne(campagnes.campagne.value) : null))
const avecCapacite = computed(() => active('capacite'))

/** URL de la page Budget ; elle remplace l'entrée courante, sauf à l'ouverture de la fiche (le retour arrière la ferme, V7-6). */
const synchroniserUrl = (remplacer = true): void => {
  void navigateTo({ path: '/budget', query: {
    ...(courant.value === '' ? {} : { exercice: courant.value }), etape: 'arbitrage', ...(campagnes.campagne.value === null ? {} : { campagne: campagnes.campagne.value }), vue: vue.value,
    ...requeteDeCriteresCampagne(criteres.value), ...fiche.requete(),
  } }, { replace: remplacer })
}
/** Relit la campagne ; la page Budget relit ses sous-titres et ses chiffres (`modifie`). */
const relire = async (): Promise<void> => {
  version.value++
  await campagnes.relire(tableau.value)
  emit('modifie')
}
/** Charge les campagnes de l'exercice ; sans campagne demandée, l'étape s'ouvre sur l'annuelle en cours (comme le dessin), à défaut la première de période. */
const chargerCampagnes = async (exercice: string, demandee: unknown): Promise<void> => {
  await campagnes.charger(exercice, demandee, tableau.value)
  if (typeof demandee === 'string' && demandee !== '') return
  const annuelleId = campagnes.ouvertes.value.find((c) => c.nature === 'annuelle')?.campagne
  if (annuelleId !== undefined && annuelleId !== campagnes.campagne.value) await campagnes.choisir(annuelleId, tableau.value)
}
const charger = async (): Promise<void> => {
  etat.value = 'chargement'
  await chargerCampagnes(courant.value, requete()['campagne'])
  etat.value = campagnes.erreur.value && campagnes.syntheses.value === undefined ? 'erreur' : 'pret'
  synchroniserUrl()
}
onMounted(charger)
/** Autre exercice choisi dans la page : ses campagnes se rechargent (la fiche ouverte se ferme, elle porte l'ancien exercice). */
watch(courant, async (id, avant) => {
  if (id === avant || id === '') return
  fiche.fermer()
  await chargerCampagnes(id, undefined)
  synchroniserUrl()
})

const choisirVue = (v: CleVue): void => {
  vue.value = lireVue(v)
  if (vue.value !== 'grille') derniereVuePlanning.value = vue.value
  synchroniserUrl()
  if (vue.value === 'grille') void campagnes.relire()
}
const optionsVue = computed(() => [
  { cle: 'grille', libelle: t('budget.arbitrage_etape.tableau') },
  { cle: 'planning', libelle: t('budget.arbitrage_etape.planning') },
])
const choisirPresentation = (cle: string): void => choisirVue(cle === 'grille' ? 'grille' : derniereVuePlanning.value)
const choisirCampagne = (c: string): void => {
  void campagnes.choisir(c, tableau.value)
  synchroniserUrl()
}
const changerCriteres = (c: CriteresCampagneApi): void => {
  criteres.value = c
  synchroniserUrl()
  void campagnes.relire()
}
// « Capacitaire » n'existe qu'avec l'extension Capacité : sans elle, affichage Simplifié.
watch([vue, avecCapacite, etat], () => { if (etat.value === 'pret' && vue.value === 'capacitaire' && !avecCapacite.value) choisirVue('simplifiee') })
/** `campagne` a changé dans l'URL (retour arrière, lien collé) : la page change de campagne. */
const suivreCampagne = async (): Promise<void> => {
  if (etat.value !== 'pret') return
  const demandee = requete()['campagne']
  if (typeof demandee === 'string' && demandee !== campagnes.campagne.value && campagnes.ouvertes.value.some((x) => x.campagne === demandee)) {
    await campagnes.choisir(demandee, tableau.value)
  }
}
// Retour arrière, lien collé : l'URL redevient la source de la vue, des critères et de la fiche.
watch(() => route.query, () => {
  if (requete()['etape'] !== 'arbitrage') return
  void suivreCampagne()
  const c = criteresCampagneDeRequete(requete())
  if (JSON.stringify(c) !== JSON.stringify(criteres.value)) {
    criteres.value = c
    void campagnes.relire()
  }
  vue.value = lireVue(requete()['vue'])
  fiche.depuisRequete(requete())
})
</script>

<template>
  <div
    ref="racine"
    class="campagne"
    :class="{ 'arbitrer-defile': tableau && defile }"
    :style="{ '--cale-entete': `${cale}px` }"
    data-testid="etape-arbitrage"
  >
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      :texte="t('budget.campagne.erreur_chargement')"
      @reessayer="charger"
    />
    <template v-else>
      <Teleport
        to="#etapes-droite"
        :disabled="!cibleEtapes"
      >
        <div
          class="barre-arbitrage"
          :class="{ 'dans-frise': cibleEtapes }"
        >
          <div class="presentation">
            <span class="etiquette">{{ t('budget.arbitrage_etape.vue') }}</span>
            <InterrupteurChoix
              :model-value="tableau ? 'grille' : 'planning'"
              :options="optionsVue"
              :etiquette="t('budget.arbitrage_etape.vue')"
              @update:model-value="choisirPresentation"
            />
            <ListeAffichages
              v-if="!tableau"
              :vue="vue"
              :avec-capacite="avecCapacite"
              @choisir="choisirVue"
            />
          </div>
          <SelecteurCampagne
            v-if="campagnes.ouvertes.value.length > 1 && campagnes.campagne.value !== null"
            class="a-droite"
            :campagnes="campagnes.ouvertes.value"
            :model-value="campagnes.campagne.value"
            :libelle="libelle"
            @update:model-value="choisirCampagne"
          />
        </div>
      </Teleport>
      <EtatVide
        v-if="campagnes.campagne.value === null && !campagnes.erreur.value"
        :titre="t('budget.arbitrer.aucune_campagne')"
        :texte="t('budget.arbitrer.aucune_campagne_texte')"
      />
      <Erreur
        v-else-if="campagnes.erreur.value"
        :texte="t('budget.arbitrer.erreur_lecture')"
        @reessayer="campagnes.relire(tableau)"
      />
      <template v-else>
        <BandeauCampagneCourante
          v-if="campagnes.synthese.value && nom !== ''"
          :nom="nom"
          :mois="mois"
          :portee="portee"
          :etat="synthese?.etat ?? null"
        />
        <BandeauCampagnePeriode
          v-if="campagnes.synthese.value"
          :synthese="campagnes.synthese.value"
          :portee="portee"
          :libelle="libelle"
          compact
        />
        <div
          v-if="campagnes.synthese.value && tableau"
          ref="repere"
          class="repere-leger"
        >
          <div
            v-show="defile"
            class="bandeau-leger"
            data-testid="bandeau-leger"
          >
            <BandeauCampagnePeriode
              :synthese="campagnes.synthese.value"
              :portee="portee"
              :libelle="libelle"
              compact
            />
          </div>
        </div>
        <RecapVoyants
          v-if="!tableau && courant !== '' && resume"
          :key="version"
          :exercice="courant"
          :annee="Number(resume.annee)"
          mode="arbitrage"
          :libelle="libelle"
        />
        <p
          v-if="exportInfo !== ''"
          class="export-message"
          role="status"
          data-testid="export-info"
        >
          {{ exportInfo }}
        </p>
        <p
          v-if="exportErreur !== ''"
          class="export-message export-erreur"
          role="alert"
          data-testid="export-erreur"
        >
          {{ exportErreur }}
        </p>
        <EtapeArbitrer
          v-if="tableau"
          v-bind="{ grille: campagnes.grille.value, criteres, nom }"
          :portee="portee"
          :libelle="libelle"
          :edition="edition && !clos"
          :export-en-cours="exportEnCours"
          @criteres="changerCriteres"
          @modifie="relire"
          @ouvrir="(id) => fiche.afficher(id)"
          @exporter="exporterSlide"
        >
          <template #detail>
            <BandeauCampagnePeriode
              v-if="campagnes.synthese.value"
              :synthese="campagnes.synthese.value"
              :portee="portee"
              :libelle="libelle"
              seul-detail
            />
            <RecapVoyants
              v-if="courant !== '' && resume"
              :key="version"
              :exercice="courant"
              :annee="Number(resume.annee)"
              mode="arbitrage"
              :libelle="libelle"
            />
          </template>
        </EtapeArbitrer>

        <EtapePlanifier
          v-if="!tableau"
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
.export-message { margin: 0 0 0.5rem; font-size: 0.875rem; }
.export-erreur { color: var(--texte-ecart); }
.barre-arbitrage.dans-frise { flex-wrap: nowrap; gap: 0.4rem 1rem; }
@media (max-width: 40rem) { .barre-arbitrage.dans-frise { flex-wrap: wrap; width: 100%; } .barre-arbitrage.dans-frise .a-droite { margin-left: 0; } }
.barre-arbitrage { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem 1.5rem; }
.presentation { display: flex; align-items: center; flex-wrap: wrap; gap: 0.5rem 0.9rem; min-width: 0; }
.a-droite { margin-left: auto; flex: 0 1 auto; min-width: 0; max-width: 100%; }
.etiquette, .meme { color: var(--texte-secondaire); font-size: 0.85rem; }
.campagne { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
/* Repère de hauteur nulle (le trou de la grille est repris par la marge) : il se colle en haut dès que le gros bandeau est passé, la fine ligne flotte dessous. */
.repere-leger { position: sticky; top: 0; z-index: var(--couche-collant-haut); height: 0; margin-bottom: -1rem; }
.bandeau-leger { height: 3rem; overflow: hidden; background: var(--surface); border-radius: var(--rayon); box-shadow: 0 0.3rem 0.4rem -0.3rem rgb(0 0 0 / 0.18); }
.bandeau-leger :deep(.bandeau) { border: 1px solid var(--bordure); }
.bandeau-leger :deep(.phrase-acc), .bandeau-leger :deep(.nature), .bandeau-leger :deep(.note), .bandeau-leger :deep(.case:nth-child(4)) { display: none; }
.bandeau-leger :deep(.cartouche) { grid-template-columns: repeat(3, 1fr); }
.bandeau-leger :deep(.case) { display: flex; align-items: center; gap: 0.6rem; padding: 0.25rem 1rem; height: 3rem; box-sizing: border-box; min-width: 0; }
.bandeau-leger :deep(.k) { white-space: nowrap; flex: none; }
.bandeau-leger :deep(.grand) { flex: none; white-space: nowrap; }
.bandeau-leger :deep(.sous) { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.bandeau-leger :deep(.k) { font-size: 0.65rem; }
.bandeau-leger :deep(.grand) { margin: 0; font-size: 1.05rem; line-height: 1.2; }
/* Une fois défilé : l'en-tête du tableau reste figé sous la fine ligne, resserré sur une seule ligne de colonnes. */
.arbitrer-defile { --collant-haut: 3rem; }
/* Cale : une ligne vide de la hauteur perdue par l'en-tête resserré, pour que la page garde sa hauteur (sinon elle saute en bas de page). */
.arbitrer-defile :deep([data-testid="grille-campagne"] tbody)::before { content: ''; display: table-row; height: var(--cale-entete, 0); }
.arbitrer-defile :deep([data-testid="grille-campagne"] thead tr.groupes) { display: none; }
.arbitrer-defile :deep([data-testid="grille-campagne"] thead th) { padding: 0.3rem 0.6rem; font-size: 0.68rem; }
</style>
