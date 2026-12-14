<script setup lang="ts">
import IconeExport from '~/components/socle/IconeExport.vue'
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiSchemas } from '~/api/schemas'
import SchemaSvg from '~/components/schemas/SchemaSvg.vue'
import { contenuEditable, lireContenu, NIVEAUX_SCHEMA, type Niveau, type ResultatSchemaApi, type VueSchemaApi } from '~/utils/schemas'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'

/**
 * Schémas C1 et C2 d'une initiative : générés à la demande (l'assistant propose la structure, le moteur Python dessine
 * le pptx), stockés avec l'initiative avec leur source ; la source se modifie et le schéma se régénère sans IA.
 */
const props = defineProps<{ id: string; sousOnglets?: boolean }>()
const emit = defineEmits<{ change: [] }>()
const { t } = useI18n()
const { date } = useFormat()
const { aRole } = useSession()
const api = useApiSchemas()
const { traduire } = useEnvoi()
const niveauActif = ref<Niveau>('c1')
const enGrand = ref(false)
const peutGenerer = computed(() => aRole('architecte'))

type Etat = { chargement: boolean; vue: VueSchemaApi | null; occupe: boolean; erreur: string; degrade: boolean; precision: string; edition: boolean; source: string }
const etats = ref<Record<Niveau, Etat>>({
  c1: { chargement: true, vue: null, occupe: false, erreur: '', degrade: false, precision: '', edition: false, source: '' },
  c2: { chargement: true, vue: null, occupe: false, erreur: '', degrade: false, precision: '', edition: false, source: '' },
})
const lien = (chemin: string): string => `/api/objects/${encodeURIComponent(props.id)}/documents?chemin=${encodeURIComponent(chemin)}`


const charger = async (n: Niveau): Promise<void> => {
  const e = etats.value[n]
  try {
    e.vue = (await api.lireSchema({ initiative: props.id, niveau: n })).schema
    e.source = e.vue === null ? '' : contenuEditable(e.vue.source)
    e.erreur = ''
  } catch (error_) {
    e.erreur = traduire(error_)
  } finally {
    e.chargement = false
  }
}
onMounted(() => NIVEAUX_SCHEMA.forEach((n) => void charger(n)))

const lancer = async (n: Niveau, appel: () => Promise<ResultatSchemaApi>): Promise<void> => {
  const e = etats.value[n]
  if (e.occupe) return
  e.occupe = true
  e.erreur = ''
  try {
    const r = await appel()
    e.degrade = r.degrade
    e.edition = false
    await charger(n)
    emit('change')
  } catch (error_) {
    e.erreur = traduire(error_)
  } finally {
    e.occupe = false
  }
}
const generer = (n: Niveau): Promise<void> => lancer(n, () => api.genererSchema({ initiative: props.id, niveau: n, ...(etats.value[n].precision.trim() === '' ? {} : { precision: etats.value[n].precision.trim() }) }))
const redessiner = (n: Niveau): Promise<void> => lancer(n, () => api.regenererSchema({ initiative: props.id, niveau: n }))
const enregistrerSource = async (n: Niveau): Promise<void> => {
  const contenu = lireContenu(etats.value[n].source)
  if (contenu === null) {
    etats.value[n].erreur = t('erreur.detail.source_invalide')
    return
  }
  await lancer(n, () => api.regenererSchema({ initiative: props.id, niveau: n, contenu }))
}
</script>

<template>
  <div class="schemas">
    <Carte
      v-for="n in NIVEAUX_SCHEMA.filter((x) => !sousOnglets || x === niveauActif)"
      :key="n"
      :titre="sousOnglets ? t('schemas.titre_compact') : t(`schemas.${n}.titre`)"
    >
      <div
        v-if="sousOnglets"
        class="sous-onglets"
        role="tablist"
      >
        <button
          v-for="niv in NIVEAUX_SCHEMA"
          :key="niv"
          type="button"
          role="tab"
          class="sous-onglet"
          :aria-selected="niveauActif === niv"
          @click="niveauActif = niv"
        >
          {{ t(`schemas.${niv}.titre`) }}
        </button>
        <button
          v-if="etats[niveauActif].vue"
          type="button"
          class="grand"
          @click="enGrand = true"
        >
          {{ t('schemas.ouvrir_en_grand') }}
        </button>
      </div>
      <p
        v-if="!sousOnglets"
        class="aide"
      >
        {{ t(`schemas.${n}.aide`) }}
      </p>
      <Chargement v-if="etats[n].chargement" />
      <template v-else>
        <MessageErreur
          :message="etats[n].erreur"
        />
        <p
          v-if="etats[n].degrade"
          role="status"
          class="degrade"
        >
          {{ t('schemas.degrade') }}
        </p>
        <template v-if="etats[n].vue">
          <SchemaSvg
            :disposition="etats[n].vue.disposition"
            :titre="etats[n].vue.source.titre"
          />
          <p class="meta">
            {{ t('schemas.genere', { date: date(etats[n].vue.source.genereLe, 'long'), origine: t(`schemas.origine.${etats[n].vue.source.origine}`) }) }}
          </p>
          <p class="liens">
            <a
              v-if="etats[n].vue.pptx"
              :href="lien(etats[n].vue.pptx.chemin)"
            ><IconeExport />{{ t('schemas.telecharger_pptx') }}</a>
            <a :href="lien(etats[n].vue.fichierSource.chemin)">{{ t('schemas.telecharger_source') }}</a>
          </p>
        </template>
        <EtatVide
          v-else
          :titre="t('schemas.vide_titre')"
          :texte="t('schemas.vide_texte')"
        />

        <div
          v-if="peutGenerer"
          class="actions"
        >
          <p
            v-if="sousOnglets"
            class="boutons"
          >
            <button
              type="button"
              class="bouton"
              :disabled="etats[n].occupe"
              @click="generer(n)"
            >
              {{ etats[n].occupe ? t('action.envoi') : etats[n].vue ? t('schemas.regenerer_ia') : t('schemas.generer_ia') }}
            </button>
            <span class="aide brouillon">{{ t('schemas.brouillon') }}</span>
          </p>
          <component
            :is="sousOnglets ? 'details' : 'div'"
            class="options"
          >
            <summary v-if="sousOnglets">
              {{ t('schemas.options') }}
            </summary>
            <label>
              <span>{{ t('schemas.precision') }}</span>
              <textarea
                v-model="etats[n].precision"
                rows="2"
                maxlength="1000"
                :placeholder="t('schemas.precision_exemple')"
              />
            </label>
            <div class="boutons">
              <button
                v-if="!sousOnglets"
                type="button"
                class="bouton principal"
                :disabled="etats[n].occupe"
                @click="generer(n)"
              >
                {{ etats[n].occupe ? t('action.envoi') : etats[n].vue ? t('schemas.regenerer_ia') : t('schemas.generer') }}
              </button>
              <button
                v-if="etats[n].vue"
                type="button"
                class="bouton"
                :disabled="etats[n].occupe"
                @click="redessiner(n)"
              >
                {{ t('schemas.redessiner') }}
              </button>
              <button
                v-if="etats[n].vue"
                type="button"
                class="bouton"
                :aria-expanded="etats[n].edition"
                @click="etats[n].edition = !etats[n].edition"
              >
                {{ t('schemas.modifier_source') }}
              </button>
            </div>
            <div
              v-if="etats[n].edition"
              class="source"
            >
              <p class="aide">
                {{ t('schemas.source_aide') }}
              </p>
              <label>
                <span class="visuel-cache">{{ t('schemas.modifier_source') }}</span>
                <textarea
                  v-model="etats[n].source"
                  class="json"
                  rows="14"
                  spellcheck="false"
                  maxlength="100000"
                />
              </label>
              <button
                type="button"
                class="bouton"
                :disabled="etats[n].occupe"
                @click="enregistrerSource(n)"
              >
                {{ t('schemas.enregistrer_source') }}
              </button>
            </div>
          </component>
        </div>
      </template>
    </Carte>
    <Dialogue
      v-if="enGrand && etats[niveauActif].vue"
      :titre="t(`schemas.${niveauActif}.titre`)"
      variante="simple"
      largeur="large"
      @ferme="enGrand = false"
    >
      <SchemaSvg
        :disposition="etats[niveauActif].vue!.disposition"
        :titre="etats[niveauActif].vue!.source.titre"
      />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="enGrand = false"
        >
          {{ t('schemas.fermer') }}
        </button>
      </template>
    </Dialogue>
  </div>
</template>

<style scoped>
.schemas { display: grid; gap: 1.25rem; }
.grand { margin-inline-start: auto; font: inherit; background: none; border: 0; padding: 0.5rem 0; cursor: pointer; color: var(--texte-secondaire); }
.grand:hover { color: var(--couleur-accent); }
.brouillon { margin: 0; align-self: center; }
.options { display: grid; gap: 0.75rem; }
.options > summary { cursor: pointer; color: var(--texte-secondaire); font-size: 0.875rem; }
.sous-onglets { display: flex; gap: 1.25rem; margin-bottom: 0.75rem; border-bottom: 1px solid var(--bordure); }
.sous-onglet { font: inherit; background: none; border: 0; border-bottom: 2px solid transparent; padding: 0.5rem 0; cursor: pointer; color: var(--texte-secondaire); }
.sous-onglet[aria-selected='true'] { color: var(--texte); font-weight: 600; border-bottom-color: var(--couleur-accent); }
.aide, .meta { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.meta { margin: 0.5rem 0 0; }
.liens { display: flex; gap: 1.25rem; margin: 0.5rem 0 0; }
.erreur { margin: 0 0 0.75rem; }
.degrade { margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 16%, var(--surface)); }
.actions { display: grid; gap: 0.75rem; margin-top: 1rem; }
.actions label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
.actions textarea { width: 100%; font: inherit; padding: 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); resize: vertical; box-sizing: border-box; }
.json { font-family: var(--police-mono); font-size: 0.8125rem; }
.boutons { align-items: center; display: flex; flex-wrap: wrap; gap: 0.5rem; }
.source { display: grid; gap: 0.5rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
