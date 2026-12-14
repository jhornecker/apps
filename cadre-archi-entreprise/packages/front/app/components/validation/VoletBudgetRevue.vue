<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { codeLot, dejaValidePorteA, demandeIntermediaire, demandePorteB, kEuros, perimetres } from '~/utils/revue-engagement-simulee'
import { libelleTrimestre, resoudreCalendrier } from '~/utils/edition-rubriques'

/**
 * Volet « Validation budgétaire » d'une porte ou d'une revue intermédiaire (UX-E21, R1) : quatre cases dans le même ordre, déjà validé, demande
 * (initiale ou supplémentaire), budget après, décision du comité. Une fois la décision rendue, le volet se fige : budget avant, demande, accordé,
 * budget du projet. SIMULÉ : les chiffres viennent de `utils/revue-engagement-simulee.ts`, rien n'est écrit (le serveur n'a pas encore `budgetPropose`).
 */
const props = defineProps<{
  variante: 'porte' | 'intermediaire'
  /** Coût de build de l'initiative, en euros (base des chiffres simulés). */
  build: number
  lots: readonly string[]
  debut: string
  figee?: boolean
  /** Porte A : le volet se limite à la validation du premier budget. */
  porteA?: boolean
  accorde?: 'total' | 'partie' | 'refuse'
  dateA?: string
  decideur?: string
  valideeLe?: string
  /** Fiche décision : le volet est en lecture, les chiffres suivent l'option (recommandée, puis retenue) au lieu d'être saisis. */
  lecture?: { option: number; montant: number; duree: number; lots: string; horsDemande: readonly string[] }
}>()
const emit = defineEmits<{ perimetre: [libelle: string] }>()
const { t } = useI18n()

const intermediaire = computed(() => props.variante === 'intermediaire')
// Revue intermédiaire : budget déjà validé = porte A + part accordée à la porte B (60 %, comme l'état figé de la porte B).
const deja = computed(() => (intermediaire.value ? dejaValidePorteA(props.build) + Math.round((demandePorteB(props.build) * 0.6) / 10_000) * 10_000 : props.porteA ? 0 : dejaValidePorteA(props.build)))
const demandeBase = computed(() => (intermediaire.value ? demandeIntermediaire(props.build) : props.porteA ? dejaValidePorteA(props.build) : demandePorteB(props.build)))
const type = ref<'initiale' | 'supplementaire'>(intermediaire.value ? 'supplementaire' : 'initiale')
const montantK = ref(String(Math.round(demandeBase.value / 1000)))
const demande = computed(() => (props.lecture ? props.lecture.montant : (Number(montantK.value.replaceAll(/\s/g, '')) || 0) * 1000))
const choixPerimetres = computed(() => perimetres(props.lots))
const perimetre = ref(intermediaire.value && choixPerimetres.value.some((p) => p.cle === 'dernier') ? 'dernier' : (choixPerimetres.value.find((p) => p.lots.length === (props.lots.length <= 2 ? props.lots.length : props.lots.length - 1))?.cle ?? ''))
const duree = ref(intermediaire.value ? 2 : 3)
const libellePerimetre = (p: { libelle: string; lots: readonly string[] }): string => (p.libelle === 'toute' ? t('revue.budget.toute') : t(p.lots.length === 1 ? 'revue.budget.lot' : 'revue.budget.lots', { liste: p.libelle }))
const horsDemande = computed(() => {
  if (props.lecture) return [...props.lecture.horsDemande]
  const choisi = choixPerimetres.value.find((p) => p.cle === perimetre.value)
  const tous = props.lots.map(codeLot)
  return choisi === undefined ? [] : tous.filter((l) => !choisi.lots.includes(l))
})
const apres = computed(() => deja.value + demande.value)
const accordeEuros = computed(() => (props.accorde === 'refuse' ? 0 : props.accorde === 'partie' ? Math.round(demande.value * 0.6 / 10_000) * 10_000 : demande.value))
const dureeEff = computed(() => (props.lecture ? props.lecture.duree : duree.value))
const calendrier = computed(() => resoudreCalendrier({ mode: 'debut', debut: props.debut, fin: '', duree: String(dureeEff.value), build: '', coutTrimestriel: null }))
const accordeLibelle = computed(() => (props.accorde === 'refuse' ? t('revue.budget.refuse') : props.accorde === 'partie' ? t('revue.budget.en_partie') : t('revue.budget.en_totalite')))
const nomsLots = computed(() => {
  const choisi = choixPerimetres.value.find((p) => p.cle === perimetre.value)
  return choisi === undefined ? '' : libellePerimetre(choisi)
})
/** La pastille « périmètre » du titre de la carte lit le choix de la liste : une seule source. */
const libelleCourt = computed(() => {
  const choisi = choixPerimetres.value.find((p) => p.cle === perimetre.value)
  if (choisi === undefined) return ''
  return choisi.libelle === 'toute' ? t('revue.budget.toute') : choisi.libelle.replaceAll(/, | et /g, ' + ')
})
watch(libelleCourt, (v) => { emit('perimetre', v) }, { immediate: true })
</script>

<template>
  <section
    class="volet"
    :class="{ 'volet--fige': figee }"
    data-testid="volet-budget"
  >
    <h3 v-if="figee">
      {{ t('revue.budget.titre') }}
      <span class="note-bleue">{{ t('revue.budget.figee') }}</span>
      <span
        v-if="valideeLe"
        class="note-bleue"
      >{{ t('revue.budget.valide_le', { date: valideeLe }) }}</span>
    </h3>
    <h3 v-else>
      {{ t('revue.budget.titre') }}
      <span
        v-if="!intermediaire"
        class="note-bleue"
      >{{ t('revue.budget.macro_ferme') }}</span>
      <span
        v-if="lecture"
        class="note-bleue"
      >{{ t('revue.budget.suit_option') }}</span>
    </h3>

    <div
      v-if="!figee"
      class="cases"
    >
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.deja_valide') }}
        </p>
        <p class="montant">
          {{ kEuros(deja) }}
        </p>
        <p class="detail">
          {{ intermediaire ? t('revue.budget.deja_valide_portes') : t('revue.budget.deja_valide_porte_a', { date: dateA ?? '15/10/2026' }) }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '+' }}</span>
      <div class="case case--demande">
        <p class="etiquette">
          {{ lecture ? t('revue.decision.demande_option', { n: lecture.option }) : t('revue.budget.demande') }}
        </p>
        <div
          v-if="!lecture"
          class="bascule"
          role="group"
        >
          <button
            type="button"
            :class="{ actif: type === 'initiale' }"
            :aria-pressed="type === 'initiale'"
            @click="type = 'initiale'"
          >
            {{ t('revue.budget.initiale') }}
          </button>
          <button
            type="button"
            :class="{ actif: type === 'supplementaire' }"
            :aria-pressed="type === 'supplementaire'"
            @click="type = 'supplementaire'"
          >
            {{ t('revue.budget.supplementaire') }}
          </button>
        </div>
        <p
          v-if="lecture"
          class="montant"
        >
          {{ kEuros(lecture.montant) }}
        </p>
        <p
          v-if="lecture"
          class="detail"
        >
          <template v-if="lecture.lots !== ''">
            {{ lecture.lots }} ·
          </template>
          {{ calendrier.fin !== '' && !porteA ? t('revue.budget.du_a', { debut: libelleTrimestre(calendrier.debut), fin: libelleTrimestre(calendrier.fin) }) : '' }}
        </p>
        <p
          v-if="!lecture"
          class="montant"
        >
          <input
            v-model="montantK"
            type="text"
            inputmode="numeric"
            class="saisie-montant"
            :aria-label="t('revue.budget.montant')"
          > {{ t('revue.budget.unite') }}
        </p>
        <p
          v-if="!lecture"
          class="reglages"
        >
          <label>{{ t('revue.budget.perimetre') }}
            <select v-model="perimetre">
              <option
                v-for="p in choixPerimetres"
                :key="p.cle"
                :value="p.cle"
              >{{ libellePerimetre(p) }}</option>
            </select>
          </label>
          <label>{{ t('revue.budget.duree') }}
            <select v-model.number="duree">
              <option
                v-for="n in 8"
                :key="n"
                :value="n"
              >{{ t('revue.budget.trimestres', { n }, n) }}</option>
            </select>
          </label>
        </p>
        <p
          v-if="calendrier.fin !== '' && !lecture"
          class="detail"
        >
          {{ t('revue.budget.fin_recalculee', { debut: libelleTrimestre(calendrier.debut), fin: libelleTrimestre(calendrier.fin) }) }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '=' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.apres') }}
        </p>
        <p class="montant">
          {{ kEuros(apres) }}
        </p>
        <p class="detail">
          {{ t('revue.budget.apres_si') }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '→' }}</span>
      <div class="case case--decision">
        <p class="etiquette">
          {{ t('revue.budget.decision') }}
        </p>
        <p class="montant montant--attente">
          {{ t('revue.budget.a_rendre') }}
        </p>
        <p class="detail">
          {{ intermediaire ? t('revue.budget.issues_intermediaire') : t('revue.budget.issues_porte') }}
        </p>
      </div>
    </div>

    <div
      v-else
      class="cases"
    >
      <div class="case">
        <p class="etiquette">
          {{ t(porteA ? 'revue.budget.avant_porte_a' : 'revue.budget.avant') }}
        </p>
        <p class="montant">
          {{ kEuros(deja) }}
        </p>
        <p class="detail">
          {{ porteA ? t('revue.budget.aucun_avant') : t('revue.budget.valide_en_porte_a') }}
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '+' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.demande_initiale') }}
        </p>
        <p class="montant">
          {{ kEuros(demande) }}
        </p>
        <p class="detail">
          <template v-if="!porteA">
            {{ nomsLots }} ·
          </template>
          <template v-if="!porteA">
            {{ t('revue.budget.trimestres', { n: dureeEff }, dureeEff) }}
          </template>
          <template v-else>
            {{ t('revue.budget.montant_seul') }}
          </template>
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '→' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.accorde') }}
        </p>
        <p class="montant montant--vert">
          {{ kEuros(accordeEuros) }}
        </p>
        <p class="detail">
          {{ accordeLibelle }}<template v-if="decideur">
            · {{ t('revue.budget.par', { nom: decideur }) }}
          </template>
        </p>
      </div>
      <span
        class="signe"
        aria-hidden="true"
      >{{ '=' }}</span>
      <div class="case">
        <p class="etiquette">
          {{ t('revue.budget.budget_projet') }}
        </p>
        <p class="montant">
          {{ kEuros(deja + accordeEuros) }}
        </p>
        <p class="detail">
          <strong class="vert">{{ accorde === 'partie' ? t('revue.budget.valide_en_partie') : t('revue.budget.valide') }}</strong> · {{ porteA ? t('revue.budget.chiffrage_macro') : t('revue.budget.chiffrage_ferme', { lots: nomsLots }) }}
        </p>
      </div>
    </div>

    <p
      v-if="!figee && !intermediaire && horsDemande.length > 0"
      class="hors"
    >
      <strong>{{ t('revue.budget.hors_demande', { lots: horsDemande.join(', ') }) }}</strong>
    </p>
  </section>
</template>

<style scoped>
.volet { margin-top: 0.75rem; display: grid; gap: 0.75rem; padding: 0.9rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: color-mix(in srgb, var(--couleur-accent) 4%, var(--surface)); }
h3 { margin: 0; font-size: 1rem; display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
.note-bleue { font-size: 0.8125rem; font-weight: 600; padding: 0.1rem 0.6rem; border-radius: 999px; background: color-mix(in srgb, var(--couleur-accent) 12%, var(--surface)); color: var(--couleur-accent); }
.simule { font-size: 0.75rem; font-weight: 600; color: var(--texte-secondaire); border: 1px dashed var(--bordure); border-radius: 999px; padding: 0.05rem 0.5rem; }
.cases { display: grid; grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.5fr) auto minmax(0, 1fr) auto minmax(0, 1fr); gap: 0.5rem; align-items: stretch; }
.volet--fige .cases { grid-template-columns: minmax(0, 1fr) auto minmax(0, 1.3fr) auto minmax(0, 1fr) auto minmax(0, 1.3fr); }
.case { display: grid; align-content: start; gap: 0.3rem; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); min-width: 0; }
.case--decision { border-style: dashed; background: transparent; }
.signe { align-self: center; color: var(--texte-secondaire); font-size: 1.1rem; }
.case p { margin: 0; }
.etiquette { font-size: 0.75rem; font-weight: 700; letter-spacing: 0.04em; text-transform: uppercase; color: var(--texte-secondaire); }
.montant { font-size: 1.6rem; font-weight: 700; line-height: 1.2; }
.montant--attente { font-size: 1.1rem; color: var(--texte-secondaire); }
.montant--vert, .vert { color: var(--statut-conforme); }
.detail { font-size: 0.875rem; color: var(--texte-secondaire); }
.bascule { display: inline-flex; width: max-content; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.bascule button { font: inherit; font-size: 0.875rem; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule button.actif { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.saisie-montant { font: inherit; font-weight: 700; width: 6ch; text-align: right; padding: 0.1rem 0.3rem; border: 1px solid transparent; border-radius: var(--rayon-petit); background: transparent; color: inherit; }
.saisie-montant:hover, .saisie-montant:focus { border-color: var(--bordure); background: var(--surface); }
.reglages { display: flex; flex-wrap: wrap; gap: 0.5rem 1rem; font-size: 0.875rem; color: var(--texte-secondaire); }
.reglages label { display: inline-flex; align-items: center; gap: 0.4rem; }
.reglages select { font: inherit; padding: 0.15rem 0.4rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.hors { margin: 0; padding: 0.55rem 0.8rem; border-left: 4px solid var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 10%, var(--surface)); font-size: 0.9rem; }
@media (max-width: 900px) { .cases, .volet--fige .cases { grid-template-columns: 1fr; } .signe { display: none; } }
</style>
