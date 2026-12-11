<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { TYPES_DOCUMENT, type DocumentApi, type TypeDocument, type VueInitiativeMepApi } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Documents de la gouvernance d'une initiative : HLD, formulaire sécurité, formulaire de conformité (RGPD, etc.), chacun un lien vers un document externe que la
 * design authority et le comité de mise en production valident. Un document manquant est signalé sans bloquer.
 */
const props = defineProps<{ id: string }>()
const { t, te } = useI18n()
const { date } = useFormat()
const api = useApi()
const documents = ref<DocumentApi[]>([])
/** Geste servi : architecte et porteur (RG-MEP-012) ; le lecteur voit les liens sans pouvoir les modifier. */
const modifiable = ref(false)
const erreurLecture = ref('')
const edition = ref<TypeDocument | null>(null)
const url = ref('')
const libelle = ref('')
const erreur = ref('')

const charger = async (): Promise<void> => {
  try {
    const lu = await api.lire<VueInitiativeMepApi>(`objets/${encodeURIComponent(props.id)}/mises-en-production`)
    documents.value = Array.isArray(lu.documents) ? lu.documents : []
    modifiable.value = lu.gestes?.documents === true
    erreurLecture.value = ''
  } catch (e) {
    documents.value = []
    modifiable.value = false
    erreurLecture.value = texteErreurMep(e, t, te)
  }
}
onMounted(charger)
const lienDe = (type: TypeDocument) => documents.value.find((d) => d.type === type)?.lien ?? null
/** Défense en profondeur : seul un lien https devient un `href` (le serveur le valide déjà, RG-MEP-014). */
const hrefDe = (type: TypeDocument): string | undefined => {
  const url = lienDe(type)?.url
  return url !== undefined && url.startsWith('https://') ? url : undefined
}
const manquants = computed(() => documents.value.filter((d) => d.lien === null).map((d) => t(`mep.documents.type.${d.type}`)))
const ouvrir = (type: TypeDocument): void => {
  const lien = documents.value.find((d) => d.type === type)?.lien
  url.value = lien?.url ?? ''
  libelle.value = lien?.libelle ?? ''
  erreur.value = ''
  edition.value = type
}
const enregistrer = async (): Promise<void> => {
  if (edition.value === null) return
  try {
    await api.ecrire('commandes/definirDocumentGouvernance', 'POST', { initiative: props.id, type: edition.value, url: url.value.trim(), libelle: libelle.value })
    edition.value = null
    await charger()
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  }
}
</script>

<template>
  <Carte :titre="t('mep.documents.titre')">
    <template #action>
      <span class="aide">{{ t('mep.documents.aide') }}</span>
    </template>
    <MessageErreur :message="erreurLecture" />
    <ul class="docs">
      <li
        v-for="type in TYPES_DOCUMENT"
        :key="type"
        :data-type="type"
      >
        <span class="texte">
          <strong>{{ t(`mep.documents.type.${type}`) }}</strong>
          <span
            v-if="lienDe(type)"
            class="aide bloc"
          >
            <a
              v-if="hrefDe(type)"
              :href="hrefDe(type)"
              target="_blank"
              rel="noopener noreferrer"
            >{{ t('mep.documents.ouvrir', { libelle: lienDe(type)?.libelle ?? '' }) }}<span class="visuel-cache"> {{ t('mep.documents.nouvel_onglet') }}</span></a>
            {{ t('mep.documents.ajoute', { date: date(lienDe(type)?.le ?? ''), par: lienDe(type)?.par ?? '' }) }}
          </span>
          <span
            v-else
            class="aide bloc"
          >{{ t('mep.documents.non_renseigne') }}</span>
        </span>
        <button
          v-if="modifiable"
          type="button"
          class="bouton"
          :aria-label="t(lienDe(type) ? 'mep.documents.modifier_type' : 'mep.documents.ajouter_type', { type: t(`mep.documents.type.${type}`) })"
          @click="ouvrir(type)"
        >
          {{ t(lienDe(type) ? 'mep.documents.modifier' : 'mep.documents.ajouter') }}
        </button>
      </li>
    </ul>
    <p
      v-if="manquants.length > 0"
      class="aide alerte"
      role="status"
    >
      {{ t('mep.documents.alerte', { types: manquants.join(t('mep.documents.separateur')) }) }}
    </p>
    <Dialogue
      v-if="edition !== null"
      :titre="t('mep.documents.dialogue.titre', { type: t(`mep.documents.type.${edition}`) })"
      soumettre
      @ferme="edition = null"
      @soumet="enregistrer"
    >
      <div class="champs">
        <label>{{ t('mep.documents.dialogue.adresse') }}<input
          v-model="url"
          type="url"
          maxlength="2000"
          required
        ></label>
        <label>{{ t('mep.documents.dialogue.libelle') }}<input
          v-model="libelle"
          type="text"
          maxlength="200"
        ></label>
        <MessageErreur :message="erreur" />
      </div>
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="edition = null"
        >
          {{ t('mep.documents.dialogue.annuler') }}
        </button>
        <button
          type="submit"
          class="bouton principal"
        >
          {{ t('mep.documents.dialogue.enregistrer') }}
        </button>
      </template>
    </Dialogue>
  </Carte>
</template>

<style scoped>
label { display: grid; gap: 0.3rem; font-weight: 600; font-size: 0.9rem; }
input, select, textarea { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
select:disabled, input:disabled { background: var(--surface-douce); cursor: default; }
fieldset { display: grid; gap: 0.6rem; margin: 0; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
legend { padding: 0 0.3rem; font-weight: 600; font-size: 0.8125rem; color: var(--texte-secondaire); }
.docs { list-style: none; margin: 0; padding: 0; display: grid; }
.docs li { display: flex; gap: 1rem; align-items: flex-start; padding: 0.6rem 0; border-block-start: 1px solid var(--bordure); }
.texte { flex: 1; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.bloc { display: block; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.alerte { color: var(--texte-attente); margin-block-start: 0.5rem; }
.champs { display: grid; gap: 0.75rem; }
</style>
