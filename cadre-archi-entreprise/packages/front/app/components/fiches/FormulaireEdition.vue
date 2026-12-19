<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { lireErreurApi } from '~/utils/actions'
import { champsEnEdition, commandeEdition, construireModification, racineDe, valeurInitiale, type ChampEdition } from '~/utils/edition'
import type { FicheVue } from '~/utils/fiches/types'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import ChoixPersonne from '~/components/socle/ChoixPersonne.vue'
import ChoixPersonnes from '~/components/socle/ChoixPersonnes.vue'
import { rubriquesInitiative } from '~/utils/edition-rubriques'
import { nomAffiche } from '~/utils/personnes'
import EditeurDescription from '~/components/socle/EditeurDescription.vue'
import ChampTags from '~/components/socle/ChampTags.vue'

/**
 * Modification sur place d'une fiche : les champs que le serveur annonce modifiables passent en saisie, tous les autres
 * (identifiant, statut, auteur, dates) restent en lecture. Le formulaire est généré depuis des descripteurs ; seul ce qui a
 * changé est envoyé. La validation qui fait foi est celle du serveur.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ enregistre: []; annule: []; calendrier: [] }>()
const { t, te } = useI18n()
const { date, nombre } = useFormat()
const api = useApiObjets()

const champs = computed(() => champsEnEdition(props.fiche.type, props.fiche.modifiable))
/** Initiative : quatre rubriques ; les autres types gardent la liste à plat (une rubrique sans titre). */
const rubriques = computed(() => (props.fiche.type === 'initiative' ? rubriquesInitiative(champs.value) : [{ cle: '', champs: champs.value }]))
/** Valeurs que Cadre calcule (taille, charge interne, accompagnement) : lues dans la fiche, jamais saisies ni recalculées ici. */
const CALCULES = ['taille', 'chargeInterneJh', 'accompagnementPct'] as const
const calcules = computed(() => (props.fiche.type === 'initiative' ? CALCULES.filter((c) => props.fiche.calcules?.[c] !== undefined).map((c) => ({ cle: c, valeur: c === 'taille' ? String(props.fiche.calcules?.[c]) : nombre(Number(props.fiche.calcules?.[c])) })) : []))
const { parametrage, charger: chargerParametrage } = useParametrage()
/** Options d'un choix : figées (`options`) ou paramétrées ; la valeur actuelle reste proposée même si elle n'est plus au paramétrage (code inconnu). */
const optionsDe = (c: ChampEdition): readonly string[] | undefined => {
  if (c.parametre === undefined) return c.options
  const codes = c.parametre === 'portefeuilles' ? parametrage.value.portefeuilles.map((p) => p.code) : parametrage.value.origines
  const actuelle = valeurInitiale(props.fiche.brut, c.cle, c.kind)
  return actuelle === '' || codes.includes(actuelle) ? codes : [...codes, actuelle]
}
const saisie = ref<Record<string, string>>(Object.fromEntries(champs.value.map((c) => [c.cle, valeurInitiale(props.fiche.brut, c.cle, c.kind)])))
/** Cycle de vie d'une application (choix A du porteur) : changé ici, plus dans l'en-tête ; le serveur dit lesquels sont atteignables (mêmes droits qu'avant). */
const optionsStatut = computed(() => (props.fiche.type === 'application' && (props.fiche.statutsAtteignables ?? []).length > 0 ? [props.fiche.statut, ...(props.fiche.statutsAtteignables ?? [])] : []))
const statutSaisi = ref(props.fiche.statut)
const statutChange = computed(() => optionsStatut.value.length > 0 && statutSaisi.value !== props.fiche.statut)
const erreurs = ref<Record<string, string>>({})
/** Saisie modifiée et non enregistrée : le navigateur prévient au rechargement, la navigation interne demande confirmation (rejeu 19/12, D2). */
const modifiee = computed(() => statutChange.value || champs.value.some((c) => (saisie.value[c.cle] ?? '') !== valeurInitiale(props.fiche.brut, c.cle, c.kind)))
const prevenirSiModifiee = (e: BeforeUnloadEvent): void => { if (modifiee.value && !envoi.value) { e.preventDefault(); e.returnValue = '' } }
onMounted(() => { window.addEventListener('beforeunload', prevenirSiModifiee) })
onBeforeUnmount(() => { window.removeEventListener('beforeunload', prevenirSiModifiee) })
onBeforeRouteLeave(() => (modifiee.value && !enregistre.value ? window.confirm(t('edition.modifs_non_enregistrees')) : true))
const enregistre = ref(false)
const message = ref('')
/** `auteur` et `date` seulement quand la détection par date les connaît (commandes dédiées) ; sinon message générique. */
const conflit = ref<{ auteur?: string; date?: string } | undefined>(undefined)
const envoi = ref(false)
const racine = ref<HTMLElement | null>(null)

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
  if (cle === 'creePar' || cle === 'modifiePar') return nomAffiche(props.fiche.noms, valeur)
  if (cle === 'statut') {
    if (te(`statut.${props.fiche.type}.${valeur}`)) return t(`statut.${props.fiche.type}.${valeur}`)
    return valeur
  }
  return valeur
}

onMounted(() => {
  void chargerParametrage()
  const premier = racine.value?.querySelector<HTMLElement>('input, select, textarea')
  premier?.focus()
})

const messageErreur = (e: unknown): { cle?: string; texte: string } => {
  const err = lireErreurApi(e)
  const champ = err.chemin === undefined ? undefined : champs.value.find((c) => err.chemin === c.cle || err.chemin?.startsWith(`${c.cle}.`) || err.chemin === racineDe(c))
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : err.manque !== undefined && te(`erreur.manque.${err.manque}`) ? `erreur.manque.${err.manque}` : `erreur.${err.code}`
  const libelleChamp = champ === undefined ? (err.chemin ?? '') : libelle(champ)
  return { ...(champ === undefined ? {} : { cle: champ.cle }), texte: te(cle) ? t(cle, { champ: libelleChamp }) : t('erreur.generique') }
}

const enregistrer = async (forcer = false): Promise<void> => {
  if (envoi.value) return
  message.value = ''
  conflit.value = undefined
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
    enregistre.value = true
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
          class="calendrier-ailleurs"
        >
          {{ t('edition.calendrier_ailleurs') }}
          <button
            type="button"
            class="lien-calendrier"
            @click="emit('calendrier')"
          >
            {{ t('edition.calendrier_ouvrir') }}
          </button>
        </p>
        <div
          v-for="c in r.champs"
          :key="c.cle"
          class="champ"
          :class="`champ--${nom(c.cle)}`"
        >
          <label :for="id(c)">{{ libelle(c) }}<span v-if="c.requis"> *</span></label>
          <p
            v-if="fiche.type === 'initiative' && te(`edition.aide_champ.${nom(c.cle)}`)"
            :id="`${id(c)}-indice`"
            class="aide"
          >
            {{ t(`edition.aide_champ.${nom(c.cle)}`) }}
          </p>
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
          <ChoixPersonne
            v-else-if="c.kind === 'personne'"
            :id="id(c)"
            :model-value="saisie[c.cle] ?? ''"
            :noms="fiche.noms"
            :invalide="Boolean(erreurs[c.cle])"
            :decrit="erreurs[c.cle] ? `${id(c)}-erreur` : undefined"
            @update:model-value="(v: string) => (saisie[c.cle] = v)"
          />
          <ChoixPersonnes
            v-else-if="c.kind === 'personnes'"
            :id="id(c)"
            :model-value="saisie[c.cle] ?? ''"
            :noms="fiche.noms"
            :invalide="Boolean(erreurs[c.cle])"
            :decrit="erreurs[c.cle] ? `${id(c)}-erreur` : undefined"
            @update:model-value="(v: string) => (saisie[c.cle] = v)"
          />
          <ChampTags
            v-else-if="c.kind === 'liste' && c.cle === 'tags'"
            :id="id(c)"
            :model-value="saisie[c.cle] ?? ''"
            :decrit="erreurs[c.cle] ? `${id(c)}-erreur` : undefined"
            @update:model-value="(v: string) => (saisie[c.cle] = v)"
          />
          <EditeurDescription
            v-else-if="c.kind === 'long' && c.cle === 'corps'"
            :id="id(c)"
            :model-value="saisie[c.cle] ?? ''"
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
            :min="c.kind === 'date' ? '1900-01-01' : undefined"
            :max="c.kind === 'date' ? '9999-12-31' : undefined"
            :inputmode="c.kind === 'nombre' ? 'decimal' : undefined"
            :maxlength="c.kind === 'texte' ? 200 : undefined"
            :placeholder="c.exemple"
            :aria-invalid="erreurs[c.cle] ? 'true' : undefined"
            :aria-describedby="erreurs[c.cle] ? `${id(c)}-erreur` : c.kind === 'liste' ? `${id(c)}-aide` : undefined"
          >
          <p
            v-if="c.kind === 'liste' && c.cle !== 'tags'"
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
        <template v-if="r.cle === 'cout' && fiche.type === 'initiative'">
          <p
            class="aide"
            data-testid="cout-budget"
          >
            {{ t('edition.cout_budget') }}
          </p>
          <p
            v-if="fiche.maturiteChiffrage != null"
            class="calcule"
            data-testid="maturite"
          >
            {{ t('edition.maturite') }} : <strong>{{ te(`edition.maturite_valeur.${fiche.maturiteChiffrage}`) ? t(`edition.maturite_valeur.${fiche.maturiteChiffrage}`) : fiche.maturiteChiffrage }}</strong>
            <span class="aide"> · {{ t('edition.aide_maturite') }}</span>
          </p>
          <p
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
        </template>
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
@media (max-width: 56.25rem) { .edition { grid-template-columns: minmax(0, 1fr); } }
.figes { display: grid; grid-template-columns: minmax(8rem, 12rem) 1fr; gap: 0.35rem 1.5rem; margin: 0; padding-bottom: 0.75rem; border-bottom: 1px solid var(--bordure); }
.figes dt { color: var(--texte-secondaire); }
.figes dd { margin: 0; color: var(--texte-secondaire); overflow-wrap: anywhere; }
.champ { display: grid; gap: 0.3rem; align-content: start; grid-column: span 6; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
.rubrique { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.rubrique > :not(.champ) { grid-column: 1 / -1; }
.champ--categorie, .champ--origine { grid-column: span 3; }
.champ--portefeuille, .champ--porteur, .champ--sponsor { grid-column: span 2; }
@media (max-width: 800px) { .champ { grid-column: 1 / -1 !important; } }
.rubrique { display: grid; gap: 0.75rem; margin: 0; padding: 0; border: 0; min-width: 0; }
@media (max-width: 56.25rem) { .rubrique { grid-template-columns: minmax(0, 1fr); } }
.rubrique--titree { padding: 1rem 1.25rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
legend { font-weight: 700; font-size: 1.0625rem; padding: 0 0.4rem; }
.calcule { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--couleur-accent) 8%, var(--surface)); font-size: 0.9rem; }
label { font-weight: 600; font-size: 0.9rem; }
input[type='text'], input[type='date'], select, textarea { font: inherit; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input[aria-invalid='true'], select[aria-invalid='true'], textarea[aria-invalid='true'] { border-color: var(--statut-ecart); }
.aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
.conflit { display: grid; gap: 0.5rem; padding: 0.75rem 1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
@media (max-width: 56.25rem) { .conflit { grid-template-columns: minmax(0, 1fr); } }
.conflit p { margin: 0; }
.boutons { display: flex; justify-content: flex-end; gap: 0.6rem; }
/* Téléphone : Annuler / Enregistrer restent collés en bas de l'écran pendant que le formulaire défile (comme les fenêtres de saisie). */
@media (max-width: 40rem) {
  .boutons { position: sticky; bottom: 0; z-index: 5; margin: 0 -0.5rem; padding: 0.75rem 0.5rem calc(0.75rem + env(safe-area-inset-bottom)); background: var(--surface); border-top: 1px solid var(--bordure); box-shadow: 0 -4px 12px rgb(0 0 0 / 0.06); }
  .boutons > button { flex: 1; }
}
button { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.55; cursor: not-allowed; }
.calendrier-ailleurs { margin: 0; color: var(--texte-secondaire); }
.lien-calendrier { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; text-decoration: underline; }
</style>
