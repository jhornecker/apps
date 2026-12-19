<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useApiRoadmap } from '~/api/roadmap'
import { useI18n } from 'vue-i18n'
import ADaterRoadmap from '~/components/roadmap/ADaterRoadmap.vue'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import EnteteRoadmap from '~/components/roadmap/EnteteRoadmap.vue'
import LegendeRoadmap from '~/components/roadmap/LegendeRoadmap.vue'
import RoadmapCapacitaire from '~/components/roadmap/RoadmapCapacitaire.vue'
import RoadmapDependances from '~/components/roadmap/RoadmapDependances.vue'
import { useEcartEquipes } from '~/composables/useEcartEquipes'
import { trimestreDeReference } from '~/utils/equipes'
import RoadmapLignes from '~/components/roadmap/RoadmapLignes.vue'
import TableauRoadmap from '~/components/roadmap/TableauRoadmap.vue'
import Carte from '~/components/socle/Carte.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { lireErreurApi } from '~/utils/actions'
import { messageErreur } from '~/utils/erreurs'
import PopinEquipesPortefeuille from '~/components/budget/PopinEquipesPortefeuille.vue'
import { estVueRoadmap, teintesDesBandes, type LectureRoadmapApi, type VueRoadmapEcran } from '~/utils/roadmap'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import { partiesTrimestre } from '~/utils/trimestres'

/**
 * Roadmap (UX-E12-F03), **en lecture seule** : la photo du travail fait dans la campagne et dans les fiches. Quatre vues (Simple, Détaillée, Dépendances,
 * Capacitaire), par portefeuille avec Budget et par priorité sans, liste « À dater ». Une seule lecture, `GET /roadmap/vues` ; le serveur place, range,
 * résout les dépendances et compte les lots par équipe. Le seul appel d'écriture est l'export pptx de la vision simple (il ne stocke rien). Aucune règle ici.
 */
const { t, te } = useI18n()
const api = useApiRoadmap()
const route = useRoute()
const { charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const lecture = ref<LectureRoadmapApi | undefined>(undefined)
const demandee = route.query['vue']
const vue = ref<VueRoadmapEcran>(estVueRoadmap(demandee) ? demandee : 'simple')
const exercice = ref(typeof route.query['exercice'] === 'string' ? route.query['exercice'] : '')
const annee = ref(typeof route.query['annee'] === 'string' && /^\d{4}$/.test(route.query['annee']) ? Number(route.query['annee']) : 0)
const nonRetenues = ref(route.query['nonRetenues'] === '1')
const erreur = ref('')
const info = ref('')
const occupe = ref(false)

const libelleTrimestre = (q: string): string => t('planning.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const dire = (e: unknown): void => {
  erreur.value = messageErreur(e, t, te)
}
const parametres = (): URLSearchParams => {
  const p = new URLSearchParams()
  if (exercice.value !== '') p.set('exercice', exercice.value)
  else if (annee.value !== 0) p.set('annee', String(annee.value))
  if (nonRetenues.value) p.set('nonRetenues', '1')
  return p
}

let sequence = 0
// Pastille « équipes » des bandes par portefeuille : signal en lecture seule, rien n'est déplacé ni bloqué.
const { lignes: ecartsEquipes, charger: chargerEcart } = useEcartEquipes()
const equipesOuvertes = ref<string | null>(null)
const trimestreEcart = computed(() => (lecture.value === undefined ? undefined : trimestreDeReference(lecture.value.fenetre.annee)))
const charger = async (): Promise<void> => {
  const mien = ++sequence
  try {
    const q = parametres().toString()
    const l = await api.lireRoadmap({ requete: q })
    if (mien !== sequence) return
    lecture.value = l
    // Le serveur dit ce qui est affiché : une année inconnue est déjà remplacée par le défaut ; un exercice inconnu répond `objet_introuvable` (relu sans exercice, ci-dessous).
    exercice.value = l.budget?.exercice ?? ''
    annee.value = l.budget === null ? l.fenetre.annee : 0
    if (l.bandes.some((b) => b.genre === 'portefeuille')) void chargerEcart(trimestreDeReference(l.fenetre.annee))
    etat.value = 'pret'
  } catch (e) {
    if (mien !== sequence) return
    if (lireErreurApi(e).code === 'objet_introuvable' && exercice.value !== '') {
      exercice.value = ''
      await charger()
      return
    }
    etat.value = 'erreur'
  }
}
onMounted(async () => {
  try {
    await chargerParametrage()
  } catch {
    // Le paramétrage manquant ne bloque pas : les codes s'affichent tels quels.
  }
  await charger()
})

const memoriserUrl = (): void => {
  try {
    const u = new URL(globalThis.window.location.href)
    for (const [cle, valeur] of [['vue', vue.value === 'simple' ? '' : vue.value], ['exercice', exercice.value], ['annee', annee.value === 0 ? '' : String(annee.value)], ['nonRetenues', nonRetenues.value ? '1' : '']] as const) {
      if (valeur === '') u.searchParams.delete(cle)
      else u.searchParams.set(cle, valeur)
    }
    globalThis.window.history.replaceState(globalThis.window.history.state, '', u)
  } catch {
    // Pas d'historique (rendu serveur, test) : l'écran reste valable sans l'URL.
  }
}
watch([vue, exercice, annee, nonRetenues, lecture], memoriserUrl)

const choisirExercice = (id: string): void => { exercice.value = id; void charger() }
const choisirAnnee = (a: number): void => { annee.value = a; void charger() }
const basculerNonRetenues = (afficher: boolean): void => { nonRetenues.value = afficher; void charger() }

/** Export pptx de la vision simple : la même lecture que l'écran (exercice ou année, non retenues), rendue par le service ; rien n'est écrit. */
const exportDemarre = ref(0)
const exporter = async (): Promise<void> => {
  if (occupe.value || lecture.value === undefined) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  exportDemarre.value += 1
  try {
    const corps = lecture.value.budget === null ? { annee: lecture.value.fenetre.annee } : { exercice: lecture.value.budget.exercice, nonRetenues: lecture.value.budget.nonRetenues }
    const f = await api.exporterRoadmap(corps)
    declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    info.value = t('roadmap.export_fait', { nom: f.nom })
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}

const portefeuilles = computed(() => Object.entries(teintesDesBandes(lecture.value?.bandes ?? [])).map(([code, teinte]) => ({ code, libelle: libelle(code), teinte })))
const teintes = computed(() => teintesDesBandes(lecture.value?.bandes ?? []))
const enLignes = computed(() => vue.value === 'simple' || vue.value === 'detaillee')
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="() => { etat = 'chargement'; void charger() }"
  />
  <div
    v-else-if="lecture"
    class="page"
  >
    <EnteteRoadmap
      v-model:vue="vue"
      :lecture="lecture"
      :occupe="occupe"
      @exercice="choisirExercice"
      @annee="choisirAnnee"
      @non-retenues="basculerNonRetenues"
      @exporter="exporter"
    >
      <template #exports>
        <BoutonExportSlide
          commande="exporterSlideGantt"
          :libelle="t('export.slide_gantt')"
          :precision="t('roadmap.frise_court')"
          :corps="lecture.budget === null ? { annee: lecture.fenetre.annee } : { exercice: lecture.budget.exercice, nonRetenues: lecture.budget.nonRetenues }"
          testid="exporter-slide-gantt"
          :reinitialiser="exportDemarre"
          @debut="info = ''"
        />
      </template>
    </EnteteRoadmap>
    <p
      v-if="info"
      class="note"
      role="status"
    >
      {{ info }}
    </p>
    <MessageErreur
      :message="erreur"
      classe="alerte"
    />
    <template v-if="enLignes">
      <Carte>
        <div class="corps">
          <div class="defile">
            <RoadmapLignes
              :ecarts="ecartsEquipes"
              :trimestre-ecart="trimestreEcart"
              :bandes="lecture.bandes"
              :trimestres="lecture.fenetre.trimestres"
              :annee="lecture.fenetre.annee"
              :detail="vue === 'detaillee'"
              :libelle-portefeuille="libelle"
              :libelle-trimestre="libelleTrimestre"
              @equipes="equipesOuvertes = $event"
            />
          </div>
          <LegendeRoadmap
            :detail="vue === 'detaillee'"
            :avec-budget="lecture.budget !== null"
            :portefeuilles="portefeuilles"
          />
          <PopinEquipesPortefeuille
            v-if="equipesOuvertes !== null && trimestreEcart !== undefined"
            :portefeuille="equipesOuvertes"
            :libelle="libelle(equipesOuvertes)"
            :trimestre="trimestreEcart"
            @change="trimestreEcart !== undefined && chargerEcart(trimestreEcart)"
            @ferme="equipesOuvertes = null"
          />
          <TableauRoadmap
            :bandes="lecture.bandes"
            :libelle-portefeuille="libelle"
            :libelle-trimestre="libelleTrimestre"
          />
        </div>
      </Carte>
      <ADaterRoadmap
        v-if="vue === 'simple'"
        :initiatives="lecture.aDater"
        :libelle-portefeuille="libelle"
        :libelle-trimestre="libelleTrimestre"
      />
    </template>
    <Carte v-else-if="vue === 'dependances'">
      <GrapheEnGrand :titre="t('socle.graphe.titres.dependances')">
        <RoadmapDependances
          :metro="lecture.metro"
          :trimestres="lecture.fenetre.trimestres"
          :teintes="teintes"
          :libelle-portefeuille="libelle"
          :libelle-trimestre="libelleTrimestre"
        />
      </GrapheEnGrand>
    </Carte>
    <RoadmapCapacitaire
      v-else
      :capacitaire="lecture.capacitaire"
      :trimestres="lecture.fenetre.trimestres"
      :libelle-portefeuille="libelle"
      :libelle-trimestre="libelleTrimestre"
    />
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .page { grid-template-columns: minmax(0, 1fr); } }
.corps { display: grid; gap: 0.75rem; min-width: 0; }
@media (max-width: 56.25rem) { .corps { grid-template-columns: minmax(0, 1fr); } }
.defile { overflow-x: auto; max-width: 100%; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
</style>
