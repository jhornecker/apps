<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { PortefeuilleApi } from '~/utils/parametrage'
import ChampsTjm from './ChampsTjm.vue'
import { useLectureTjm } from '~/composables/useLectureTjm'
import { heriteDuPortefeuille, texteTjm, tjmDeSaisie } from '~/utils/tjm'

/**
 * Fenêtre de création ou de modification d'un portefeuille (architecte). Sans `portefeuille`, elle crée ; avec, elle modifie ce portefeuille,
 * dont le code est son identité et ne se change pas. Le serveur valide (code neutre, code unique, plafond entier) : la fenêtre ne fait que
 * présenter et envoyer. Elle annonce `fait` (avec le libellé et le mode) puis `ferme`.
 */
const props = defineProps<{ portefeuille?: PortefeuilleApi | undefined }>()
const emit = defineEmits<{ fait: [resultat: { libelle: string; modifie: boolean }]; ferme: [] }>()
const { t } = useI18n()
const api = useApiParametrage()
const modification = props.portefeuille !== undefined
const code = ref(props.portefeuille?.code ?? '')
const libelle = ref(props.portefeuille?.libelle ?? '')
const proprietaire = ref(props.portefeuille?.proprietaire ?? '')
const instance = ref(props.portefeuille?.instance ?? '')
const plafond = ref(props.portefeuille?.plafondP1 === null || props.portefeuille === undefined ? '' : String(props.portefeuille.plafondP1))
// TJM (UX-E34) : valeurs propres lues avec le portefeuille ; l'héritage (le global) et le droit de saisie viennent du serveur (`GET /daily-rates`).
const { api: apiTjm, lecture: lectureTjm, charger: chargerTjm } = useLectureTjm()
onMounted(chargerTjm)
const tjmInterne = ref(texteTjm(props.portefeuille?.tjmInterne))
const tjmExterne = ref(texteTjm(props.portefeuille?.tjmExterne))
const tjmModifiable = computed(() => lectureTjm.value?.modifiable === true)
const tjmHerite = computed(() => heriteDuPortefeuille(lectureTjm.value, null))
const equipesAvecTjm = computed(() => (lectureTjm.value?.equipes ?? [])
  .filter((e) => props.portefeuille !== undefined && e.portefeuille === props.portefeuille.code && (e.propre.interne !== null || e.propre.externe !== null)).map((e) => e.code))
/** Création faite mais TJM refusé : le nouvel envoi ne recrée pas le portefeuille (son code existe), il le modifie puis réécrit le TJM. */
const dejaCree = ref(false)
const { envoi, erreur, executer } = useEnvoi()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)

const texte = (v: string): string | null => (v.trim() === '' ? null : v.trim())

const valider = async (): Promise<void> => {
  if (envoi.value) return
  erreur.value = ''
  if (code.value.trim() === '' || libelle.value.trim() === '') {
    erreur.value = t('edition.erreur.requis')
    return
  }
  const borne = texte(plafond.value)
  if (borne !== null && !/^\d{1,6}$/.test(borne)) {
    erreur.value = t('erreur.validation', { champ: t('portefeuilles.page.champ.plafond') })
    return
  }
  const ti = tjmDeSaisie(tjmInterne.value)
  const te = tjmDeSaisie(tjmExterne.value)
  if (tjmModifiable.value && (ti === undefined || te === undefined)) {
    erreur.value = t('tjm.erreur')
    return
  }
  const fait = await executer(async () => {
    const corps = { code: code.value.trim(), libelle: libelle.value.trim(), proprietaire: texte(proprietaire.value), instance: texte(instance.value), plafondP1: borne === null ? null : Number(borne) }
    const modifie = modification || dejaCree.value
    const resultat = await (modifie ? api.modifierPortefeuille(corps) : api.creerPortefeuille(corps))
    if (!modifie) dejaCree.value = true
    // Le TJM s'écrit par sa propre commande, une fois le portefeuille connu du serveur ; seulement ce qui change (vide = hérite, `null`).
    if (tjmModifiable.value && ti !== undefined && te !== undefined) {
      const avant = { interne: props.portefeuille?.tjmInterne ?? null, externe: props.portefeuille?.tjmExterne ?? null }
      if (ti !== avant.interne || te !== avant.externe) await apiTjm.definirTjmPortefeuille({ code: corps.code, interne: ti, externe: te })
    }
    emit('fait', { libelle: resultat.libelle, modifie: modification })
  })
  if (fait) dialogue.value?.fermer()
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="modification ? t('portefeuilles.page.modifier_titre') : t('portefeuilles.page.nouveau')"
    variante="simple"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <div class="champ">
      <label for="ptf-code">{{ t('portefeuilles.page.champ.code') }}</label>
      <input
        id="ptf-code"
        v-model="code"
        type="text"
        maxlength="64"
        autocomplete="off"
        spellcheck="false"
        :readonly="modification"
        :class="{ verrouille: modification }"
        :autofocus="!modification"
      >
    </div>
    <div class="champ">
      <label for="ptf-libelle">{{ t('portefeuilles.page.champ.libelle') }}</label>
      <input
        id="ptf-libelle"
        v-model="libelle"
        type="text"
        maxlength="120"
        :autofocus="modification"
      >
    </div>
    <div class="champ">
      <label for="ptf-proprietaire">{{ t('portefeuilles.page.champ.proprietaire') }}</label>
      <input
        id="ptf-proprietaire"
        v-model="proprietaire"
        type="text"
        maxlength="120"
      >
    </div>
    <div class="champ">
      <label for="ptf-instance">{{ t('portefeuilles.page.champ.instance') }}</label>
      <input
        id="ptf-instance"
        v-model="instance"
        type="text"
        maxlength="40"
      >
    </div>
    <div class="champ">
      <label for="ptf-plafond">{{ t('portefeuilles.page.champ.plafond') }}</label>
      <input
        id="ptf-plafond"
        v-model="plafond"
        type="text"
        inputmode="numeric"
      >
    </div>
    <fieldset
      v-if="tjmModifiable"
      class="bloc-tjm"
    >
      <legend>{{ t('tjm.portefeuille.titre') }}</legend>
      <p class="aide">
        {{ t('tjm.portefeuille.aide') }}
      </p>
      <ChampsTjm
        v-model:interne="tjmInterne"
        v-model:externe="tjmExterne"
        :herite="tjmHerite"
        id-prefixe="ptf-tjm"
      />
      <p class="aide">
        <NuxtLink
          :to="{ path: '/parametrage' }"
          data-testid="lien-tjm-global"
        >
          {{ t('tjm.portefeuille.lien_global') }}
        </NuxtLink>
      </p>
      <p
        v-if="equipesAvecTjm.length > 0"
        class="aide"
      >
        {{ t('tjm.portefeuille.lien_equipes') }}
        <NuxtLink
          v-for="c in equipesAvecTjm"
          :key="c"
          :to="{ path: '/parametrage', query: { onglet: 'equipes' } }"
        >
          {{ c }}
        </NuxtLink>
      </p>
    </fieldset>
    <MessageErreur :message="erreur" />
    <template #pied>
      <PiedDialogue
        :valider="envoi ? t('portefeuilles.page.en_cours') : (modification ? t('portefeuilles.page.enregistrer') : t('portefeuilles.page.creer'))"
        :envoi="envoi"
        @annule="dialogue?.fermer()"
      />
    </template>
  </Dialogue>
</template>

<style scoped>
.champ { display: grid; gap: 0.3rem; margin-bottom: 0.9rem; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
label { font-weight: 600; font-size: 0.9rem; }
input { font: inherit; min-width: 0; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input.verrouille { background: var(--surface-douce); cursor: default; }
.bloc-tjm { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.6rem 0.8rem; margin: 0 0 0.9rem; }
.bloc-tjm legend { font-weight: 600; font-size: 0.9rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; margin: 0.4rem 0; }
.aide a { margin-right: 0.5rem; }
</style>
