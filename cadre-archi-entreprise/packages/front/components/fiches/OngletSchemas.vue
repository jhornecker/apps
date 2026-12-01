<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import SchemaSvg from '~/components/schemas/SchemaSvg.vue'
import { lireErreurApi } from '~/utils/actions'
import { contenuEditable, lireContenu, NIVEAUX, type Niveau, type ResultatSchemaApi, type VueSchemaApi } from '~/utils/schemas'

/**
 * Schémas C1 et C2 d'une initiative : générés à la demande (l'assistant propose la structure, le moteur Python dessine
 * le pptx), stockés avec l'initiative avec leur source ; la source se modifie et le schéma se régénère sans IA.
 */
const props = defineProps<{ id: string }>()
const emit = defineEmits<{ change: [] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const { aRole } = useSession()
const api = useApi()
const peutGenerer = computed(() => aRole('architecte'))

type Etat = { chargement: boolean; vue: VueSchemaApi | null; occupe: boolean; erreur: string; degrade: boolean; precision: string; edition: boolean; source: string }
const etats = ref<Record<Niveau, Etat>>({
  c1: { chargement: true, vue: null, occupe: false, erreur: '', degrade: false, precision: '', edition: false, source: '' },
  c2: { chargement: true, vue: null, occupe: false, erreur: '', degrade: false, precision: '', edition: false, source: '' },
})
const lien = (chemin: string): string => `/api/objets/${encodeURIComponent(props.id)}/documents?chemin=${encodeURIComponent(chemin)}`

const message = (e: unknown): string => {
  const err = lireErreurApi(e)
  const cle = err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`
  return te(cle) ? t(cle, { champ: err.chemin ?? '' }) : t('erreur.generique')
}

const charger = async (n: Niveau): Promise<void> => {
  const e = etats.value[n]
  try {
    e.vue = (await api.lire<{ schema: VueSchemaApi | null }>(`schemas/${encodeURIComponent(props.id)}/${n}`)).schema
    e.source = e.vue === null ? '' : contenuEditable(e.vue.source)
    e.erreur = ''
  } catch (error_) {
    e.erreur = message(error_)
  } finally {
    e.chargement = false
  }
}
onMounted(() => NIVEAUX.forEach((n) => void charger(n)))

const lancer = async (n: Niveau, commande: 'genererSchema' | 'regenererSchema', corps: object): Promise<void> => {
  const e = etats.value[n]
  if (e.occupe) return
  e.occupe = true
  e.erreur = ''
  try {
    const r = await api.ecrire<ResultatSchemaApi>(`commandes/${commande}`, 'POST', { initiative: props.id, niveau: n, ...corps })
    e.degrade = r.degrade
    e.edition = false
    await charger(n)
    emit('change')
  } catch (error_) {
    e.erreur = message(error_)
  } finally {
    e.occupe = false
  }
}
const generer = (n: Niveau): Promise<void> => lancer(n, 'genererSchema', etats.value[n].precision.trim() === '' ? {} : { precision: etats.value[n].precision.trim() })
const redessiner = (n: Niveau): Promise<void> => lancer(n, 'regenererSchema', {})
const enregistrerSource = async (n: Niveau): Promise<void> => {
  const contenu = lireContenu(etats.value[n].source)
  if (contenu === null) {
    etats.value[n].erreur = t('erreur.detail.source_invalide')
    return
  }
  await lancer(n, 'regenererSchema', { contenu })
}
</script>

<template>
  <div class="schemas">
    <Carte
      v-for="n in NIVEAUX"
      :key="n"
      :titre="t(`schemas.${n}.titre`)"
    >
      <p class="aide">
        {{ t(`schemas.${n}.aide`) }}
      </p>
      <Chargement v-if="etats[n].chargement" />
      <template v-else>
        <p
          v-if="etats[n].erreur"
          role="alert"
          class="erreur"
        >
          {{ etats[n].erreur }}
        </p>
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
            >{{ t('schemas.telecharger_pptx') }}</a>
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
              type="button"
              :disabled="etats[n].occupe"
              @click="generer(n)"
            >
              {{ etats[n].occupe ? t('action.envoi') : etats[n].vue ? t('schemas.regenerer_ia') : t('schemas.generer') }}
            </button>
            <button
              v-if="etats[n].vue"
              type="button"
              class="secondaire"
              :disabled="etats[n].occupe"
              @click="redessiner(n)"
            >
              {{ t('schemas.redessiner') }}
            </button>
            <button
              v-if="etats[n].vue"
              type="button"
              class="secondaire"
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
              :disabled="etats[n].occupe"
              @click="enregistrerSource(n)"
            >
              {{ t('schemas.enregistrer_source') }}
            </button>
          </div>
        </div>
      </template>
    </Carte>
  </div>
</template>

<style scoped>
.schemas { display: grid; gap: 1.25rem; }
.aide, .meta { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.meta { margin: 0.5rem 0 0; }
.liens { display: flex; gap: 1.25rem; margin: 0.5rem 0 0; }
.erreur { margin: 0 0 0.75rem; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.degrade { margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 16%, var(--surface)); }
.actions { display: grid; gap: 0.75rem; margin-top: 1rem; }
.actions label { display: grid; gap: 0.25rem; font-size: 0.875rem; }
.actions textarea { width: 100%; font: inherit; padding: 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); resize: vertical; box-sizing: border-box; }
.json { font-family: var(--police-mono); font-size: 0.8125rem; }
.boutons { display: flex; flex-wrap: wrap; gap: 0.5rem; }
.source { display: grid; gap: 0.5rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
