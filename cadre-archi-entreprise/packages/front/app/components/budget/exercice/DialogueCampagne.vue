<script setup lang="ts">
import { useApiBudget } from '~/api/budget'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { DEBUTS, estTypeOuverture, parametresOuverture, periodeDuChoix, requeteApercu, TYPES_OUVERTURE, type ApercuOuvertureApi, type TypeOuverture } from '~/utils/exercice-campagnes'

/**
 * Fenêtre « Créer une campagne » (PNG 02) : trois champs, nature, période et portefeuilles concernés, et la même fenêtre pour le stylo. À la création, l'aperçu du serveur
 * (`GET .../apercu-ouverture`) pré-coche les portefeuilles et dit si la campagne est déjà ouverte, puis la commande `ouvrirCampagne` crée. Au stylo (`modification`),
 * la commande `modifierCampagne` change la nature, la période et les portefeuilles ; le serveur valide (campagne en cours, retenues, chevauchement) et rend le nouvel identifiant.
 */
const props = defineProps<{
  exercice: string
  annee: number
  empreinte: string | undefined
  portefeuilles: readonly string[]
  libelle: (code: string) => string
  initial: { type: TypeOuverture; debut: number }
  /** Stylo : la campagne modifiée et ses réglages actuels. */
  modification?: { campagne: string; type: TypeOuverture; debut: number; portefeuilles: readonly string[] } | undefined
}>()
const emit = defineEmits<{ ferme: []; ouverte: [campagne: string]; modifiee: [campagne: string] }>()
const { t } = useI18n()
const api = useApiBudget()
const { envoi, erreur, executer, dire } = useEnvoi()
const type = ref<TypeOuverture>(props.modification?.type ?? props.initial.type)
const debut = ref(props.modification?.debut ?? props.initial.debut)
const choisis = ref<string[] | null>(props.modification === undefined ? null : [...props.modification.portefeuilles])
const apercu = ref<ApercuOuvertureApi | undefined>(undefined)
let chargeePour = ''
const annuelle = computed(() => type.value === 'annuelle')
const natures = computed(() => TYPES_OUVERTURE.map((cle) => ({ cle, libelle: t(`budget.exercice_campagnes.dialogue.types.${cle}`) })))
const periodes = computed(() => DEBUTS[type.value].map((d) => ({ cle: d, libelle: t(`budget.periode_campagne.${periodeDuChoix(type.value, d)}`) })))
const choisirNature = (v: string): void => {
  if (!estTypeOuverture(v)) return
  type.value = v
  if (!DEBUTS[v].includes(debut.value)) debut.value = DEBUTS[v][0] ?? 1
  if (props.modification === undefined) choisis.value = null
}
const requete = computed(() => requeteApercu(type.value, debut.value, annuelle.value ? null : choisis.value))
const charger = async (url: string): Promise<void> => {
  if (props.modification !== undefined || url === chargeePour) return
  chargeePour = url
  erreur.value = ''
  try {
    const a = await api.lireApercuOuverture({ exercice: props.exercice, requete: url })
    if (url !== chargeePour) return
    apercu.value = a
    if (choisis.value === null && !annuelle.value) {
      chargeePour = requeteApercu(type.value, debut.value, a.portefeuilles)
      choisis.value = [...a.portefeuilles]
    }
  } catch (e) {
    dire(e)
  }
}
watch(requete, (url) => void charger(url), { immediate: true })
const basculer = (code: string, coche: boolean): void => {
  const courant = choisis.value ?? []
  choisis.value = coche ? props.portefeuilles.filter((p) => p === code || courant.includes(p)) : courant.filter((p) => p !== code)
}
const conflit = computed(() => {
  const c = apercu.value?.conflit
  return c == null ? null : t(`budget.exercice_campagnes.dialogue.conflit.${c.code}`, { portefeuille: c.portefeuille === null ? '' : props.libelle(c.portefeuille), campagne: c.campagne ?? '' })
})
const peutValider = computed(() => props.empreinte !== undefined && (props.modification !== undefined || (apercu.value !== undefined && apercu.value.conflit === null)))
const enregistrer = async (campagne: string): Promise<void> => {
  const empreinte = props.empreinte
  if (empreinte === undefined) return
  let nouvelle = ''
  const ok = await executer(async () => {
    const r = await api.modifierCampagne({
      campagne, empreinte, ...parametresOuverture(type.value, debut.value), ...(annuelle.value ? {} : { portefeuilles: choisis.value ?? [] }),
    })
    nouvelle = r.campagne
  })
  if (ok) emit('modifiee', nouvelle)
}
const valider = async (): Promise<void> => {
  if (!peutValider.value || envoi.value) return
  if (props.modification !== undefined) {
    await enregistrer(props.modification.campagne)
    return
  }
  const empreinte = props.empreinte
  if (empreinte === undefined) return
  const p = parametresOuverture(type.value, debut.value)
  let campagne = ''
  const ok = await executer(async () => {
    const r = await api.ouvrirCampagne({
      exercice: props.exercice, empreinte, ...p, ...(annuelle.value ? {} : { portefeuilles: choisis.value ?? [] }),
    })
    campagne = r.campagne
  })
  if (ok) emit('ouverte', campagne)
}
</script>

<template>
  <Dialogue
    :titre="modification ? t('budget.choix.fenetre.titre_modifier') : t('budget.choix.fenetre.titre')"
    variante="simple"
    largeur="large"
    soumettre
    data-testid="dialogue-campagne"
    @soumet="valider"
    @ferme="emit('ferme')"
  >
    <div class="champs">
      <label class="champ">
        <span>{{ t('budget.choix.fenetre.nature') }}</span>
        <select
          :value="type"
          data-testid="champ-nature"
          @change="choisirNature(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-for="n in natures"
            :key="n.cle"
            :value="n.cle"
          >{{ n.libelle }}</option>
        </select>
      </label>
      <label class="champ">
        <span>{{ t('budget.choix.fenetre.periode') }}</span>
        <select
          v-model.number="debut"
          data-testid="champ-periode"
        >
          <option
            v-for="p in periodes"
            :key="p.cle"
            :value="p.cle"
          >{{ p.libelle }} {{ annee }}</option>
        </select>
      </label>
      <fieldset class="champ portefeuilles">
        <legend>{{ t('budget.choix.fenetre.portefeuilles') }}</legend>
        <p
          v-if="annuelle"
          class="tous"
        >
          {{ t('budget.exercice_campagnes.dialogue.tous') }}
        </p>
        <template v-else>
          <label
            v-for="p in portefeuilles"
            :key="p"
          >
            <input
              type="checkbox"
              :data-portefeuille="p"
              :checked="(choisis ?? []).includes(p)"
              @change="basculer(p, ($event.target as HTMLInputElement).checked)"
            >
            {{ libelle(p) }}
          </label>
        </template>
      </fieldset>
    </div>
    <p
      v-if="modification"
      class="aide"
    >
      {{ t('budget.choix.fenetre.aide_modifier') }}
    </p>
    <p
      v-else-if="conflit"
      class="conflit"
      role="alert"
      data-testid="conflit-ouverture"
    >
      {{ conflit }}
    </p>
    <p
      v-else
      class="aide"
    >
      {{ t('budget.choix.fenetre.aide') }}
    </p>
    <MessageErreur :message="erreur" />
    <template #pied>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ t('action.annuler') }}
      </button>
      <button
        type="submit"
        class="bouton principal"
        :disabled="envoi || !peutValider"
        data-testid="valider-campagne"
      >
        {{ modification ? t('budget.choix.fenetre.enregistrer') : t('budget.choix.fenetre.creer') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champs { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(12rem, 100%), 1fr)); gap: 1rem; margin-bottom: 0.75rem; }
.champ { display: grid; gap: 0.3rem; border: 0; padding: 0; margin: 0; font-weight: 600; font-size: 0.9rem; align-content: start; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
.champ select { font: inherit; font-weight: 400; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); }
.portefeuilles { gap: 0.3rem 1rem; }
.portefeuilles label { font-weight: 400; display: block; }
.tous { margin: 0; font-weight: 400; }
.aide { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.conflit { margin: 0; color: var(--texte-ecart); font-weight: 600; font-size: 0.88rem; }
.bouton { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
</style>
