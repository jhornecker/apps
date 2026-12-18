<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useApiMep } from '~/api/mep'
import { useI18n } from 'vue-i18n'
import Carte from '~/components/socle/Carte.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { TYPES_DOCUMENT_GOUVERNANCE, type DocumentApi, type TypeDocument } from '~/utils/mep'
import { texteErreurMep } from '~/utils/mep-erreur'

/**
 * Documents de la gouvernance d'une initiative : note de cadrage, HLD, formulaire sécurité, formulaire de conformité (RGPD, etc.), chacun un lien vers un document externe que la
 * design authority et le comité de mise en production valident. Un document manquant est signalé sans bloquer.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const api = useApiMep()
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
    const lu = await api.lireMisesEnProduction({ id: props.id })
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
    await api.definirDocumentGouvernance({ initiative: props.id, type: edition.value, url: url.value.trim(), libelle: libelle.value })
    edition.value = null
    await charger()
    emit('change')
  } catch (e) {
    erreur.value = texteErreurMep(e, t, te)
  }
}
</script>

<template>
  <Carte
    id="documents-gouvernance"
    :titre="t('fiche_archi.documents.titre')"
  >
    <MessageErreur :message="erreurLecture" />
    <ZoneDefilante :libelle="t('fiche_archi.documents.titre')">
      <table
        v-cartes
        class="docs"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t('fiche_archi.documents.colonne.document') }}
            </th>
            <th scope="col">
              {{ t('fiche_archi.documents.colonne.pour') }}
            </th>
            <th scope="col">
              {{ t('fiche_archi.documents.colonne.etat') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="type in TYPES_DOCUMENT_GOUVERNANCE"
            :key="type"
            :data-type="type"
          >
            <td>{{ t(`mep.documents.type.${type}`) }}</td>
            <td>{{ t(`fiche_archi.documents.pour.${type}`) }}</td>
            <td>
              <div class="etat">
                <a
                  v-if="hrefDe(type)"
                  class="fourni"
                  :href="hrefDe(type)"
                  target="_blank"
                  rel="noopener noreferrer"
                  :title="lienDe(type)?.libelle ?? ''"
                >{{ t('fiche_archi.documents.fourni') }}<span class="visuel-cache"> {{ t('mep.documents.nouvel_onglet') }}</span></a>
                <span
                  v-else
                  class="a-fournir"
                >{{ t('fiche_archi.documents.a_fournir') }}</span>
                <button
                  v-if="modifiable"
                  type="button"
                  class="bouton"
                  :aria-label="t(lienDe(type) ? 'mep.documents.modifier_type' : 'mep.documents.ajouter_type', { type: t(`mep.documents.type.${type}`) })"
                  @click="ouvrir(type)"
                >
                  {{ t(lienDe(type) ? 'fiche_archi.documents.modifier_lien' : 'fiche_archi.documents.ajouter_lien') }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </ZoneDefilante>
    <p class="aide">
      {{ t('fiche_archi.documents.note') }}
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
@media (max-width: 56.25rem) { label { grid-template-columns: minmax(0, 1fr); } }
input, select, textarea { min-width: 0; padding: 0.45rem 0.65rem; font: inherit; font-weight: 400; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); }
select:disabled, input:disabled { background: var(--surface-douce); cursor: default; }
fieldset { display: grid; gap: 0.6rem; margin: 0; padding: 0.75rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
@media (max-width: 56.25rem) { fieldset { grid-template-columns: minmax(0, 1fr); } }
legend { padding: 0 0.3rem; font-weight: 600; font-size: 0.8125rem; color: var(--texte-secondaire); }
.docs { width: 100%; border-collapse: collapse; }
.docs th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--bordure); }
.docs td { padding: 0.5rem; border-bottom: 1px solid var(--bordure); }
.etat { display: flex; gap: 0.6rem; align-items: center; }
.etat .bouton { padding: 0.15rem 0.6rem; }
.fourni { white-space: nowrap; color: color-mix(in srgb, var(--statut-conforme) 70%, black); font-weight: 600; }
.a-fournir { white-space: nowrap; color: var(--texte-attente); font-weight: 600; }
.aide { color: var(--texte-secondaire); font-size: 0.85rem; }
.bloc { display: block; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap; }
.alerte { color: var(--texte-attente); margin-block-start: 0.5rem; }
.champs { display: grid; gap: 0.75rem; }
@media (max-width: 56.25rem) { .champs { grid-template-columns: minmax(0, 1fr); } }
</style>
