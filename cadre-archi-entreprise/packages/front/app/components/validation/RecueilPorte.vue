<script lang="ts">
/** Chiffres que la ligne « Macro chiffrage » et « Charge transverse » rappellent (lus sur la fiche : calendrier et charge calculés par le serveur). */
export type ChiffragePorte = { debut: string | null; fin: string | null; jh: number | null; montant?: number | null }
</script>

<script setup lang="ts">
import { usePreparationPorte } from '~/composables/usePreparationPorte'
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { AttenduRevueApi, RevueApi } from '~/api/revues.types'
import type { DocumentApi } from '~/api/mep.types'
import { useFormatBudget } from '~/composables/useFormatBudget'
import DetailValeurDeclaree from '~/components/validation/DetailValeurDeclaree.vue'
import { indexTrimestre, estTrimestre } from '~/utils/trimestres'
import type { ValeurDeclareeApi } from '~/utils/valeur'

/**
 * Recueil des éléments d'une porte A ou B, explicite (porte B explicite, 15 déc., PNG gouvernance-porte-b et fiche) : chaque ligne dit son état (case verte, orange ou rouge),
 * en une phrase ce qui est fait ou ce qui manque, et porte un bouton qui mène à l'endroit exact où le compléter. Le compteur compte exactement les lignes affichées.
 * Aucune règle ici : l'état de chaque ligne vient du serveur (`attendus` de la revue) ; le front choisit seulement la phrase et la destination.
 */
const props = defineProps<{
  revue: RevueApi
  lots: readonly { id: string; titre: string }[]
  /** Niveau de complexité validé, sinon nul. */
  complexite: string | null
  /** Niveau proposé par l'assistant (affiché tant que la complexité n'est pas validée). */
  complexiteProposee?: string | null
  /** Nom de la personne qui a validé la complexité. */
  validePar?: string | null
  chiffrage?: ChiffragePorte | null
  /** Documents de gouvernance de l'initiative (note de cadrage, HLD, formulaires). */
  documents: readonly DocumentApi[]
  occupe: boolean
  /** Détail de la valeur déclarée (attendu `valeur_declaree`, seulement si le paramétrage du client le garde dans le recueil). */
  valeurDeclaree?: ValeurDeclareeApi | null
}>()
const emit = defineEmits<{ demanderAvis: []; forcer: [code: string, motif: string]; attendu: [code: string, statut: string] }>()
const { t, te } = useI18n()
const { date: formaterDate, nombre } = useFormat()
const { formaterMontantK } = useFormatBudget()
/** « T2 → T4 2027 » à partir de « 2027-T2 » et « 2027-T4 » (mise en forme seulement, les bornes viennent du serveur). */
const periode = (debut: string | null, fin: string | null): string => {
  const d = /^(\d{4})-T(\d)$/.exec(debut ?? '')
  const f = /^(\d{4})-T(\d)$/.exec(fin ?? '')
  if (d === null || f === null) return ''
  return d[1] === f[1] ? t('recueil.periode.meme_annee', { debut: `T${d[2]}`, fin: `T${f[2]}`, annee: f[1] }) : t('recueil.periode.deux_annees', { debut: `T${d[2]} ${d[1]}`, fin: `T${f[2]} ${f[1]}` })
}

type Etat = 'fait' | 'manque' | 'alerte'
type Action = { libelle: string; onglet?: string; fiche?: string; defiler?: string; evenement?: 'demanderAvis' | 'cocher'; href?: string }
type Ligne = { code: string; etat: Etat; libelle: string; texte: string; action: Action | null; aide?: string; lien: { libelle: string; href: string } | null; forcable: boolean }

const libelle = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const niveau = (c: string): string => (te(`validation.complexite.niveau.${c}`) ? t(`validation.complexite.niveau.${c}`) : c)
const lienDe = (type: string): DocumentApi['lien'] => props.documents.find((d) => d.type === type)?.lien ?? null
const https = (url: string | undefined): string | null => (url !== undefined && url.startsWith('https://') ? url : null)

const DOCUMENT_DE: Readonly<Record<string, string>> = { hld: 'hld', analyse_secu: 'securite', conformite: 'conformite', cadrage: 'cadrage' }
/** La séance du comité dit si l'avis de la Design Authority est arrivé avant ou après (indication du serveur). */
const avisLigne = (a: AttenduRevueApi): Pick<Ligne, 'etat' | 'texte' | 'action' | 'aide'> => {
  const avis = props.revue.avisPrealable
  const comite = props.revue.seance === null ? '' : formaterDate(props.revue.seance.date)
  if (a.statut === 'fourni') {
    const rendu = t('recueil.avis.rendu', { avis: t(`revue.avis.${avis.etat}`) })
    return { etat: 'fait', texte: avis.seance === null ? rendu : `${rendu} · ${formaterDate(avis.seance.date)}`, action: null }
  }
  if (avis.etat === 'a_demander') {
    return props.revue.gestes.demanderAvis.permis
      ? { etat: 'manque', texte: t('recueil.avis.a_demander'), aide: t('recueil.avis.a_demander_aide'), action: { libelle: t('recueil.demander_da'), evenement: 'demanderAvis' } }
      : { etat: 'manque', texte: t('recueil.avis.a_demander'), action: null }
  }
  const demandee = avis.seance === null ? t('recueil.avis.demande') : t('recueil.avis.demande_seance', { date: formaterDate(avis.seance.date) })
  const position = avis.position === 'apres' ? t('recueil.avis.apres_comite', { date: comite }) : avis.position === 'avant' && comite !== '' ? t('recueil.avis.avant_comite', { date: comite }) : ''
  return { etat: avis.position === 'apres' ? 'alerte' : 'manque', texte: position === '' ? demandee : `${demandee} : ${position}`, action: avis.decision === null ? null : { libelle: t('recueil.avancer_revue'), fiche: avis.decision } }
}

const macroTexte = (): string => {
  const total = props.revue.demandeProposee?.total ?? null
  // Sans demande proposée (porte A), le montant est le coût demandé lu sur la fiche (servi par le serveur) et la durée celle du calendrier.
  const montant = total?.montant ?? props.chiffrage?.montant ?? null
  if (montant === null || montant === 0) return t('recueil.macro_chiffrage.fait')
  const n = total?.dureeTrimestres ?? dureeDuCalendrier()
  const duree = n === null ? '' : t('revue.budget.trimestres', { n }, n)
  const p = periode(props.chiffrage?.debut ?? null, props.chiffrage?.fin ?? null)
  return [formaterMontantK(montant), duree === '' ? '' : t('recueil.macro_chiffrage.sur', { duree })].filter((x) => x !== '').join(' ') + (p === '' ? '' : ` (${p})`)
}
/** Dit ce qui manque au chiffrage : le montant, la durée, ou les deux. */
/** Durée déjà posée par le calendrier de la fiche (début et fin saisis) : elle compte même si la demande n'en porte pas (M4). */
const dureeDuCalendrier = (): number | null => {
  const d = props.chiffrage?.debut ?? null
  const f = props.chiffrage?.fin ?? null
  return d !== null && f !== null && estTrimestre(d) && estTrimestre(f) && indexTrimestre(f) >= indexTrimestre(d) ? indexTrimestre(f) - indexTrimestre(d) + 1 : null
}
const manqueMacro = (): string => {
  const total = props.revue.demandeProposee?.total ?? null
  const montant = total !== null && total.montant !== null
  const duree = (total !== null && total.dureeTrimestres !== null) || dureeDuCalendrier() !== null
  if (montant && duree) return t('recueil.macro_chiffrage.manque')
  return montant ? t('recueil.macro_chiffrage.manque_duree') : duree ? t('recueil.macro_chiffrage.manque_montant') : t('recueil.macro_chiffrage.manque')
}
const chargeTexte = (): string => (props.chiffrage?.jh == null ? t('recueil.charge_transverse.fait') : t('recueil.charge_transverse.jh', { n: nombre(Math.round(props.chiffrage.jh)) }))

const ligneDe = (a: AttenduRevueApi): Ligne => {
  const fait = a.statut === 'fourni'
  const base = { code: a.code, libelle: libelle(a.code), lien: null, forcable: a.forcer?.permis === true }
  const etat: Etat = fait ? 'fait' : 'manque'
  const planning: Action = { libelle: t('recueil.planning_budget'), onglet: 'planning-budget' }
  const qualification: Action = { libelle: t('recueil.qualification_valeur'), onglet: 'qualification-valeur' }
  switch (a.code) {
    case 'macro_chiffrage':
    case 'chiffrage_ferme':
      return { ...base, etat, texte: fait ? macroTexte() : manqueMacro(),  action: fait ? { libelle: t('recueil.voir'), onglet: 'planning-budget' } : planning }
    case 'charge_transverse':
      return { ...base, etat, texte: fait ? chargeTexte() : t('recueil.charge_transverse.manque'), action: fait ? { libelle: t('recueil.voir'), onglet: 'planning-budget' } : planning }
    case 'lots':
      return { ...base, etat, texte: fait ? t('recueil.lots.fait', { n: props.lots.length }, props.lots.length) : t('recueil.lots.manque'), action: fait ? { libelle: t('recueil.voir'), onglet: 'realisation' } : { libelle: t('recueil.decouper'), onglet: 'realisation' } }
    case 'hld':
    case 'analyse_secu':
    case 'conformite':
    case 'cadrage': {
      const lien = lienDe(DOCUMENT_DE[a.code] ?? a.code)
      const href = https(lien?.url)
      return {
        ...base, etat,
        texte: fait && lien !== null ? t('recueil.document.fait', { date: formaterDate(lien.le) }) : t('recueil.document.manque'),
        action: fait ? null : { libelle: t('recueil.ajouter_lien'), defiler: 'documents-gouvernance' },
        lien: fait && href !== null ? { libelle: t('recueil.ouvrir'), href } : null,
      }
    }
    case 'avis_da':
    case 'archi_simple':
      return { ...base, ...avisLigne(a) }
    case 'complexite': {
      const proposee = props.complexiteProposee ?? null
      const texte = props.complexite !== null && fait
        ? (props.validePar ? t('recueil.complexite.fait_par', { niveau: niveau(props.complexite), personne: props.validePar }) : t('recueil.complexite.fait', { niveau: niveau(props.complexite) }))
        : proposee === null ? t('recueil.complexite.manque') : t('recueil.complexite.propose', { niveau: niveau(proposee) })
      return { ...base, etat, texte, action: qualification }
    }
    case 'valeur_declaree':
      return { ...base, etat, texte: t(fait ? 'recueil.valeur.fait' : 'recueil.valeur.manque'), action: { libelle: t('validation.valeur.completer'), onglet: 'qualification-valeur' } }
    case 'valeur':
      return { ...base, etat, texte: t(fait ? 'recueil.valeur.fait' : 'recueil.valeur.manque'), action: fait ? null : qualification }
    case 'portefeuille_origine':
      return { ...base, etat, texte: t(fait ? 'recueil.portefeuille_origine.fait' : 'recueil.portefeuille_origine.manque'), action: fait ? null : { libelle: t('recueil.qualification_valeur'), onglet: 'synthese' } }
    default:
      // Élément saisi à la main (attendu paramétré par le client) : une case libre, seulement quand Cadre ne le constate pas lui-même.
      return { ...base, etat, texte: a.note ?? t(fait ? 'recueil.generique.fait' : 'recueil.generique.manque'), action: a.auto || !props.revue.gestes.changerSeance.permis ? null : { libelle: t(fait ? 'recueil.decocher' : 'recueil.cocher'), evenement: 'cocher' } }
  }
}
const lignes = computed(() => props.revue.attendus.map(ligneDe))
const preparation = usePreparationPorte()
/** Les lignes dont l'attendu a un genre d'étape connu ouvrent le parcours à leur étape (UX-E40) ; les autres gardent leur renvoi vers l'onglet de la fiche. */
const GENRES_PARCOURS = ['valeur', 'valeur_declaree', 'portefeuille_origine', 'complexite', 'macro_chiffrage', 'chiffrage_ferme', 'charge_transverse']
const enParcours = (l: Ligne): boolean => l.etat !== 'fait' && GENRES_PARCOURS.includes(l.code)

const defiler = (id: string): void => { document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }
const agir = (a: Action, l: Ligne): void => {
  if (a.evenement === 'demanderAvis') emit('demanderAvis')
  else if (a.evenement === 'cocher') emit('attendu', l.code, l.etat === 'fait' ? 'non_demarre' : 'fourni')
  else if (a.defiler !== undefined) defiler(a.defiler)
}

// Forçage d'un attendu d'architecture (RG-REV-23) : motif obligatoire.
const forcage = ref<string | null>(null)
const motif = ref('')
const forcer = (code: string): void => {
  if (motif.value.trim() === '') return
  emit('forcer', code, motif.value.trim())
  forcage.value = null
  motif.value = ''
}
</script>

<template>
  <ul
    class="recueil"
    :aria-label="t('revue.attendus_de', { revue: revue.libelle })"
    data-testid="recueil-porte"
  >
    <li
      v-for="l in lignes"
      :key="l.code"
      class="ligne"
      :class="`ligne--${l.etat}`"
      :data-code="l.code"
    >
      <span
        class="case"
        :class="`case--${l.etat}`"
        role="img"
        :aria-label="t(`recueil.etat.${l.etat}`)"
      />
      <span class="nom">{{ l.libelle }}</span>
      <span class="texte">
        {{ l.texte }}
        <small
          v-if="l.aide"
          class="aide-ligne"
        >{{ l.aide }}</small>
        <a
          v-if="l.lien"
          class="externe"
          :href="l.lien.href"
          target="_blank"
          rel="noopener noreferrer"
        >{{ l.lien.libelle }}<span class="visuel-cache"> {{ t('mep.documents.nouvel_onglet') }}</span></a>
        <DetailValeurDeclaree
          v-if="l.code === 'valeur_declaree' && valeurDeclaree"
          :detail="valeurDeclaree"
        />
      </span>
      <span class="action">
        <NuxtLink
          v-if="l.action?.onglet && enParcours(l)"
          class="bouton-ligne"
          :class="{ completer: l.code === 'valeur_declaree' }"
          :to="preparation.lien(revue.type === 'b' ? 'b' : 'a', l.code)"
          data-testid="ligne-vers-parcours"
        >{{ l.action.libelle }}</NuxtLink>
        <NuxtLink
          v-else-if="l.action?.defiler !== undefined"
          class="bouton-ligne"
          :to="preparation.lien(revue.type === 'b' ? 'b' : 'a', l.code)"
          data-testid="ligne-vers-parcours"
        >{{ l.action.libelle }}</NuxtLink>
        <NuxtLink
          v-else-if="l.action?.onglet"
          class="bouton-ligne"
          :class="{ completer: l.code === 'valeur_declaree' }"
          :to="{ query: { onglet: l.action.onglet } }"
        >{{ l.action.libelle }}</NuxtLink>
        <NuxtLink
          v-else-if="l.action?.fiche"
          class="bouton-ligne"
          :to="`/fiches/${l.action.fiche}`"
        >{{ l.action.libelle }}</NuxtLink>
        <button
          v-else-if="l.action"
          type="button"
          class="bouton-ligne"
          :disabled="occupe"
          @click="agir(l.action, l)"
        >{{ l.action.libelle }}</button>
        <template v-if="l.forcable">
          <button
            v-if="forcage !== l.code"
            type="button"
            class="bouton-ligne"
            @click="forcage = l.code"
          >{{ t('revue.forcer') }}</button>
          <form
            v-else
            class="forcer"
            @submit.prevent="forcer(l.code)"
          >
            <input
              v-model="motif"
              type="text"
              :aria-label="t('revue.forcer_motif')"
              :placeholder="t('revue.forcer_motif')"
            >
            <button
              type="submit"
              class="bouton-ligne"
              :disabled="occupe || motif.trim() === ''"
            >{{ t('revue.forcer_valider') }}</button>
          </form>
        </template>
      </span>
    </li>
  </ul>
</template>

<style scoped>
.recueil { list-style: none; margin: 0; padding: 0; display: grid; }
@media (max-width: 56.25rem) { .recueil { grid-template-columns: minmax(0, 1fr); } }
.ligne { display: grid; grid-template-columns: 1.6rem minmax(7rem, 11rem) minmax(0, 1fr) auto; gap: 0.2rem 0.9rem; align-items: center; padding: 0.5rem 0; border-bottom: 1px solid var(--bordure); }
.ligne:last-child { border-bottom: 0; }
.nom { font-weight: 600; }
.texte { color: var(--texte-secondaire); }
.aide-ligne { display: block; font-size: 0.8rem; margin-top: 0.15rem; }
.ligne--manque .texte { color: var(--texte-attente); }
.ligne--alerte .texte { color: var(--texte-ecart); font-weight: 600; }
.case { width: 1.5rem; height: 1.5rem; box-sizing: border-box; border-radius: 0.35rem; border: 2px solid var(--statut-attente); background: var(--surface); display: inline-block; }
.case--fait { background: var(--statut-conforme); border-color: var(--statut-conforme); }
.case--fait::after { content: '\2714'; display: block; color: var(--surface); text-align: center; font-size: 1rem; line-height: 1.2rem; font-weight: 700; }
.case--alerte { border-color: var(--statut-ecart); }
.case--alerte::after { content: '!'; display: block; color: var(--texte-ecart); text-align: center; font-size: 1rem; line-height: 1.2rem; font-weight: 700; }
.externe { margin-left: 0.4rem; color: var(--texte); }
.action { display: inline-flex; flex-wrap: wrap; gap: 0.4rem; justify-content: flex-end; }
.bouton-ligne { padding: 0.15rem 0.7rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); font: inherit; font-size: 0.875rem; white-space: normal; text-align: center; max-width: 12rem; text-decoration: none; cursor: pointer; }
.bouton-ligne:disabled { opacity: 0.55; cursor: default; }
.forcer { display: inline-flex; gap: 0.4rem; }
input[type='text'] { font: inherit; padding: 0.2rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
@media (max-width: 900px) { .ligne { grid-template-columns: 1.6rem minmax(0, 1fr); } .texte, .action { grid-column: 2; justify-content: flex-start; } }
</style>
