<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { trimestresDesAnnees } from '~/utils/trimestres'
import { DELAI_APERCU_EQUIPES, type EquipeApi } from '~/utils/equipes'
import type { EnveloppeEquipe } from '~/api/parametrage'
import { useFormatBudget } from '~/composables/useFormatBudget'
import ChampsTjm from './ChampsTjm.vue'
import { useLectureTjm } from '~/composables/useLectureTjm'
import { heriteDuPortefeuille, NATURES_TJM, texteTjm, tjmDeSaisie } from '~/utils/tjm'

/**
 * Fenêtre de création ou de modification d'une équipe (architecte). Sans `equipe`, elle crée (le code est dérivé du nom par le serveur) ; avec, elle
 * modifie le nom, le portefeuille, le nombre de personnes et l'état actif. Le serveur valide (nom unique, portefeuille connu, entier positif) : la
 * fenêtre ne fait que présenter et envoyer. Elle annonce `fait` (avec le libellé et le mode) puis `ferme`.
 */
const props = defineProps<{ equipe?: EquipeApi | undefined; portefeuille?: string | null | undefined; portefeuilles: readonly { code: string; libelle: string }[] }>()
const emit = defineEmits<{ fait: [resultat: { libelle: string; modifie: boolean }]; ferme: [] }>()
const { t } = useI18n()
const api = useApiParametrage()
const modification = props.equipe !== undefined
const libelle = ref(props.equipe?.libelle ?? '')
const portefeuille = ref(props.equipe?.portefeuille ?? props.portefeuille ?? '')
const { formaterMontantK } = useFormatBudget()
// Enveloppe de coût facultative : effectifs et coûts annuels globaux (saisis et stockés en euros) ; vide = non renseigné.
const texteEuros = (euros: number | null | undefined): string => (euros === null || euros === undefined ? '' : String(euros))
/** Coût saisi en euros : entier, ou avec deux décimales au plus (arrondi à l'euro à l'envoi). */
const COUT_VALIDE = /^\d{1,10}([.,]\d{1,2})?$/
const internes = ref(props.equipe?.internes == null ? '' : String(props.equipe.internes))
const coutInternes = ref(texteEuros(props.equipe?.coutInternes))
const externes = ref(props.equipe?.externes == null ? '' : String(props.equipe.externes))
const coutExternes = ref(texteEuros(props.equipe?.coutExternes))
const debut = ref(props.equipe?.debut ?? '')
// TJM (UX-E34) : valeurs propres lues avec l'équipe ; l'héritage (portefeuille choisi, puis global) et le droit de saisie viennent du serveur (`GET /daily-rates`).
const { api: apiTjm, lecture: lectureTjm, charger: chargerTjm } = useLectureTjm()
onMounted(chargerTjm)
const tjmInterne = ref(texteTjm(props.equipe?.tjmInterne))
const tjmExterne = ref(texteTjm(props.equipe?.tjmExterne))
const tjmModifiable = computed(() => lectureTjm.value?.modifiable === true)
const tjmHerite = computed(() => heriteDuPortefeuille(lectureTjm.value, portefeuille.value === '' ? null : portefeuille.value))
const nomEquipe = computed(() => (libelle.value.trim() === '' ? t('tjm.equipe.sans_nom') : libelle.value.trim()))
const nomPortefeuille = computed(() => props.portefeuilles.find((p) => p.code === portefeuille.value)?.libelle ?? portefeuille.value)
/** Une ligne par TJM sans valeur propre : la valeur héritée et le niveau dont elle vient, tels que le serveur les a résolus. */
const lignesHerite = computed(() => {
  const h = tjmHerite.value
  if (h === undefined) return []
  return NATURES_TJM.flatMap((nature) => {
    const propre = nature === 'interne' ? tjmInterne.value : tjmExterne.value
    if (propre.trim() !== '') return []
    const r = h[nature]
    const nat = t(`tjm.${nature}`)
    if (r === null) return [{ nature, texte: t('tjm.equipe.herite_aucun', { nature: nat }) }]
    const origine = r.origine === 'portefeuille' ? t('tjm.equipe.herite_portefeuille', { nom: nomPortefeuille.value }) : t(`tjm.equipe.herite_${r.origine}`)
    return [{ nature, texte: t('tjm.equipe.herite_ligne', { nature: nat, origine, valeur: r.valeur }) }]
  })
})
/** Code de l'équipe créée dont le TJM a été refusé : le nouvel envoi la modifie au lieu de la recréer. */
const codeCree = ref<string | null>(null)
const fin = ref(props.equipe?.fin ?? '')
const annee = Number((props.equipe?.debut ?? props.equipe?.fin ?? '2027').slice(0, 4))
const trimestres = trimestresDesAnnees([annee - 1, annee, annee + 1, annee + 2])
const personnes = ref(props.equipe === undefined ? '0' : String(props.equipe.personnes))
const active = ref(props.equipe?.active ?? true)
// Coût facial trimestriel calculé par le serveur à la frappe (`GET /equipes/apercu-cout`, rien n'est stocké ; la dernière réponse gagne) : le front ne
// fait que relire les montants saisis pour les rappeler sous le total.
const saisieValide = (v: string): boolean => v.trim() !== '' && COUT_VALIDE.test(v.trim())
const enEuros = (x: string): number | null => (saisieValide(x) ? Math.round(Number(x.trim().replace(',', '.'))) : null)
const facial = ref<number | null>(null)
let demande = ''
let minuteur: ReturnType<typeof setTimeout> | undefined
const demanderCout = async (requete: string): Promise<void> => {
  demande = requete
  try {
    const r = await api.lireApercuCoutEquipe({ requete })
    if (requete === demande) facial.value = r.coutTrimestriel
  } catch {
    if (requete === demande) facial.value = null
  }
}
watch([coutInternes, coutExternes], ([i, e]) => {
  const ci = enEuros(i)
  const ce = enEuros(e)
  if (minuteur !== undefined) clearTimeout(minuteur)
  if (ci === null && ce === null) {
    demande = ''
    facial.value = null
    return
  }
  const parametres = new URLSearchParams({ ...(ci === null ? {} : { coutInternes: String(ci) }), ...(ce === null ? {} : { coutExternes: String(ce) }) })
  minuteur = setTimeout(() => void demanderCout(parametres.toString()), DELAI_APERCU_EQUIPES)
}, { immediate: true })
onBeforeUnmount(() => { if (minuteur !== undefined) clearTimeout(minuteur) })
const apercuCout = computed(() => (facial.value === null ? null : { internes: enEuros(coutInternes.value) ?? 0, externes: enEuros(coutExternes.value) ?? 0, facial: facial.value }))
const { envoi, erreur, executer } = useEnvoi()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)

const valider = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  if (libelle.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  if (!/^\d{1,4}$/.test(personnes.value.trim())) {
    erreur.value = t('erreur.validation', { champ: t('equipes.fenetre.personnes') })
    return
  }
  const champsNombre = [[internes.value, 'internes'], [externes.value, 'externes']] as const
  const champsCout = [[coutInternes.value, 'cout_internes'], [coutExternes.value, 'cout_externes']] as const
  const mauvais = champsNombre.find(([v]) => v.trim() !== '' && !/^\d{1,4}$/.test(v.trim())) ?? champsCout.find(([v]) => v.trim() !== '' && !COUT_VALIDE.test(v.trim()))
  if (mauvais !== undefined) {
    erreur.value = t('erreur.validation', { champ: t(`equipes.fenetre.${mauvais[1]}`) })
    return
  }
  // Un champ vide s'envoie `null` en modification (efface) et s'omet en création : le serveur garde « non renseigné » sans le deviner.
  /** À la création, un champ non renseigné est omis. */
  const renseignes = (e: EnveloppeEquipe): Partial<{ [C in keyof EnveloppeEquipe]: NonNullable<EnveloppeEquipe[C]> }> => ({
    ...(e.internes === null ? {} : { internes: e.internes }), ...(e.coutInternes === null ? {} : { coutInternes: e.coutInternes }),
    ...(e.externes === null ? {} : { externes: e.externes }), ...(e.coutExternes === null ? {} : { coutExternes: e.coutExternes }),
    ...(e.debut === null ? {} : { debut: e.debut }), ...(e.fin === null ? {} : { fin: e.fin }),
  })
  const nombre = (v: string): number | null => (v.trim() === '' ? null : Number(v.trim()))
  const euros = (v: string): number | null => (v.trim() === '' ? null : Math.round(Number(v.trim().replace(',', '.'))))
  const ti = tjmDeSaisie(tjmInterne.value)
  const te = tjmDeSaisie(tjmExterne.value)
  if (tjmModifiable.value && (ti === undefined || te === undefined)) {
    erreur.value = t('tjm.erreur')
    return
  }
  const fait = await executer(async () => {
    const commun = { libelle: libelle.value.trim(), portefeuille: portefeuille.value === '' ? null : portefeuille.value, personnes: Number(personnes.value.trim()) }
    const enveloppe: EnveloppeEquipe = { internes: nombre(internes.value), coutInternes: euros(coutInternes.value), externes: nombre(externes.value), coutExternes: euros(coutExternes.value), debut: debut.value === '' ? null : debut.value, fin: fin.value === '' ? null : fin.value }
    let code = props.equipe?.code ?? codeCree.value
    if (code === null) {
      // Création : le serveur crée l'équipe et rend son code ; le TJM s'écrit ensuite par ce code.
      code = (await api.creerEquipe({ ...commun, ...renseignes(enveloppe) })).code
      codeCree.value = code
    } else await api.modifierEquipe({ code, ...commun, ...enveloppe, active: active.value })
    if (tjmModifiable.value && ti !== undefined && te !== undefined) {
      const avant = { interne: props.equipe?.tjmInterne ?? null, externe: props.equipe?.tjmExterne ?? null }
      if (ti !== avant.interne || te !== avant.externe) await apiTjm.definirTjmEquipe({ code, interne: ti, externe: te })
    }
    emit('fait', { libelle: commun.libelle, modifie: modification })
  })
  if (fait) dialogue.value?.fermer()
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="modification ? t('equipes.fenetre.titre_modification', { nom: props.equipe?.libelle ?? '' }) : t('equipes.fenetre.titre_creation')"
    variante="simple"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <div class="champ">
      <label for="eq-portefeuille">{{ t('equipes.fenetre.portefeuille') }}</label>
      <select
        id="eq-portefeuille"
        v-model="portefeuille"
      >
        <option value="">
          {{ t('equipes.fenetre.transverse') }}
        </option>
        <option
          v-for="p in portefeuilles"
          :key="p.code"
          :value="p.code"
        >
          {{ p.libelle }}
        </option>
      </select>
    </div>
    <div class="deux">
      <div class="champ">
        <label for="eq-libelle">{{ t('equipes.fenetre.libelle') }}</label>
        <input
          id="eq-libelle"
          v-model="libelle"
          type="text"
          maxlength="120"
          autofocus
        >
      </div>
      <div class="champ">
        <label for="eq-personnes">{{ t('equipes.fenetre.personnes') }}</label>
        <input
          id="eq-personnes"
          v-model="personnes"
          type="text"
          inputmode="numeric"
        >
      </div>
    </div>
    <fieldset class="bloc">
      <legend>{{ t('equipes.fenetre.enveloppe') }} <span class="facultative">{{ t('equipes.fenetre.facultative') }}</span></legend>
      <p class="aide">
        {{ t('equipes.fenetre.enveloppe_aide') }}
      </p>
      <div class="deux">
        <div class="champ">
          <label for="eq-internes">{{ t('equipes.fenetre.internes') }}</label>
          <input
            id="eq-internes"
            v-model="internes"
            type="text"
            inputmode="numeric"
          >
        </div>
        <div class="champ">
          <label for="eq-cout-internes">{{ t('equipes.fenetre.cout_internes') }}</label>
          <input
            id="eq-cout-internes"
            v-model="coutInternes"
            type="text"
            inputmode="decimal"
          >
        </div>
        <div class="champ">
          <label for="eq-externes">{{ t('equipes.fenetre.externes') }}</label>
          <input
            id="eq-externes"
            v-model="externes"
            type="text"
            inputmode="numeric"
          >
        </div>
        <div class="champ">
          <label for="eq-cout-externes">{{ t('equipes.fenetre.cout_externes') }}</label>
          <input
            id="eq-cout-externes"
            v-model="coutExternes"
            type="text"
            inputmode="decimal"
          >
        </div>
      </div>
      <p
        class="calcule"
        :class="{ vide: apercuCout === null }"
        data-testid="cout-trimestriel"
      >
        <strong>{{ t('equipes.fenetre.cout_trimestriel') }} : {{ apercuCout === null ? t('socle.cellule.vide') : formaterMontantK(apercuCout.facial) }}</strong>
        <span class="aide">{{ apercuCout === null ? t('equipes.fenetre.cout_trimestriel_aide') : t('equipes.fenetre.cout_trimestriel_calcul', { internes: formaterMontantK(apercuCout.internes), externes: formaterMontantK(apercuCout.externes) }) }}</span>
      </p>
    </fieldset>
    <fieldset class="bloc">
      <legend>{{ t('equipes.fenetre.periode') }} <span class="facultative">{{ t('equipes.fenetre.facultative') }}</span></legend>
      <div class="deux">
        <div class="champ">
          <label for="eq-debut">{{ t('equipes.fenetre.debut') }}</label>
          <select
            id="eq-debut"
            v-model="debut"
          >
            <option value="">
              {{ t('equipes.fenetre.sans_debut') }}
            </option>
            <option
              v-for="q in trimestres"
              :key="q"
              :value="q"
            >
              {{ q.split('-').toReversed().join(' ') }}
            </option>
          </select>
        </div>
        <div class="champ">
          <label for="eq-fin">{{ t('equipes.fenetre.fin') }}</label>
          <select
            id="eq-fin"
            v-model="fin"
          >
            <option value="">
              {{ t('equipes.fenetre.sans_fin') }}
            </option>
            <option
              v-for="q in trimestres"
              :key="q"
              :value="q"
            >
              {{ q.split('-').toReversed().join(' ') }}
            </option>
          </select>
        </div>
      </div>
      <p class="aide">
        {{ t('equipes.fenetre.periode_aide') }}
      </p>
    </fieldset>
    <fieldset
      v-if="tjmModifiable"
      class="bloc-tjm"
    >
      <legend>{{ t('tjm.equipe.titre') }}</legend>
      <p class="aide">
        {{ t('tjm.equipe.aide') }}
      </p>
      <p
        class="rappel"
        data-testid="rappel-tjm"
      >
        <strong>{{ t('tjm.equipe.rappel_equipe', { nom: nomEquipe }) }}</strong>
        <span
          v-for="l in lignesHerite"
          :key="l.nature"
          :data-testid="`herite-${l.nature}`"
        >{{ l.texte }}</span>
      </p>
      <ChampsTjm
        v-model:interne="tjmInterne"
        v-model:externe="tjmExterne"
        :herite="tjmHerite"
        id-prefixe="eq-tjm"
      />
      <p class="aide">
        <NuxtLink
          v-if="portefeuille !== ''"
          :to="{ path: '/portefeuilles' }"
          data-testid="lien-tjm-portefeuille"
        >
          {{ t('tjm.equipe.lien_portefeuille_nom', { nom: portefeuilles.find((p) => p.code === portefeuille)?.libelle ?? portefeuille }) }}
        </NuxtLink>
        ·
        <NuxtLink
          :to="{ path: '/parametrage' }"
          data-testid="lien-tjm-global"
        >
          {{ t('tjm.equipe.lien_global') }}
        </NuxtLink>
      </p>
    </fieldset>
    <div
      v-if="modification"
      class="champ case"
    >
      <label for="eq-active">
        <input
          id="eq-active"
          v-model="active"
          type="checkbox"
        >
        {{ t('equipes.fenetre.active') }}
      </label>
      <span class="aide">{{ t('equipes.fenetre.active_aide') }}</span>
    </div>
    <MessageErreur :message="erreur" />
    <template #pied>
      <PiedDialogue
        :valider="envoi ? t('equipes.fenetre.en_cours') : (modification ? t('equipes.fenetre.enregistrer') : t('equipes.fenetre.creer'))"
        :envoi="envoi"
        @annule="dialogue?.fermer()"
      />
    </template>
  </Dialogue>
</template>

<style scoped>
.bloc-tjm { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.6rem 0.8rem; margin: 0 0 0.9rem; }
.bloc-tjm legend { font-weight: 600; font-size: 0.9rem; }
.rappel { display: grid; gap: 0.15rem; margin: 0 0 0.6rem; font-size: 0.875rem; }
.rappel span { color: var(--texte-secondaire); }
.champ { display: grid; gap: 0.3rem; margin-bottom: 0.9rem; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
label { font-weight: 600; font-size: 0.9rem; }
input, select { font: inherit; min-width: 0; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
.bloc { margin: 0 0 0.9rem; padding: 0.4rem 0.9rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.bloc legend { padding: 0 0.4rem; font-weight: 600; font-size: 0.9rem; }
.facultative { margin-left: 0.3rem; padding: 0 0.45rem; font-weight: 500; font-size: 0.75rem; color: var(--texte-secondaire); background: var(--surface-douce); border-radius: 99px; }
.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 0 0.9rem; }
.calcule { display: grid; gap: 0.15rem; margin: 0.2rem 0 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-conforme) 12%, var(--surface)); }
@media (max-width: 56.25rem) { .calcule { grid-template-columns: minmax(0, 1fr); } }
.calcule strong { font-size: 1.1rem; }
.calcule.vide { background: var(--surface-douce); }
.case label { display: flex; gap: 0.5rem; align-items: center; }
.case input { padding: 0; }
.aide { color: var(--texte-secondaire); font-size: 0.8125rem; }
</style>
