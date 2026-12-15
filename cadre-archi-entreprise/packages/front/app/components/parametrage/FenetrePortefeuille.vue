<script setup lang="ts">
import { computed, ref } from 'vue'
import { useApiParametrage } from '~/api/parametrage'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import PiedDialogue from '~/components/socle/PiedDialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import type { PortefeuilleApi } from '~/utils/parametrage'
import ChampsTjm from './ChampsTjm.vue'
import { useTjmSimule } from '~/composables/useTjmSimule'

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
const tjm = useTjmSimule()
const tjmInterne = ref(String(tjm.portefeuille(props.portefeuille?.code ?? '').interne ?? ''))
const tjmExterne = ref(String(tjm.portefeuille(props.portefeuille?.code ?? '').externe ?? ''))
const tjmHerite = computed(() => ({ interne: tjm.hériteDuPortefeuille(null, 'interne'), externe: tjm.hériteDuPortefeuille(null, 'externe') }))
const equipesAvecTjm = computed(() => Object.entries(tjm.etat.equipes).filter(([, s]) => s.interne !== null || s.externe !== null).map(([c]) => c))
const tjmNombre = (v: string): number | null | undefined => (v.trim() === '' ? null : /^\d{1,5}$/.test(v.trim()) ? Number(v) : undefined)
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
  const ti = tjmNombre(tjmInterne.value)
  const te = tjmNombre(tjmExterne.value)
  if (ti === undefined || te === undefined) {
    erreur.value = t('tjm.erreur')
    return
  }
  const fait = await executer(async () => {
    tjm.definirPortefeuille(code.value.trim(), { interne: ti, externe: te })
    const corps = { code: code.value.trim(), libelle: libelle.value.trim(), proprietaire: texte(proprietaire.value), instance: texte(instance.value), plafondP1: borne === null ? null : Number(borne) }
    const resultat = await (modification ? api.modifierPortefeuille(corps) : api.creerPortefeuille(corps))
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
    <fieldset class="bloc-tjm">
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
label { font-weight: 600; font-size: 0.9rem; }
input { font: inherit; min-width: 0; padding: 0.45rem 0.65rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
input.verrouille { background: var(--surface-douce); cursor: default; }
.bloc-tjm { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); padding: 0.6rem 0.8rem; margin: 0 0 0.9rem; }
.bloc-tjm legend { font-weight: 600; font-size: 0.9rem; }
.aide { color: var(--texte-secondaire); font-size: 0.8rem; margin: 0.4rem 0; }
.aide a { margin-right: 0.5rem; }
</style>
