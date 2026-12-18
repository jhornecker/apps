<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeauDecision from './BandeauDecision.vue'
import FriseOption from './FriseOption.vue'
import OptionsCoteACote from './OptionsCoteACote.vue'
import RendreDecision from './RendreDecision.vue'
import GestesDecisionUnique from './GestesDecisionUnique.vue'
import AvancementDecision from './AvancementDecision.vue'
import InitialiserDecision from './InitialiserDecision.vue'
import ElementsARecueillir from './ElementsARecueillir.vue'
import EtapeDecision from './EtapeDecision.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useApiRevues } from '~/api/revues'
import type { CritereDecisionApi, EntreeOptionApi, SaisieCritereApi } from '~/api/revues.types'
import { useEnvoi } from '~/composables/useEnvoi'
import { useApiInstances } from '~/api/instances'
import type { GesteDecisionApi, OptionGesteApi } from '~/api/instances.types'
import { useApiObjets } from '~/api/objets'
import ConfirmerRetraitOption from '~/components/decision/ConfirmerRetraitOption.vue'
import { useTitresObjets } from '~/composables/useTitresObjets'
import { friseDe, nomDecideur, optionsDeLaDescription, trimestresLisibles, type LigneEffet } from '~/utils/geste-decision'
import type { FicheVue } from '~/utils/fiches/types'

/**
 * Le geste de décision sur la fiche d'un arbitrage (UX-E29-F02 et F03, PNG `fiche-decision`) : bandeau ambre, options côte à côte, calendrier de l'option choisie, avis et
 * document, puis « Rendre la décision » avec ses suites. Tout est calculé par le serveur (`GET decisions/:id/geste`) : options, effets, calendrier, dossier, droit de rendre.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: []; choisie: [boolean]; nbOptions: [number] }>()
const { t, te } = useI18n()
const api = useApiInstances()
const apiObjets = useApiObjets()
const apiRevues = useApiRevues()
const { erreur: erreurOptions, executer: executerOptions } = useEnvoi({ generique: 'geste_decision.options.erreur' })
const adr = computed(() => props.fiche.brut['typeDecision'] === 'adr')
const avecCriteres = computed(() => geste.value?.gestes.definirCriteres.permis === true)
const criteres = computed(() => (Array.isArray(props.fiche.brut['criteres']) ? (props.fiche.brut['criteres'] as CritereDecisionApi[]) : []))
const definirCriteres = async (liste: SaisieCritereApi[]): Promise<void> => {
  if (await executerOptions(() => apiRevues.definirCriteresDecision({ decision: props.fiche.id, criteres: liste }))) { await recharger(); emit('change') }
}

const geste = ref<GesteDecisionApi | null>(null)
const erreurLecture = ref(false)
const recharger = async (): Promise<void> => {
  try { geste.value = await api.lireGesteDecision({ id: props.fiche.id }); erreurLecture.value = false } catch { geste.value = null; erreurLecture.value = true }
}
const { charger: chargerTitres, titre, date: dates } = useTitresObjets()
const toutes = computed(() => geste.value?.options ?? [])
const abandons = (o: { effet: { code: string } | null }): boolean => o.effet?.code === 'abandonner'
const listes = computed(() => ({ principales: toutes.value.filter((o) => !abandons(o)), autres: toutes.value.filter(abandons) }))
const aRendre = computed(() => props.fiche.statut === 'brouillon' || props.fiche.statut === 'soumise')
const choisie = ref<string | null>(null)
const option = computed(() => toutes.value.find((o) => o.id === choisie.value) ?? null)
/** L'option cliquée est gardée dans l'onglet (par décision) : un rechargement la retrouve au lieu de revenir à la recommandée (M7). Rien n'est écrit sur le serveur. */
const cleChoix = (): string => `cadre_option_choisie_${props.fiche.id}`
const choixGarde = (): string | null => { try { return globalThis.window.sessionStorage.getItem(cleChoix()) } catch { return null } }
const garderChoix = (id: string): void => { try { globalThis.window.sessionStorage.setItem(cleChoix(), id) } catch { /* stockage bloqué : le choix reste à l'écran seulement */ } }
const choisirParDefaut = (): void => {
  const gardee = choixGarde()
  const connue = gardee !== null && toutes.value.some((o) => o.id === gardee) ? gardee : null
  choisie.value = geste.value?.optionRetenue ?? connue ?? listes.value.principales.find((o) => o.recommandee)?.id ?? null
}
const choisir = (id: string): void => { choisie.value = id; garderChoix(id) }
watch(() => geste.value?.id, choisirParDefaut)
// Le bouton de l'en-tête et celui du bas lisent la même chose : une option qui existe vraiment dans la décision.
watch(() => option.value !== null, (c) => emit('choisie', c), { immediate: true })

const liens = computed(() => (Array.isArray(props.fiche.brut['liens']) ? (props.fiche.brut['liens'] as { type?: string; cible?: string }[]) : []))
const seance = computed(() => liens.value.find((l) => l.type === 'inscrit_a')?.cible)
const initiatives = computed(() => liens.value.filter((l) => l.type === 'decide_pour' && typeof l.cible === 'string').map((l) => l.cible as string))
const idA = computed(() => option.value?.effet?.initiative ?? initiatives.value[0])
const nomA = computed(() => (idA.value === undefined ? t('geste_decision.frise.prerequis') : titre(idA.value)))
const nomB = computed(() => { const b = initiatives.value.find((i) => i !== idA.value); return b === undefined ? t('geste_decision.frise.prerequis') : titre(b) })
const frise = computed(() => friseDe(geste.value?.aujourdhui ?? [], option.value, idA.value))
const charge = async (): Promise<void> => { await Promise.all([recharger(), chargerTitres([...initiatives.value, ...(seance.value === undefined ? [] : [seance.value])])]); choisirParDefaut() }
onMounted(charge)
watch(() => props.fiche.id, charge)

/** « Aujourd'hui » : l'état actuel, tel que le serveur le sert (calendrier de chaque initiative, budget de l'année de la première). */
const aujourdhui = computed<Partial<Record<LigneEffet, string>>>(() => {
  const g = geste.value
  if (g === null) return {}
  const dit = (b: { debut: string | null; fin: string | null } | undefined): string | undefined => (b === undefined || b.debut === null ? undefined : trimestresLisibles(`${b.debut} → ${b.fin ?? ''}`))
  const a = g.aujourdhui.find((b) => b.initiative === idA.value) ?? g.aujourdhui[0]
  const b = g.aujourdhui.find((x) => x !== a)
  const montant = g.aSavoir.initiatives.find((i) => i.initiative === a?.initiative)?.montantAnnee
  return {
    ...(dit(a) === undefined ? {} : { calendrier_a: dit(a) as string }), ...(dit(b) === undefined ? {} : { calendrier_b: dit(b) as string }),
    ...(montant === null || montant === undefined ? {} : { budget: t('geste_decision.cellule.montant', { montant: Math.round(montant / 1000) }) }),
  }
})
/** « À savoir avant de trancher » (UX-E29-F02) : l'écart, ce que ça touche, la décision comparable. */
const savoir = computed(() => (geste.value?.ecartJours == null ? undefined : t('geste_decision.savoir.ecart', { n: geste.value.ecartJours }, geste.value.ecartJours)))
const comparable = computed(() => geste.value?.aSavoir.comparable ?? null)
/** Décision rendue : l'option retenue est celle que le serveur a posée dans la décision. */
const retenue = computed(() => toutes.value.find((o) => o.id === geste.value?.optionRetenue)?.titre ?? '')
/** La séance liée n'accueille une décision que si son ordre du jour est validé (ou si elle est tenue) ; sinon la décision se rend hors séance. */
const seanceValidee = ref(false)
const instance = ref<string | undefined>(undefined)
const animateur = ref<string | undefined>(undefined)
watch(seance, async (id) => {
  seanceValidee.value = false
  instance.value = undefined
  animateur.value = undefined
  if (id === undefined) return
  try {
    const lue = await apiObjets.lireFiche({ id })
    const s = String(lue.objet['statut'])
    seanceValidee.value = s === 'ordre_du_jour_valide' || s === 'tenue'
    const type = String(lue.objet['typeInstance'] ?? '')
    instance.value = te(`validation.porte.instance.${type}`) ? t(`validation.porte.instance.${type}`) : undefined
    const nomAnim = nomDecideur(lue.objet['animateur'] ?? lue.objet['creePar'], lue.noms as never)
    animateur.value = nomAnim === '' ? undefined : nomAnim
  } catch { seanceValidee.value = false }
}, { immediate: true })
const peutRendre = computed(() => geste.value?.peutRendre.permis === true)
const auNomDuDecideur = computed(() => geste.value?.peutRendre.auNomDuDecideur === true)
const avis = computed(() => (Array.isArray(props.fiche.brut['commentaires']) ? (props.fiche.brut['commentaires'] as { texte?: string; auteur?: unknown }[]) : []).filter((c) => typeof c.texte === 'string'))
const rendue = async (): Promise<void> => { await recharger(); emit('change') }

// --- Options : ✕ retire (annulable, jamais sous deux options), « + Ajouter une option » (écrit par `definirOptionsDecision`, la liste entière) ---
const entree = (o: OptionGesteApi): EntreeOptionApi => ({ id: o.id, titre: o.titre, resume: o.resume, recommandee: o.recommandee, effet: o.effet, accepte: o.accepte, origine: o.origine })
const retiree = ref<{ titre: string; avant: EntreeOptionApi[] } | null>(null)
const ecrireOptions = async (liste: EntreeOptionApi[]): Promise<boolean> => {
  const ok = await executerOptions(() => apiRevues.definirOptionsDecision({ decision: props.fiche.id, options: liste }))
  if (ok) { await recharger(); choisirParDefaut(); emit('change') }
  return ok
}
/** ✕ : on confirme d'abord (fenêtre), puis le retrait s'écrit et reste annulable. */
const aConfirmer = ref<{ id: string; titre: string } | null>(null)
const demanderRetrait = (id: string): void => {
  const o = toutes.value.find((x) => x.id === id)
  if (o !== undefined && toutes.value.length > 2) aConfirmer.value = { id, titre: o.titre }
}
const confirmerRetrait = async (): Promise<void> => {
  const c = aConfirmer.value
  aConfirmer.value = null
  if (c !== null) await retirerOption(c.id)
}
const retirerOption = async (id: string): Promise<void> => {
  const o = toutes.value.find((x) => x.id === id)
  if (o === undefined || toutes.value.length <= 2) return
  const avant = toutes.value.map(entree)
  if (await ecrireOptions(avant.filter((x) => x.id !== id))) retiree.value = { titre: o.titre, avant }
}
const annulerRetrait = async (): Promise<void> => {
  const r = retiree.value
  if (r !== null && await ecrireOptions(r.avant)) retiree.value = null
}
const recommander = async (id: string): Promise<void> => { await ecrireOptions(toutes.value.map((o) => ({ ...entree(o), recommandee: o.id === id }))) }
/** Options déjà écrites dans la description : proposées en un clic tant que la décision n'a pas d'options structurées. */
const optionsDecrites = computed(() => (toutes.value.length === 0 && aRendre.value ? optionsDeLaDescription(props.fiche.corps ?? '') : []))
const reprendreDescription = async (): Promise<void> => {
  await ecrireOptions(optionsDecrites.value.map((titre) => ({ titre, origine: 'personne' as const })))
}
const ajoutOuvert = ref(false)
const nouvelleOption = ref('')
const premiere = ref('')
const seconde = ref('')
const ajouterDeux = async (): Promise<void> => {
  const nouvelles = [premiere.value, seconde.value].map((x) => x.trim()).filter((x) => x !== '')
  if (nouvelles.length === 0) return
  if (await ecrireOptions([...toutes.value.map(entree), ...nouvelles.map((titre) => ({ titre, origine: 'personne' as const }))])) { premiere.value = ''; seconde.value = ''; retiree.value = null }
}
// --- E28 : quatre étapes, une seule ouverte. Rien n'est calculé : l'état se lit sur les options, la séance et le statut. ---
const nbOptions = computed(() => toutes.value.length)
watch(nbOptions, (n) => emit('nbOptions', n), { immediate: true })
const proposee = computed(() => props.fiche.statut === 'soumise')
const comparee = ref(false)
const preparee = ref(false)
const faite1 = computed(() => nbOptions.value >= 2)
const faite2 = computed(() => faite1.value && (comparee.value || proposee.value))
const faite3 = computed(() => faite2.value && (preparee.value || proposee.value))
const courante = computed(() => (!faite1.value ? 1 : !faite2.value ? 2 : !faite3.value ? 3 : 4))
const forcee = ref<number | null>(null)
watch(courante, () => { forcee.value = null })
const ouverte = computed(() => forcee.value ?? courante.value)
const etat = (n: number): 'ouverte' | 'faite' | 'a_venir' => (!aRendre.value && n > 1 ? 'ouverte' : ouverte.value === n ? 'ouverte' : n < courante.value ? 'faite' : 'a_venir')
const ouvrirEtape = (n: number): void => { forcee.value = n }
const recommandee = computed(() => listes.value.principales.find((o) => o.recommandee)?.titre)
const resume1 = computed(() => t('geste_decision.etapes.resume_options', { n: nbOptions.value, liste: toutes.value.map((o) => o.titre).join(' · ') }))
const resume2 = computed(() => [t('geste_decision.etapes.resume_comparee', { n: nbOptions.value }), ...(recommandee.value === undefined ? [] : [t('geste_decision.etapes.resume_recommandee', { option: recommandee.value })])].join(' · '))
const resume3 = computed(() => (seance.value === undefined ? t('geste_decision.etapes.resume_sans_seance') : t('geste_decision.etapes.resume_seance', { date: dates[seance.value] ?? seance.value })))
const continuer2 = (): void => { comparee.value = true; forcee.value = null }
const continuer3 = (): void => { preparee.value = true; forcee.value = null }
const ajouterUne = (): void => { ajoutOuvert.value = true; forcee.value = 1 }
const ajouterOption = async (): Promise<void> => {
  const titre = nouvelleOption.value.trim()
  if (titre === '') return
  if (await ecrireOptions([...toutes.value.map(entree), { titre, origine: 'personne' }])) { nouvelleOption.value = ''; ajoutOuvert.value = false; retiree.value = null }
}
</script>

<template>
  <div
    class="geste"
    data-testid="geste-decision"
  >
    <BandeauDecision
      :fiche="fiche"
      :retenue="aRendre ? undefined : retenue"
      :titre="titre"
      :date-seance="seance === undefined ? undefined : dates[seance]"
      :instance="instance"
      :animateur="animateur"
    />
    <!-- La description de la décision vient tout en haut, juste sous le cartouche (17 déc.). -->
    <Carte
      v-if="fiche.corps"
      :titre="t('fiche.synthese.corps')"
      data-testid="description-decision"
    >
      <Markdown :source="fiche.corps.replace(/^\s*#{1,6}\s*Description\s*\n+/i, '')" />
    </Carte>
    <AvancementDecision
      :dossier="geste?.dossier ?? null"
      :figee="!aRendre"
    />
    <EtapeDecision
      v-if="aRendre"
      :numero="1"
      :titre="t('geste_decision.etapes.e1')"
      :etat="etat(1)"
      :resume="resume1"
      @ouvrir="ouvrirEtape(1)"
    >
      <p
        v-if="optionsDecrites.length > 0"
        class="reprise"
        data-testid="reprendre-options"
      >
        <span>{{ t('geste_decision.etapes.repere', { n: optionsDecrites.length, liste: optionsDecrites.join(' · ') }, optionsDecrites.length) }}</span>
        <button
          type="button"
          data-testid="reprendre-options-bouton"
          @click="reprendreDescription"
        >
          {{ t('geste_decision.options.reprendre', { n: optionsDecrites.length }) }}
        </button>
      </p>
      <ul
        v-if="toutes.length > 0"
        class="liste-options"
      >
        <li
          v-for="o in toutes"
          :key="o.id"
        >
          <span>{{ o.titre }}</span>
          <button
            v-if="toutes.length > 2"
            type="button"
            class="lien"
            :data-testid="`retirer-option-${o.id}`"
            :aria-label="t('geste_decision.options.retirer', { option: o.titre })"
            @click="demanderRetrait(o.id)"
          >
            {{ t('geste_decision.etapes.retirer_croix') }}
          </button>
        </li>
      </ul>
      <form
        v-if="nbOptions < 2"
        class="deux-champs"
        data-testid="deux-options"
        @submit.prevent="ajouterDeux"
      >
        <label>
          <span class="aide">{{ t('geste_decision.etapes.option_a') }}</span>
          <input
            v-model="premiere"
            type="text"
            class="champ"
            :placeholder="t('geste_decision.etapes.option_phrase')"
            data-testid="option-a"
          >
        </label>
        <label>
          <span class="aide">{{ t('geste_decision.etapes.option_b') }}</span>
          <input
            v-model="seconde"
            type="text"
            class="champ"
            :placeholder="t('geste_decision.etapes.option_phrase')"
            data-testid="option-b"
          >
        </label>
        <button
          type="submit"
          :disabled="premiere.trim() === '' && seconde.trim() === ''"
          data-testid="ajouter-deux-options"
        >
          {{ t('geste_decision.etapes.ajouter_deux') }}
        </button>
      </form>
      <InitialiserDecision
        :decision="fiche.id"
        :options="toutes"
        :criteres="criteres"
        :peut-proposer="avecCriteres"
        liens
        @saisir="ajoutOuvert = true"
        @change="recharger().then(() => emit('change'))"
      />
      <form
        v-if="ajoutOuvert"
        class="ajout"
        data-testid="ajout-option"
        @submit.prevent="ajouterOption"
      >
        <label>
          <span class="aide">{{ t('geste_decision.options.nouvelle') }}</span>
          <input
            v-model="nouvelleOption"
            type="text"
            class="champ"
            data-testid="nouvelle-option"
          >
        </label>
        <button
          type="submit"
          :disabled="nouvelleOption.trim() === ''"
        >
          {{ t('geste_decision.options.ajouter_bouton') }}
        </button>
        <button
          type="button"
          @click="ajoutOuvert = false"
        >
          {{ t('geste_decision.options.annuler') }}
        </button>
      </form>
    </EtapeDecision>
    <ConfirmerRetraitOption
      v-if="aConfirmer"
      :option="aConfirmer.titre"
      @confirme="confirmerRetrait"
      @annule="aConfirmer = null"
    />
    <p
      v-if="retiree"
      class="aide"
      role="status"
      data-testid="option-retiree"
    >
      {{ t('geste_decision.options.retiree', { option: retiree.titre }) }}
      <button
        type="button"
        class="lien"
        @click="annulerRetrait"
      >
        {{ t('geste_decision.options.annuler_retrait') }}
      </button>
    </p>
    <MessageErreur :message="erreurOptions" />
    <EtapeDecision
      :numero="2"
      :titre="t('geste_decision.etapes.e2')"
      :etat="etat(2)"
      :resume="resume2"
      :quand="t('geste_decision.etapes.quand_e2')"
      :plat="!aRendre"
      @ouvrir="ouvrirEtape(2)"
    >
      <OptionsCoteACote
        :options="listes.principales"
        :autres="listes.autres"
        :choisie="choisie"
        :aujourdhui="aujourdhui"
        :figee="!aRendre"
        modifiable
        :adr="adr"
        :criteres="criteres"
        :avec-criteres="avecCriteres"
        :max-criteres="geste?.gestes.definirCriteres.max"
        @definir-criteres="definirCriteres"
        @choisir="choisir"
        @retirer="demanderRetrait"
        @recommander="recommander"
        @ajouter="ajouterUne"
      />
      <section
        v-if="option?.effet"
        class="carte"
      >
        <h2>{{ t('geste_decision.frise.titre') }}</h2>
        <FriseOption
          :frise="frise"
          :nom-a="nomA"
          :nom-b="nomB"
        />
        <p class="aide">
          {{ t('geste_decision.frise.aide') }}
        </p>
      </section>
      <section
        v-if="comparable"
        class="savoir"
        data-testid="comparable"
      >
        <h2>{{ t('geste_decision.comparable.titre') }}</h2>
        <p>{{ t('geste_decision.comparable.texte', { titre: comparable.titre, option: comparable.titreOption ?? t('geste_decision.comparable.sans_option') }) }}</p>
      </section>
      <div
        v-if="aRendre"
        class="suite"
      >
        <button
          type="button"
          data-testid="etape-2-continuer"
          @click="continuer2"
        >
          {{ t('geste_decision.etapes.continuer') }}
        </button>
      </div>
    </EtapeDecision>
    <EtapeDecision
      :numero="3"
      :titre="t('geste_decision.etapes.e3')"
      :etat="etat(3)"
      :resume="resume3"
      :quand="t('geste_decision.etapes.quand_e3')"
      :plat="!aRendre"
      @ouvrir="ouvrirEtape(3)"
    >
      <div class="deux">
        <ElementsARecueillir
          :dossier="geste?.dossier ?? null"
          :n-options="toutes.length"
          :avec-document="geste?.document != null"
        />
        <section class="carte">
          <h2>{{ t('geste_decision.avis.titre') }}</h2>
          <p
            v-if="avis.length === 0"
            class="aide"
          >
            {{ t('geste_decision.avis.aucun') }}
          </p>
          <p
            v-for="(c, i) in avis"
            :key="i"
            class="aide"
          >
            {{ c.texte }}
          </p>
        </section>
      </div>
      <div
        v-if="aRendre"
        class="suite"
      >
        <button
          type="button"
          data-testid="etape-3-continuer"
          @click="continuer3"
        >
          {{ t('geste_decision.etapes.continuer') }}
        </button>
      </div>
    </EtapeDecision>
    <p
      v-if="erreurLecture"
      class="aide"
      role="alert"
    >
      {{ t('geste_decision.erreur_lecture') }}
    </p>
    <EtapeDecision
      v-if="aRendre || geste !== null"
      :numero="4"
      :titre="t('geste_decision.etapes.e4')"
      :etat="etat(4)"
      :quand="t('geste_decision.etapes.quand_e4')"
      :plat="!aRendre"
    >
      <GestesDecisionUnique
        v-if="geste !== null"
        :decision="fiche.id"
        :gestes="geste.gestes"
        @change="recharger().then(() => emit('change'))"
      />
      <!-- Rappel, en lecture seule, des options comparées à l'étape 2 : on rend la décision sans quitter le tableau de critères (17 déc.). -->
      <OptionsCoteACote
        v-if="aRendre"
        :options="listes.principales"
        :autres="listes.autres"
        :choisie="choisie"
        :aujourdhui="aujourdhui"
        figee
        :adr="adr"
        :criteres="criteres"
        data-testid="rappel-options"
      />
      <RendreDecision
        v-if="aRendre"
        :fiche="fiche"
        :option="option"
        :peut-rendre="peutRendre"
        :au-nom-du-decideur="auNomDuDecideur"
        :dossier="geste?.dossier ?? null"
        :empreintes="geste?.empreintes ?? {}"
        :seance="seance"
        :seance-validee="seanceValidee"
        :adr="adr"
        @rendue="rendue"
        @retiree="emit('change')"
      />
    </EtapeDecision>
    <section
      v-if="savoir"
      class="carte"
      data-testid="a-savoir"
    >
      <h2>{{ t('geste_decision.savoir.titre') }}</h2>
      <p class="plain">
        {{ savoir }}
      </p>
    </section>
  </div>
</template>

<style scoped>
.geste { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
@media (max-width: 56.25rem) { .geste { grid-template-columns: minmax(0, 1fr); } }
.savoir { padding: 0.7rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.plain { margin: 0; }
.ajout { display: flex; gap: 0.6rem; align-items: end; flex-wrap: wrap; }
.ajout label { flex: 1 1 20rem; display: grid; gap: 0.2rem; }
@media (max-width: 56.25rem) { .ajout label { grid-template-columns: minmax(0, 1fr); } }
.champ { display: block; width: 100%; padding: 0.4rem 0.6rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); font: inherit; color: var(--texte); }
.lien { all: unset; cursor: pointer; color: var(--couleur-accent); }
button { font: inherit; padding: 0.35rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.savoir h2 { margin: 0 0 0.3rem; font-size: 1rem; }
.savoir p { margin: 0; }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(22rem, 100%), 1fr)); gap: 1rem; align-items: start; }
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0 0 0.6rem; font-size: 1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; margin: 0.4rem 0 0; }
.reprise { display: flex; gap: 0.8rem; align-items: center; flex-wrap: wrap; margin: 0; padding: 0.5rem 0.8rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--geste-assistant) 10%, var(--surface)); }
.liste-options { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
.liste-options li { display: flex; justify-content: space-between; gap: 0.5rem; }
.deux-champs { display: grid; grid-template-columns: repeat(auto-fit, minmax(14rem, 1fr)); gap: 0.6rem; align-items: end; }
.deux-champs label { display: grid; gap: 0.2rem; }
.suite { display: flex; justify-content: end; }
.simule { margin: 0; padding: 0.5rem 0.8rem; font-size: 0.8125rem; color: var(--texte-secondaire); background: color-mix(in srgb, var(--texte-secondaire) 8%, var(--surface)); border-radius: var(--rayon-petit); }
</style>
