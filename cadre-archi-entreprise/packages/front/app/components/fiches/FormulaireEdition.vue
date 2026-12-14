<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { lireErreurApi } from '~/utils/actions'
import { champsEnEdition, commandeEdition, construireModification, racineDe, valeurInitiale, type ChampEdition } from '~/utils/edition'
import type { FicheVue } from '~/utils/fiches/types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import { libelleTrimestre, resoudreCalendrier, rubriquesInitiative, CHAMPS_CALCULES_INITIATIVE, type ModeCalendrier } from '~/utils/edition-rubriques'
import { useApiParametrage } from '~/api/parametrage'

/**
 * Modification sur place d'une fiche : les champs que le serveur annonce modifiables passent en saisie, tous les autres
 * (identifiant, statut, auteur, dates) restent en lecture. Le formulaire est généré depuis des descripteurs ; seul ce qui a
 * changé est envoyé. La validation qui fait foi est celle du serveur.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ enregistre: []; annule: [] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApiObjets()

const champs = computed(() => champsEnEdition(props.fiche.type, props.fiche.modifiable))
/** Initiative : quatre rubriques ; les autres types gardent la liste à plat (une rubrique sans titre). */
const rubriques = computed(() => (props.fiche.type === 'initiative' ? rubriquesInitiative(champs.value) : [{ cle: '', champs: champs.value }]))
const calcules = computed(() => (props.fiche.type === 'initiative' ? CHAMPS_CALCULES_INITIATIVE.filter((c) => props.fiche.brut[c] !== undefined && props.fiche.brut[c] !== null).map((c) => ({ cle: c, valeur: String(props.fiche.brut[c]) })) : []))
/** Calendrier saisi par le début ou par la fin (J6) : calcul simulé, voir `resoudreCalendrier`. */
const mode = ref<ModeCalendrier>('debut')
const finSaisie = ref('')
const coutTrimestriel = ref<number | null>(null)
const calendrier = computed(() => resoudreCalendrier({ mode: mode.value, debut: saisie.value['dateSouhaitee'] ?? '', fin: finSaisie.value, duree: saisie.value['dureeTrimestres'] ?? '', build: saisie.value['valeur.cout.build'] ?? '', coutTrimestriel: coutTrimestriel.value }))
/** Coût trimestriel retenu pour passer du budget à une durée : moyenne des équipes du portefeuille de l'initiative, à défaut de toutes (SIMULÉ : « coût moyen paramétré »). */
const chargerCoutEquipe = async (): Promise<void> => {
  try {
    const groupes = (await useApiParametrage().lireEquipes()).groupes
    const coutsDe = (portefeuille: string | null | undefined): number[] => groupes.filter((g) => portefeuille === undefined || g.portefeuille === portefeuille).flatMap((g) => g.equipes).filter((e) => e.active && e.coutTrimestriel !== null).map((e) => e.coutTrimestriel as number)
    const propres = coutsDe(typeof props.fiche.brut['portefeuille'] === 'string' ? props.fiche.brut['portefeuille'] : null)
    const couts = propres.length > 0 ? propres : coutsDe(undefined)
    coutTrimestriel.value = couts.length === 0 ? null : couts.reduce((a, b) => a + b, 0) / couts.length
  } catch {
    coutTrimestriel.value = null
  }
}
const { parametrage, charger: chargerParametrage } = useParametrage()
/** Options d'un choix : figées (`options`) ou paramétrées ; la valeur actuelle reste proposée même si elle n'est plus au paramétrage (code inconnu). */
const optionsDe = (c: ChampEdition): readonly string[] | undefined => {
  if (c.parametre === undefined) return c.options
  const codes = c.parametre === 'portefeuilles' ? parametrage.value.portefeuilles.map((p) => p.code) : parametrage.value.origines
  const actuelle = valeurInitiale(props.fiche.brut, c.cle)
  return actuelle === '' || codes.includes(actuelle) ? codes : [...codes, actuelle]
}
const saisie = ref<Record<string, string>>(Object.fromEntries(champs.value.map((c) => [c.cle, valeurInitiale(props.fiche.brut, c.cle)])))
/** Cycle de vie d'une application (choix A du porteur) : changé ici, plus dans l'en-tête ; le serveur dit lesquels sont atteignables (mêmes droits qu'avant). */
const optionsStatut = computed(() => (props.fiche.type === 'application' && (props.fiche.statutsAtteignables ?? []).length > 0 ? [props.fiche.statut, ...(props.fiche.statutsAtteignables ?? [])] : []))
const statutSaisi = ref(props.fiche.statut)
const statutChange = computed(() => optionsStatut.value.length > 0 && statutSaisi.value !== props.fiche.statut)
const erreurs = ref<Record<string, string>>({})
const message = ref('')
/** `auteur` et `date` seulement quand la détection par date les connaît (commandes dédiées) ; sinon message générique. */
const conflit = ref<{ auteur?: string; date?: string } | undefined>(undefined)
const envoi = ref(false)
const racine = ref<HTMLElement | null>(null)

/** Début souhaité : liste de trimestres (de l'an dernier à dans cinq ans), la valeur actuelle y reste toujours. */
const trimestres = computed(() => {
  const an = new Date().getFullYear()
  const liste = Array.from({ length: 7 * 4 }, (_, i) => `${an - 1 + Math.floor(i / 4)}-T${(i % 4) + 1}`)
  const actuelle = saisie.value['dateSouhaitee'] ?? ''
  return actuelle !== '' && !liste.includes(actuelle) ? [actuelle, ...liste] : liste
})
/** Montants : « 450 000 € » hors saisie, chiffres bruts pendant la saisie. */
const MONTANTS = ['valeur.cout.build', 'valeur.cout.runAnnuel']
const montantEnSaisie = ref('')
const montantAffiche = (cle: string): string => {
  const brut = saisie.value[cle] ?? ''
  if (montantEnSaisie.value === cle || brut === '' || Number.isNaN(Number(brut))) return brut
  return `${Number(brut).toLocaleString('fr-FR').replaceAll(/\s/g, '\u00a0')}\u00a0€`
}
const nom = (cle: string): string => cle.replaceAll('.', '_')
const id = (c: ChampEdition): string => `e-${nom(c.cle)}`
const libelle = (c: ChampEdition): string => {
  if (te(`edition.champ.${nom(c.cle)}`)) return t(`edition.champ.${nom(c.cle)}`)
  return te(`fiche.champ.${c.cle}`) ? t(`fiche.champ.${c.cle}`) : c.cle
}
const option = (espace: string, code: string): string => {
  if (espace === 'portefeuille') return parametrage.value.portefeuilles.find((p) => p.code === code)?.libelle ?? code
  if (espace === 'origine' && te(`code.origine.${code}`)) return t(`code.origine.${code}`)
  return te(`choix.${espace}.${code}`) ? t(`choix.${espace}.${code}`) : code
}
const figes = computed(() => (['id', 'statut', 'creePar', 'creeLe', 'modifiePar', 'modifieLe'] as const).map((cle) => ({ cle, valeur: String(props.fiche.brut[cle] ?? '') })).filter((f) => f.valeur !== ''))
const affichageFige = (cle: string, valeur: string): string => {
  if (cle === 'creeLe' || cle === 'modifieLe') return date(valeur)
  if (cle === 'statut') {
    if (te(`statut.${props.fiche.type}.${valeur}`)) return t(`statut.${props.fiche.type}.${valeur}`)
    return valeur
  }
  return valeur
}

onMounted(() => {
  void chargerParametrage()
  if (props.fiche.type === 'initiative') void chargerCoutEquipe()
  const premier = racine.value?.querySelector<HTMLElement>('input, select, textarea')
  premier?.focus()
})

const messageErreur = (e: unknown): { cle?: string; texte: string } => {
  const err = lireErreurApi(e)
  const champ = err.chemin === undefined ? undefined : champs.value.find((c) => err.chemin === c.cle || err.chemin?.startsWith(`${c.cle}.`) || err.chemin === racineDe(c))
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  const libelleChamp = champ === undefined ? (err.chemin ?? '') : libelle(champ)
  return { ...(champ === undefined ? {} : { cle: champ.cle }), texte: te(cle) ? t(cle, { champ: libelleChamp }) : t('erreur.generique') }
}

const enregistrer = async (forcer = false): Promise<void> => {
  if (envoi.value) return
  message.value = ''
  conflit.value = undefined
  // Calendrier saisi par la fin : le début se déduit, sinon la saisie est refusée en disant ce qui manque (J6).
  if (props.fiche.type === 'initiative' && mode.value === 'fin') {
    const c = calendrier.value
    if (c.manque !== null || c.duree === null) {
      message.value = t(`edition.calendrier_manque.${c.manque ?? 'duree'}`)
      return
    }
    saisie.value['dateSouhaitee'] = c.debut
    saisie.value['dureeTrimestres'] = String(c.duree)
  }
  // Devise fixée à l'euro (UX-E20, I5) : plus saisie ; si un coût est renseigné sans devise, elle part en EUR.
  if (props.fiche.type === 'initiative' && ((saisie.value['valeur.cout.build'] ?? '') !== '' || (saisie.value['valeur.cout.runAnnuel'] ?? '') !== '') && (saisie.value['valeur.cout.devise'] ?? '') === '') saisie.value['valeur.cout.devise'] = 'EUR'
  const { corps, erreurs: erreursLocales, vide } = construireModification(props.fiche.type, champs.value, saisie.value, props.fiche.brut, forcer ? null : props.fiche.empreinte)
  erreurs.value = Object.fromEntries(erreursLocales.map((e) => [e.cle, t(`edition.erreur.${e.code}`)]))
  if (erreursLocales.length > 0) {
    // Le focus va au premier champ en erreur : l'utilisateur de clavier ou de lecteur d'écran n'a pas à le chercher.
    await nextTick()
    racine.value?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
    return
  }
  if (vide && !statutChange.value) {
    message.value = t('edition.aucune_modification')
    return
  }
  envoi.value = true
  try {
    // modifierObjet : le serveur compare l'empreinte du contenu (exacte). Les commandes dédiées (règle, application) n'en ont pas :
    // on compare la date et l'auteur de dernière modification (au jour près), au mieux.
    if (!forcer && commandeEdition(props.fiche.type).aplati) {
      const frais = (await api.lireFiche({ id: props.fiche.id })).objet
      if (frais['modifieLe'] !== props.fiche.brut['modifieLe'] || frais['modifiePar'] !== props.fiche.brut['modifiePar']) {
        conflit.value = { auteur: String(frais['modifiePar'] ?? ''), date: date(String(frais['modifieLe'] ?? '')) }
        return
      }
    }
    if (!vide) await api.executerCommande(commandeEdition(props.fiche.type).commande, corps)
    if (statutChange.value) await api.changerStatut({ id: props.fiche.id, vers: statutSaisi.value })
    emit('enregistre')
  } catch (e) {
    if (lireErreurApi(e).code === 'conflit_modification') {
      conflit.value = {}
      return
    }
    const m = messageErreur(e)
    if (m.cle === undefined) message.value = m.texte
    else erreurs.value = { [m.cle]: m.texte }
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Carte :titre="t('edition.titre')">
    <form
      ref="racine"
      class="edition"
      novalidate
      @submit.prevent="enregistrer(false)"
    >
      <dl
        v-if="fiche.type !== 'initiative'"
        class="figes"
      >
        <template
          v-for="f in figes"
          :key="f.cle"
        >
          <dt>{{ f.cle === 'statut' && optionsStatut.length > 0 ? t('fiche.champ.cycle_vie') : t(`edition.fige.${f.cle}`) }}</dt>
          <dd
            v-if="f.cle === 'statut' && optionsStatut.length > 0"
            data-testid="cycle-vie"
          >
            <select
              v-model="statutSaisi"
              :aria-label="t('fiche.champ.cycle_vie')"
            >
              <option
                v-for="o in optionsStatut"
                :key="o"
                :value="o"
              >
                {{ affichageFige('statut', o) }}
              </option>
            </select>
          </dd>
          <dd
            v-else
            :title="t('edition.non_modifiable')"
          >
            {{ affichageFige(f.cle, f.valeur) }}
          </dd>
        </template>
      </dl>

      <component
        :is="r.cle === '' ? 'div' : 'fieldset'"
        v-for="r in rubriques"
        :key="r.cle"
        class="rubrique"
        :class="{ 'rubrique--titree': r.cle !== '' }"
        :data-testid="r.cle === '' ? undefined : `rubrique-${r.cle}`"
      >
        <legend v-if="r.cle !== ''">
          {{ t(`edition.rubrique.${r.cle}`) }}
        </legend>
        <p
          v-if="r.cle === 'calendrier'"
          class="aide"
        >
          {{ t('edition.calendrier_aide') }}
        </p>
        <div
          v-if="r.cle === 'calendrier'"
          class="mode"
          role="radiogroup"
          :aria-label="t('edition.mode.etiquette')"
        >
          <label><input
            v-model="mode"
            type="radio"
            value="debut"
            data-testid="mode-debut"
          > {{ t('edition.mode.debut') }}</label>
          <label><input
            v-model="mode"
            type="radio"
            value="fin"
            data-testid="mode-fin"
          > {{ t('edition.mode.fin') }}</label>
        </div>
        <div
          v-if="r.cle === 'calendrier' && mode === 'fin'"
          class="champ"
        >
          <label for="e-fin-souhaitee">{{ t('edition.fin_souhaitee') }}</label>
          <input
            id="e-fin-souhaitee"
            v-model="finSaisie"
            type="text"
            :placeholder="t('edition.exemple_fin')"
          >
        </div>
        <div
          v-for="c in r.champs.filter((x) => !(mode === 'fin' && x.cle === 'dateSouhaitee'))"
          :key="c.cle"
          class="champ"
          :class="`champ--${nom(c.cle)}`"
        >
          <label :for="id(c)">{{ libelle(c) }}<span v-if="c.requis"> *</span></label>
          <select
            v-if="c.kind === 'choix' && optionsDe(c) && c.espace"
            :id="id(c)"
            v-model="saisie[c.cle]"
            :aria-invalid="erreurs[c.cle] ? 'true' : undefined"
            :aria-describedby="erreurs[c.cle] ? `${id(c)}-erreur` : undefined"
          >
            <option
              v-if="c.nullable"
              value=""
            >
              {{ t('edition.choisir') }}
            </option>
            <option
              v-for="o in optionsDe(c)"
              :key="o"
              :value="o"
            >
              {{ option(c.espace, o) }}
            </option>
          </select>
          <select
            v-else-if="c.cle === 'dateSouhaitee' && fiche.type === 'initiative'"
            :id="id(c)"
            v-model="saisie[c.cle]"
          >
            <option value="">
              {{ t('edition.choisir') }}
            </option>
            <option
              v-for="q in trimestres"
              :key="q"
              :value="q"
            >
              {{ libelleTrimestre(q) }}
            </option>
          </select>
          <input
            v-else-if="MONTANTS.includes(c.cle)"
            :id="id(c)"
            :value="montantAffiche(c.cle)"
            type="text"
            inputmode="numeric"
            @focus="montantEnSaisie = c.cle"
            @blur="montantEnSaisie = ''"
            @input="saisie[c.cle] = ($event.target as HTMLInputElement).value.replaceAll(/[^\d]/g, '')"
          >
          <ChoixPersonne
            v-else-if="c.kind === 'personne'"
            :id="id(c)"
            :model-value="saisie[c.cle] ?? ''"
            :noms="fiche.noms"
            :invalide="Boolean(erreurs[c.cle])"
            :decrit="erreurs[c.cle] ? `${id(c)}-erreur` : undefined"
            @update:model-value="(v: string) => (saisie[c.cle] = v)"
          />
          <textarea
            v-else-if="c.kind === 'long'"
            :id="id(c)"
            v-model="saisie[c.cle]"
            :rows="c.cle === 'corps' ? 10 : 4"
            :aria-invalid="erreurs[c.cle] ? 'true' : undefined"
            :aria-describedby="erreurs[c.cle] ? `${id(c)}-erreur` : undefined"
          />
          <input
            v-else
            :id="id(c)"
            v-model="saisie[c.cle]"
            :type="c.kind === 'date' ? 'date' : 'text'"
            :inputmode="c.kind === 'nombre' ? 'decimal' : undefined"
            :placeholder="c.exemple"
            :aria-invalid="erreurs[c.cle] ? 'true' : undefined"
            :aria-describedby="erreurs[c.cle] ? `${id(c)}-erreur` : c.kind === 'liste' ? `${id(c)}-aide` : undefined"
          >
          <p
            v-if="c.cle === 'confiance'"
            class="aide"
          >
            {{ t('edition.aide_confiance') }}
          </p>
          <p
            v-if="c.kind === 'liste'"
            :id="`${id(c)}-aide`"
            class="aide"
          >
            {{ t('edition.aide_liste') }}
          </p>
          <p
            v-if="erreurs[c.cle]"
            :id="`${id(c)}-erreur`"
            class="erreur"
          >
            {{ erreurs[c.cle] }}
          </p>
        </div>
        <p
          v-if="r.cle === 'calendrier'"
          class="calcule"
          data-testid="fin-calculee"
        >
          <template v-if="mode === 'debut'">
            {{ t('edition.fin') }} :
            <strong>{{ calendrier.fin === '' ? '—' : libelleTrimestre(calendrier.fin) }}</strong>
            <span v-if="calendrier.fin !== ''"> · {{ t('edition.calculee') }}</span>
          </template>
          <template v-else>
            {{ t('edition.debut_calcule') }} :
            <strong>{{ calendrier.debut === '' ? '—' : libelleTrimestre(calendrier.debut) }}</strong>
            <span v-if="calendrier.origineDuree === 'budget'"> · {{ t('edition.duree_budget', { n: calendrier.duree ?? 0 }) }}</span>
            <span v-if="calendrier.manque !== null"> · {{ t(`edition.calendrier_manque.${calendrier.manque}`) }}</span>
          </template>
        </p>
        <p
          v-if="r.cle === 'cout' && fiche.type === 'initiative'"
          class="calcule"
          data-testid="calcule-par-cadre"
        >
          {{ t('edition.calcule_par_cadre') }}
          <span
            v-for="(x, i) in calcules"
            :key="x.cle"
          ><template v-if="i > 0"> · </template> {{ t(`edition.calcule.${x.cle}`) }} <strong>{{ x.valeur }}</strong></span>
          <span v-if="calcules.length === 0"> {{ t('edition.calcule_vide') }}</span>
        </p>
      </component>

      <MessageErreur
        :message="message"
      />
      <div
        v-if="conflit"
        class="conflit"
        role="alert"
      >
        <p>{{ conflit.auteur ? t('edition.conflit', { auteur: conflit.auteur, date: conflit.date ?? '' }) : t('edition.conflit_generique') }}</p>
        <button
          type="button"
          class="secondaire"
          :disabled="envoi"
          @click="enregistrer(true)"
        >
          {{ t('edition.enregistrer_quand_meme') }}
        </button>
      </div>
      <div class="boutons">
        <button
          type="button"
          class="secondaire"
          @click="emit('annule')"
        >
          {{ t('edition.annuler') }}
        </button>
        <button
          type="submit"
          :disabled="envoi"
        >
          {{ envoi ? t('edition.envoi') : t('edition.enregistrer') }}
        </button>
      </div>
    </form>
  </Carte>
</template>

<style scoped>
.edition { display: grid; gap: 1rem; }
.figes { display: grid; grid-template-columns: minmax(8rem, 12rem) 1fr; gap: 0.35rem 1.5rem; margin: 0; padding-bottom: 0.75rem; border-bottom: 1px solid var(--bordure); }
.figes dt { color: var(--texte-secondaire); }
.figes dd { margin: 0; color: var(--texte-secondaire); overflow-wrap: anywhere; }
.champ { display: grid; gap: 0.3rem; align-content: start; grid-column: span 6; }
.rubrique { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.rubrique > :not(.champ) { grid-column: 1 / -1; }
.champ--categorie, .champ--origine { grid-column: span 3; }
.champ--portefeuille, .champ--porteur, .champ--sponsor, .champ--dateSouhaitee, .champ--dureeTrimestres, .champ--valeur_cout_build, .champ--valeur_cout_runAnnuel, .champ--confiance { grid-column: span 2; }
@media (max-width: 800px) { .champ { grid-column: 1 / -1 !important; } }
.rubrique { display: grid; gap: 0.75rem; margin: 0; padding: 0; border: 0; min-width: 0; }
.rubrique--titree { padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
legend { font-weight: 700; font-size: 1.0625rem; padding: 0 0.4rem; }
.mode { display: flex; gap: 1.25rem; }
.mode label { font-weight: 400; }
.calcule { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); font-size: 0.9rem; }
label { font-weight: 600; font-size: 0.9rem; }
input[type='text'], input[type='date'], select, textarea { font: inherit; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[aria-invalid='true'], select[aria-invalid='true'], textarea[aria-invalid='true'] { border-color: var(--statut-ecart); }
.aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
.conflit { display: grid; gap: 0.5rem; padding: 0.75rem 1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
.conflit p { margin: 0; }
.boutons { display: flex; justify-content: flex-end; gap: 0.6rem; }
button { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
