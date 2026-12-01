<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeTransverseCompacte from '~/components/capacite/BandeTransverseCompacte.vue'
import LectureCapacitaire from '~/components/capacite/LectureCapacitaire.vue'
import VueSquads from '~/components/capacite/VueSquads.vue'
import BacPlanification from '~/components/planification/BacPlanification.vue'
import EntetePlanification from '~/components/planification/EntetePlanification.vue'
import InsightsPlanification from '~/components/planification/InsightsPlanification.vue'
import InterrupteurVue from '~/components/planification/InterrupteurVue.vue'
import LegendeOrigines from '~/components/planification/LegendeOrigines.vue'
import TimelineDependances from '~/components/planification/TimelineDependances.vue'
import TimelineSimplifiee from '~/components/planification/TimelineSimplifiee.vue'
import FormulaireScenario from '~/components/scenarios/FormulaireScenario.vue'
import { lireErreurApi } from '~/utils/actions'
import { texteInsightCapacite, type TraducteurCapacite, type VueCapacitaireSquadsApi } from '~/utils/capacitaire'
import type { VueTransverseApi } from '~/utils/capacite'
import { decaler, estImplicite, estVue, VUES, figerDisposition, partiesTrimestre, tailleApresEtirement, tailleDe, vueApresGeste, type Disposition, type VueEcran, type VuePlanificationApi } from '~/utils/planification'
import type { LigneScenarioApi } from '~/utils/scenarios'

/**
 * Planification d'un portefeuille (spec-roadmap › Écran : planification). L'écran où l'on déplace des blocs : il écrit par les
 * commandes de scénario existantes (`placerLot`, `retirerPlacement`, `changerStatutScenario`, `proposerElection`, `creerCliche`) et
 * relit la planification calculée par le serveur après chaque geste (alertes, dépendances et insights recalculés). Aucune règle ici.
 */
const { t, te, n } = useI18n()
const api = useApi()
const route = useRoute()
const session = useSession()
const { active: extensionActive } = useExtensions()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const scenarios = ref<readonly LigneScenarioApi[]>([])
const portefeuille = ref('')
const scenarioId = ref('')
const annee = ref<number | null>(null)
const vue = ref<VuePlanificationApi | undefined>(undefined)
const erreur = ref('')
const info = ref('')
const annonce = ref('')
const occupe = ref(false)
const creation = ref(false)
const duplication = ref(false)
const cliche = ref(false)
const motif = ref('')
const timeline = ref<InstanceType<typeof TimelineSimplifiee> | null>(null)
/**
 * Vues offertes : Simplifiée et Dépendances ; la vue Capacitaire (une ligne par squad, L4-E04-F03) relève de l'extension Capacité : elle n'est
 * dans la liste, donc ni onglet ni libellé, que si `useExtensions().active('capacite')`. L'URL ne peut pas l'ouvrir sans l'extension.
 */
const capaciteActive = computed(() => extensionActive('capacite'))
const VUES_OFFERTES = computed<readonly VueEcran[]>(() => (capaciteActive.value ? [...VUES, 'capacitaire'] : VUES))
const demandee = route.query['vue']
const vueEcran = ref<VueEcran>(estVue(demandee, capaciteActive.value) ? demandee : 'simplifiee')
const densite = ref<'compacte' | 'detaillee'>('compacte')
/** Disposition des lignes de la vue dépendances, mémorisée pour que rien ne saute pendant le travail ; elle est recalculée à chaque ouverture de la vue. */
const disposition = ref<Disposition | null>(null)
const periodesDe = (v: VuePlanificationApi): Record<string, { debut: string; duree: number }> => Object.fromEntries(v.lots.map((l) => [l.cle, { debut: l.debut, duree: l.duree }]))
const memoriser = (v: VuePlanificationApi): void => {
  disposition.value = figerDisposition(disposition.value, v.dependances.lignes, periodesDe(v))
}
// La vue dépendances est en lecture seule : les lignes ne bougent donc que par les gestes de la vue simplifiée. On repart de la disposition du
// serveur chaque fois qu'on ouvre la vue (plus de bouton : rien à réorganiser « à la main »).
watch(vueEcran, (v) => {
  if (v === 'dependances' && vue.value !== undefined) disposition.value = figerDisposition(null, vue.value.dependances.lignes, periodesDe(vue.value))
})
/** Données de la vue capacitaire : lues seulement avec l'extension et quand la vue est ouverte (jamais une requête sans elle). */
const capacitaire = ref<VueCapacitaireSquadsApi | undefined>(undefined)
const transverse = ref<VueTransverseApi | undefined>(undefined)
const erreurCapacitaire = ref(false)
let sequenceCapacitaire = 0
const chargerCapacitaire = async (): Promise<void> => {
  if (!capaciteActive.value || vueEcran.value !== 'capacitaire' || scenarioId.value === '') return
  const mien = ++sequenceCapacitaire
  const q = annee.value === null ? '' : `?annee=${String(annee.value)}`
  const id = encodeURIComponent(scenarioId.value)
  try {
    const [c, v] = await Promise.all([api.lire<VueCapacitaireSquadsApi>(`capacite/${id}/squads${q}`), api.lire<VueTransverseApi>(`capacite/${id}/transverse${q}`)])
    if (mien !== sequenceCapacitaire) return
    capacitaire.value = c
    transverse.value = v
    erreurCapacitaire.value = false
  } catch {
    if (mien === sequenceCapacitaire) erreurCapacitaire.value = true
  }
}
watch([vueEcran, capaciteActive], () => {
  if (vueEcran.value === 'capacitaire' && !capaciteActive.value) vueEcran.value = 'simplifiee'
  else void chargerCapacitaire()
})
watch(vueEcran, (v) => {
  try {
    const u = new URL(globalThis.window.location.href)
    u.searchParams.set('vue', v)
    globalThis.window.history.replaceState(globalThis.window.history.state, '', u)
  } catch {
    // Pas d'historique (rendu serveur, test) : la vue reste valable sans l'URL.
  }
})

const libelleTrimestre = (q: string): string => t('planification.trimestre', { trimestre: partiesTrimestre(q).trimestre, annee: partiesTrimestre(q).annee })
const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  erreur.value = te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const chargerScenarios = async (): Promise<void> => {
  scenarios.value = await api.lire<LigneScenarioApi[]>('scenarios')
}
const portefeuilles = computed(() => {
  const codes = [...new Set([...parametrage.value.portefeuilles.map((p) => p.code), ...scenarios.value.map((s) => s.portefeuille)])]
  return codes.map((code) => ({ code, libelle: libelle(code) }))
})
const scenariosDuPortefeuille = computed(() => scenarios.value.filter((s) => s.portefeuille === portefeuille.value))

const charger = async (): Promise<void> => {
  if (scenarioId.value === '') return
  try {
    const q = annee.value === null ? '' : `?annee=${String(annee.value)}`
    vue.value = await api.lire<VuePlanificationApi>(`planification/${encodeURIComponent(scenarioId.value)}${q}`)
    memoriser(vue.value)
    annee.value ??= vue.value.fenetre.annee
    etat.value = 'pret'
    void chargerCapacitaire()
  } catch {
    etat.value = 'erreur'
  }
}

/** Scénario ouvert au départ : celui de l'URL, sinon l'élu du premier portefeuille qui en a un, sinon le premier scénario. */
const choisirDepart = (): void => {
  const demande = typeof route.query['scenario'] === 'string' ? route.query['scenario'] : ''
  const trouve = scenarios.value.find((s) => s.id === demande) ?? scenarios.value.find((s) => s.statut === 'elu') ?? scenarios.value[0]
  if (trouve !== undefined) {
    portefeuille.value = trouve.portefeuille
    scenarioId.value = trouve.id
  }
}
onMounted(async () => {
  try {
    await chargerParametrage()
    await chargerScenarios()
    choisirDepart()
    if (scenarioId.value === '') etat.value = 'pret'
    else await charger()
  } catch {
    etat.value = 'erreur'
  }
})
watch(portefeuille, (p) => {
  if (scenariosDuPortefeuille.value.some((s) => s.id === scenarioId.value)) return
  scenarioId.value = scenarios.value.find((s) => s.portefeuille === p && s.statut === 'elu')?.id ?? scenariosDuPortefeuille.value[0]?.id ?? ''
  vue.value = undefined
})
watch(scenarioId, () => {
  annee.value = null
  disposition.value = null
  info.value = ''
  erreur.value = ''
  if (scenarioId.value === '') vue.value = undefined
  else void charger()
})
watch(annee, (a, avant) => {
  if (avant !== null && a !== null) void charger()
})

const ecrire = async (commande: string, corps: Record<string, unknown>): Promise<boolean> => {
  await api.ecrire(`commandes/${commande}`, 'POST', corps)
  return true
}
/** Une suite d'écritures puis une relecture : le serveur recalcule tout (dépendances, alertes, insights). Un échec restaure l'état du serveur. */
const geste = async (suite: () => Promise<unknown>, message: string): Promise<void> => {
  if (occupe.value || vue.value?.modifiable !== true) {
    annonce.value = t('planification.annonce.hors_modifiable')
    return
  }
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    await suite()
    annonce.value = message
  } catch (e) {
    dire(e)
    annonce.value = t('planification.annonce.refus', { raison: erreur.value })
  } finally {
    await charger()
    await chargerScenarios().catch(() => undefined)
    occupe.value = false
  }
}
const bloc = (id: string) => vue.value?.initiatives.find((b) => b.initiative === id)
/** Un geste n'est pris que si le serveur annonce le scénario modifiable et qu'aucun autre geste n'est en cours (pas de retour optimiste sinon). */
const gestePossible = (): boolean => !occupe.value && vue.value?.modifiable === true
const nom = (id: string): string => `${id} ${bloc(id)?.titre ?? ''}`.trim()

const deplacer = async (ini: string, delta: number): Promise<void> => {
  const b = bloc(ini)
  const v = vue.value
  if (b === undefined || v === undefined || delta === 0 || !gestePossible()) return
  vue.value = vueApresGeste(v, ini, 'deplacer', delta)
  await geste(async () => {
    for (const l of b.lots) await ecrire('placerLot', { id: scenarioId.value, lot: l.cle, debut: decaler(l.debut, delta), duree: l.duree })
  }, t('planification.annonce.deplace', { titre: nom(ini), debut: libelleTrimestre(decaler(b.debut, delta)) }))
}
/**
 * Étirer une initiative règle sa **taille** (partagée par tous les scénarios et la roadmap), pas seulement ce scénario : jamais sous la somme de ses
 * lots, mais allongeable (le surplus devient un reste à découper). Sans lot, le placement de son lot implicite suit la taille.
 */
const etirer = async (ini: string, delta: number): Promise<void> => {
  const b = bloc(ini)
  const v = vue.value
  if (b === undefined || v === undefined || delta === 0 || !gestePossible()) return
  const actuelle = tailleDe(b)
  const taille = tailleApresEtirement(b, delta)
  if (taille === actuelle) {
    annonce.value = t('planification.annonce.minimum', { titre: nom(ini), n: b.minimum })
    return
  }
  if (estImplicite(b)) vue.value = vueApresGeste(v, ini, 'etirer', taille - actuelle)
  await geste(() => ecrire('modifierObjet', { id: ini, champs: { dureeTrimestres: taille } }), t('planification.annonce.etire', { titre: nom(ini), duree: t('planification.duree_trimestres', { n: taille }, taille) }))
}
const retirer = async (ini: string): Promise<void> => {
  const b = bloc(ini)
  if (b === undefined) return
  await geste(async () => {
    for (const l of b.lots) await ecrire('retirerPlacement', { id: scenarioId.value, lot: l.cle })
  }, t('planification.annonce.retire', { titre: nom(ini) }))
}
const poser = async (cle: string, debut: string): Promise<void> => {
  const carte = vue.value?.bac.find((c) => c.cle === cle)
  if (carte === undefined) return
  await geste(
    () => ecrire('placerLot', { id: scenarioId.value, lot: cle, debut, duree: carte.duree }),
    t('planification.annonce.pose', { titre: `${carte.cle} ${carte.titreInitiative}`, debut: libelleTrimestre(debut), duree: t('planification.duree_trimestres', { n: carte.duree }, carte.duree) }),
  )
}

const apresCreation = async (id: string): Promise<void> => {
  creation.value = false
  duplication.value = false
  await chargerScenarios()
  const s = scenarios.value.find((x) => x.id === id)
  if (s !== undefined) {
    portefeuille.value = s.portefeuille
    scenarioId.value = s.id
  }
}
const comparer = async (): Promise<void> => {
  await navigateTo('/scenarios?onglet=composition')
}
const figer = async (): Promise<void> => {
  if (occupe.value || motif.value.trim() === '' || vue.value === undefined) return
  occupe.value = true
  erreur.value = ''
  try {
    const cree = await api.ecrire<{ id: string }>('commandes/creerCliche', 'POST', { motif: motif.value.trim(), selection: [{ portefeuille: vue.value.scenario.portefeuille, choix: vue.value.scenario.id }] })
    info.value = t('planification.en_tete.cliche_fait', { id: cree.id })
    cliche.value = false
    motif.value = ''
  } catch (e) {
    dire(e)
  } finally {
    occupe.value = false
  }
}
const soumettre = async (): Promise<void> => {
  const v = vue.value
  if (occupe.value || v === undefined) return
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    if (v.scenario.statut === 'brouillon') await ecrire('changerStatutScenario', { id: v.scenario.id, vers: 'soumis' })
    info.value = t('planification.en_tete.soumis_fait')
    if (session.aRole('architecte')) {
      const d = await api.ecrire<{ id: string }>('commandes/proposerElection', 'POST', { scenario: v.scenario.id })
      info.value = t('planification.en_tete.election_faite', { id: d.id })
    }
  } catch (e) {
    dire(e)
    info.value = ''
  } finally {
    await charger()
    await chargerScenarios().catch(() => undefined)
    occupe.value = false
  }
}

const statut = computed(() => vue.value?.scenario.statut ?? null)
const peutDupliquer = computed(() => vue.value !== undefined && session.aRole('architecte', 'porteur'))
const peutFiger = computed(() => vue.value !== undefined && session.aRole('architecte'))
const peutSoumettre = computed(() => vue.value !== undefined && (statut.value === 'brouillon' || statut.value === 'soumis') && vue.value.election === null && session.aRole('architecte', 'porteur') && !(statut.value === 'soumis' && !session.aRole('architecte')))
const annees = computed(() => vue.value?.fenetre.annees ?? [])
const horsFenetre = computed(() => vue.value?.initiatives.filter((b) => b.horsFenetre) ?? [])
const alertes = computed(() => vue.value?.alertes ?? [])
const insights = computed(() => {
  if (vue.value === undefined) return { bandeau: [], lecture: [] }
  if (vueEcran.value === 'dependances') return vue.value.dependances.insights
  return vue.value.insights
})
const enCapacitaire = computed(() => vueEcran.value === 'capacitaire' && capaciteActive.value)
const traducteur = computed<TraducteurCapacite>(() => ({
  t: (cle, params) => t(cle, params ?? {}), te, trimestre: libelleTrimestre, portefeuille: libelle, nombre: (v) => n(v, 'decimal'), montant: (v) => n(v, 'montant'),
}))
const phrasesCapacitaire = (liste: readonly { code: string; ton: 'ok' | 'neutre' | 'info' | 'alerte'; params: Readonly<Record<string, string | number | readonly string[]>> }[]) =>
  liste.map((i) => ({ code: i.code, ton: i.ton, texte: texteInsightCapacite(i, 'capacite.squads.insight', traducteur.value) }))
const bandeauCapacitaire = computed(() => phrasesCapacitaire(capacitaire.value?.bandeau ?? []))
const lectureCapacitaire = computed(() => phrasesCapacitaire(capacitaire.value?.insights ?? []))
const alertesCapacitaire = computed(() => (capacitaire.value?.repartition.alertes ?? []).map((a) => t(`capacite.squads.alerte.${a.code}`, { n: a.nombre })))
const libellesVues = computed(() => ({ capacitaire: t('capacite.vue.capacitaire') }))
const libelleAlerte = (a: { code: string; lot: string }): string => t(`scenarios.alerte.${a.code}`, { lot: a.lot })
const zoneTimeline = (): HTMLElement | null => timeline.value?.zone() ?? null
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="() => { etat = 'chargement'; void charger() }"
  />
  <div
    v-else
    class="page"
  >
    <EtatVide
      v-if="scenarioId === ''"
      :titre="t('planification.etat_vide.titre')"
      :texte="t('planification.etat_vide.texte')"
    >
      <template
        v-if="session.aRole('architecte', 'porteur')"
        #action
      >
        <button
          type="button"
          class="bouton-vide"
          @click="creation = true"
        >
          {{ t('planification.en_tete.nouveau') }}
        </button>
      </template>
    </EtatVide>
    <template v-else>
      <EntetePlanification
        v-model:portefeuille="portefeuille"
        v-model:scenario="scenarioId"
        v-model:annee="annee"
        :portefeuilles="portefeuilles"
        :scenarios="scenariosDuPortefeuille"
        :statut="statut"
        :etat-roadmap="vue?.etatRoadmap ?? null"
        :annees="annees"
        :peut-dupliquer="peutDupliquer"
        :peut-figer="peutFiger"
        :peut-soumettre="peutSoumettre"
        :occupe="occupe"
        @dupliquer="duplication = true"
        @comparer="comparer"
        @figer="cliche = true"
        @soumettre="soumettre"
      />
      <div
        v-if="duplication && vue"
        class="dialogue"
      >
        <FormulaireScenario
          :portefeuille="vue.scenario.portefeuille"
          :copie-de="vue.scenario.id"
          @fait="apresCreation"
          @annule="duplication = false"
        />
      </div>
      <form
        v-if="cliche"
        class="dialogue"
        @submit.prevent="figer"
      >
        <label>
          {{ t('planification.en_tete.motif') }}
          <input
            v-model="motif"
            type="text"
            maxlength="500"
            required
          >
        </label>
        <button
          type="submit"
          class="bouton-vide"
          :disabled="occupe"
        >
          {{ t('planification.en_tete.valider') }}
        </button>
        <button
          type="button"
          class="bouton-vide"
          @click="cliche = false"
        >
          {{ t('planification.en_tete.annuler') }}
        </button>
      </form>
      <p
        v-if="info"
        class="note"
        role="status"
      >
        {{ info }}
      </p>
      <p
        v-if="erreur"
        class="alerte"
        role="alert"
      >
        {{ erreur }}
      </p>
      <p
        v-if="vue?.election"
        class="note"
      >
        {{ t('planification.en_tete.election_ouverte', { decision: vue.election.decision }) }}
        <IdLink :id="vue.election.decision" />
      </p>
      <Chargement v-if="!vue" />
      <template v-else>
        <LectureCapacitaire
          v-if="enCapacitaire"
          bandeau
          :phrases="bandeauCapacitaire"
        />
        <InsightsPlanification
          v-else
          :insights="insights.bandeau"
          :libelle-trimestre="libelleTrimestre"
        />
        <Carte>
          <div class="barre-vue">
            <div class="groupe-vue">
              <span class="legende-groupe">{{ t('planification.barre.vue') }}</span>
              <InterrupteurVue
                v-if="VUES_OFFERTES.length > 1"
                v-model="vueEcran"
                :choix="VUES_OFFERTES"
                :etiquette="t('planification.vue.etiquette')"
                prefixe="planification.vue"
                :libelles="libellesVues"
              />
            </div>
            <template v-if="vueEcran === 'dependances' || enCapacitaire">
              <span
                class="separateur-vertical"
                role="separator"
                aria-orientation="vertical"
              />
              <div class="groupe-vue">
                <span class="legende-groupe">{{ t('planification.barre.affichage') }}</span>
                <InterrupteurVue
                  v-model="densite"
                  :choix="['compacte', 'detaillee']"
                  :etiquette="t('planification.densite.etiquette')"
                  prefixe="planification.densite"
                />
              </div>
            </template>
          </div>
          <LegendeOrigines
            :origines="parametrage.origines"
            :note="enCapacitaire ? t('capacite.squads.aide') : vueEcran === 'dependances' ? t('planification.chaines.lecture_seule') : vue.modifiable ? t('planification.legende.mode_emploi') : t('planification.legende.lecture_seule')"
          />
          <div class="defile">
            <template v-if="enCapacitaire">
              <p
                v-if="erreurCapacitaire"
                class="alerte"
                role="alert"
              >
                {{ t('capacite.erreur_chargement') }}
              </p>
              <Chargement v-else-if="!capacitaire" />
              <VueSquads
                v-else-if="capacitaire.repartition.lignes.length > 0 || capacitaire.repartition.horsCapacite.length > 0"
                :vue="capacitaire"
                :origines="parametrage.origines"
                :detaillee="densite === 'detaillee'"
                :libelle-trimestre="libelleTrimestre"
              />
              <EtatVide
                v-else
                :titre="t('capacite.squads.vide_titre')"
                :texte="t('capacite.squads.vide_texte')"
              />
            </template>
            <TimelineSimplifiee
              v-else-if="vueEcran === 'simplifiee'"
              ref="timeline"
              :vue="vue"
              :origines="parametrage.origines"
              :libelle-trimestre="libelleTrimestre"
              @deplacer="deplacer"
              @etirer="etirer"
              @retirer="retirer"
            />
            <TimelineDependances
              v-else-if="vueEcran === 'dependances'"
              :vue="vue"
              :disposition="disposition ?? []"
              :chaines="vue.dependances.lignes"
              :liens="vue.dependances.liens"
              :externes="vue.dependances.externes"
              :origines="parametrage.origines"
              :detaillee="densite === 'detaillee'"
              :libelle-trimestre="libelleTrimestre"
              :libelle-portefeuille="libelle"
            />
          </div>
          <p
            v-if="horsFenetre.length > 0 && !enCapacitaire"
            class="note"
          >
            {{ t('planification.hors_fenetre', { n: horsFenetre.length }) }}
          </p>
        </Carte>
        <ul
          v-if="alertes.length > 0"
          class="alertes"
          :aria-label="t('planification.alertes.titre')"
        >
          <li
            v-for="(a, i) in alertes"
            :key="`${a.code}-${a.lot}-${String(i)}`"
          >
            {{ libelleAlerte(a) }}
          </li>
        </ul>
        <template v-if="enCapacitaire">
          <ul
            v-if="alertesCapacitaire.length > 0"
            class="alertes"
            :aria-label="t('planification.alertes.titre')"
          >
            <li
              v-for="a in alertesCapacitaire"
              :key="a"
            >
              {{ a }}
            </li>
          </ul>
          <LectureCapacitaire
            :titre="t('capacite.squads.lecture')"
            :phrases="lectureCapacitaire"
          />
          <Carte v-if="transverse">
            <BandeTransverseCompacte
              :vue="transverse"
              :trimestres="transverse.trimestres"
              :libelle-trimestre="libelleTrimestre"
            />
          </Carte>
          <p class="note">
            <NuxtLink :to="`/capacite?scenario=${encodeURIComponent(scenarioId)}`">
              {{ t('capacite.squads.voir_capacite') }}
            </NuxtLink>
          </p>
        </template>
        <template v-else>
          <InsightsPlanification
            :insights="insights.lecture"
            :titre="t('planification.lecture.titre')"
            :libelle-trimestre="libelleTrimestre"
          />
          <BacPlanification
            :cartes="vue.bac"
            :origines="parametrage.origines"
            :trimestres="vue.fenetre.trimestres"
            :modifiable="vue.modifiable"
            :zone="zoneTimeline"
            @poser="poser"
          />
        </template>
      </template>
    </template>
    <div
      v-if="creation"
      class="dialogue"
    >
      <FormulaireScenario
        :portefeuille="portefeuille || undefined"
        @fait="apresCreation"
        @annule="creation = false"
      />
    </div>
    <p
      class="sr-only"
      role="status"
      aria-live="polite"
    >
      {{ annonce }}
    </p>
  </div>
</template>

<style scoped>
.page { display: grid; gap: 1rem; }
.defile { overflow-x: auto; }
.barre-vue { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem 1.5rem; padding-bottom: 1rem; margin-bottom: 1rem; border-bottom: 1px solid var(--bordure); }
.groupe-vue { display: flex; align-items: center; gap: 0.75rem; }
.legende-groupe { font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
/* Séparateur net entre le choix de la vue (gauche) et celui de la densité d'affichage (droite). */
.separateur-vertical { align-self: stretch; width: 1px; min-height: 1.75rem; background: var(--bordure-forte); }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.alerte { margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon); color: var(--texte); background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
.alertes { margin: 0; padding: 0.6rem 1.4rem; border-radius: var(--rayon); font-size: 0.875rem; background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.dialogue { padding: 0.9rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: end; }
.dialogue label { display: grid; gap: 0.25rem; flex: 1 1 18rem; }
.dialogue input { font: inherit; padding: 0.45rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
</style>
