<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { useTagsParc } from '~/composables/useTagsParc'
import { doublonsProbables, famillesDuParc, formaterTag, transformerTags, type Transformation } from '~/utils/tags'

/**
 * Paramétrage › Tags : l'architecte structure les familles créées à la saisie (renommer une famille, fusionner des valeurs ou une famille dans une autre).
 * SIMULÉ en maquette : chaque initiative concernée est réécrite par sa propre commande `modifierObjet` (vrais droits, vraies règles : une initiative clôturée est refusée
 * et signalée). Côté serveur, ce sera une opération unique et atomique, à concevoir.
 */
const { t } = useI18n()
const api = useApi()
const { aRole } = useSession()
const { parc, empreintes, charger, recharger } = useTagsParc()
const familles = computed(() => famillesDuParc(parc.value))
const doublons = computed(() => doublonsProbables(familles.value))
const choisie = ref<string | undefined>(undefined)
const courante = computed(() => familles.value.find((f) => f.famille === (choisie.value ?? familles.value[0]?.famille)))
const selection = ref<ReadonlySet<string>>(new Set())
const admin = computed(() => aRole('architecte'))
const { envoi, erreur, executer } = useEnvoi({ generique: 'tags.erreur' })
const bilan = ref('')

type Fenetre = { type: 'renommer'; famille: string } | { type: 'fusion_valeurs'; famille: string; valeurs: readonly string[] } | { type: 'fusion_famille'; de: string; vers: string }
const fenetre = ref<Fenetre | undefined>(undefined)
const saisie = ref('')
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)

const choisir = (f: string): void => { choisie.value = f; selection.value = new Set(); bilan.value = '' }
const basculer = (valeur: string): void => {
  const s = new Set(selection.value)
  if (s.has(valeur)) s.delete(valeur)
  else s.add(valeur)
  selection.value = s
}
const ouvrirRenommer = (): void => { if (courante.value === undefined) return; saisie.value = courante.value.famille; fenetre.value = { type: 'renommer', famille: courante.value.famille } }
const ouvrirFusionValeurs = (valeurs: readonly string[]): void => {
  if (courante.value === undefined || valeurs.length === 0) return
  const plus = courante.value.valeurs.filter((v) => valeurs.includes(v.valeur))[0]
  saisie.value = plus?.valeur ?? valeurs[0] ?? ''
  fenetre.value = { type: 'fusion_valeurs', famille: courante.value.famille, valeurs }
}
const ouvrirFusionFamille = (de: string, vers: string): void => { fenetre.value = { type: 'fusion_famille', de, vers } }

const transformation = computed<Transformation | undefined>(() => {
  const f = fenetre.value
  if (f === undefined) return undefined
  if (f.type === 'renommer') return { type: 'renommer_famille', de: f.famille, vers: saisie.value.trim() }
  if (f.type === 'fusion_valeurs') return { type: 'fusionner_valeurs', famille: f.famille, de: f.valeurs, vers: saisie.value.trim() }
  return { type: 'renommer_famille', de: f.de, vers: f.vers }
})
const concernees = computed(() => {
  const tr = transformation.value
  return tr === undefined ? [] : Object.entries(parc.value).flatMap(([id, tags]) => (transformerTags(tags, tr) === undefined ? [] : [id]))
})
const valide = computed(() => fenetre.value?.type === 'fusion_famille' || saisie.value.trim() !== '')

const appliquer = async (): Promise<void> => {
  const tr = transformation.value
  if (tr === undefined || !valide.value) return
  bilan.value = ''
  const ok = await executer(async () => {
    let faits = 0
    const refusees: string[] = []
    for (const id of concernees.value) {
      const nouveaux = transformerTags(parc.value[id] ?? [], tr)
      if (nouveaux === undefined) continue
      try {
        const empreinte = empreintes.value[id]
        await api.ecrire('commandes/modifierObjet', 'POST', { id, champs: { tags: nouveaux }, ...(empreinte === undefined ? {} : { empreinte }) })
        faits++
      } catch {
        refusees.push(id)
      }
    }
    await recharger()
    bilan.value = t('tags.parametrage.fait', faits) + (refusees.length > 0 ? ` ${t('tags.parametrage.refusees', { ids: refusees.join(', ') })}` : '')
  })
  if (ok) { selection.value = new Set(); dialogue.value?.fermer() }
}
onMounted(() => void charger())
const apercuFusion = computed(() => {
  const f = fenetre.value
  return f?.type === 'fusion_valeurs' ? f.valeurs.map((v) => formaterTag(f.famille, v)) : []
})
const CRAYON = '✎'
</script>

<template>
  <div class="onglet">
    <p class="aide">
      {{ t('tags.parametrage.intro') }}
    </p>
    <p
      v-if="!admin"
      class="aide"
    >
      {{ t('tags.parametrage.reserve') }}
    </p>
    <p
      v-if="bilan"
      class="bilan"
      role="status"
    >
      {{ bilan }}
    </p>
    <div class="deux">
      <Carte :titre="t('tags.parametrage.familles')">
        <p
          v-if="familles.length === 0"
          class="aide"
        >
          {{ t('tags.parametrage.vide') }}
        </p>
        <table v-else>
          <thead>
            <tr>
              <th scope="col">
                {{ t('tags.parametrage.famille') }}
              </th>
              <th scope="col">
                {{ t('tags.parametrage.valeurs_initiatives') }}
              </th>
              <th />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="f in familles"
              :key="f.famille"
              :class="{ actif: courante?.famille === f.famille }"
            >
              <td>
                <button
                  type="button"
                  class="lien"
                  :aria-pressed="courante?.famille === f.famille"
                  @click="choisir(f.famille)"
                >
                  {{ f.famille }}
                </button>
                <span
                  v-if="doublons.has(f.famille)"
                  class="doublon"
                >{{ t('tags.parametrage.doublon') }}</span>
              </td>
              <td>{{ t('tags.liste.valeurs', f.valeurs.length) }} · {{ t('tags.saisie.initiatives', f.nombre) }}</td>
              <td class="droite">
                <button
                  v-if="admin && doublons.has(f.famille)"
                  type="button"
                  class="bouton"
                  @click="ouvrirFusionFamille(f.famille, doublons.get(f.famille) ?? '')"
                >
                  {{ t('tags.parametrage.fusionner_famille', { famille: doublons.get(f.famille) ?? '' }) }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </Carte>
      <Carte
        v-if="courante"
        :titre="t('tags.parametrage.valeurs_de', { famille: courante.famille })"
      >
        <div
          v-if="admin"
          class="actions"
        >
          <button
            type="button"
            class="bouton"
            @click="ouvrirRenommer"
          >
            {{ CRAYON }} {{ t('tags.parametrage.renommer') }}
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th
                v-if="admin"
                scope="col"
              />
              <th scope="col">
                {{ t('tags.parametrage.valeur') }}
              </th>
              <th scope="col">
                {{ t('tags.parametrage.initiatives') }}
              </th>
              <th v-if="admin" />
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="v in courante.valeurs"
              :key="v.valeur"
            >
              <td v-if="admin">
                <input
                  type="checkbox"
                  :checked="selection.has(v.valeur)"
                  :aria-label="v.valeur"
                  @change="basculer(v.valeur)"
                >
              </td>
              <td>{{ v.valeur }}</td>
              <td>{{ v.nombre }}</td>
              <td
                v-if="admin"
                class="droite"
              >
                <button
                  type="button"
                  class="icone"
                  :aria-label="t('tags.parametrage.renommer_valeur', { valeur: v.valeur })"
                  @click="ouvrirFusionValeurs([v.valeur])"
                >
                  {{ CRAYON }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
        <div
          v-if="admin"
          class="pied"
        >
          <span class="note">{{ t('tags.parametrage.selection', selection.size) }}</span>
          <button
            type="button"
            class="bouton principal"
            :disabled="selection.size < 2"
            @click="ouvrirFusionValeurs([...selection])"
          >
            {{ t('tags.parametrage.fusionner_valeurs') }}
          </button>
        </div>
      </Carte>
    </div>
    <p class="note">
      {{ t('tags.parametrage.simulation') }}
    </p>

    <Dialogue
      v-if="fenetre"
      ref="dialogue"
      :titre="fenetre.type === 'renommer' ? t('tags.parametrage.renommer') : fenetre.type === 'fusion_valeurs' ? t('tags.parametrage.fusion_titre', fenetre.valeurs.length) : t('tags.parametrage.fusion_famille_titre', { de: fenetre.de, vers: fenetre.vers })"
      variante="simple"
      soumettre
      @ferme="fenetre = undefined"
      @soumet="appliquer"
    >
      <template v-if="fenetre.type === 'fusion_famille'">
        <p>{{ t('tags.parametrage.fusion_famille_effet', { de: fenetre.de, vers: fenetre.vers }) }}</p>
      </template>
      <template v-else>
        <label
          class="champ"
          for="tag-saisie"
        >{{ fenetre.type === 'renommer' ? t('tags.parametrage.renommer_champ') : t('tags.parametrage.fusion_vers') }}</label>
        <input
          id="tag-saisie"
          v-model="saisie"
          type="text"
          maxlength="80"
        >
        <ul
          v-if="apercuFusion.length > 1"
          class="apercu"
        >
          <li
            v-for="a in apercuFusion"
            :key="a"
          >
            {{ a }}
          </li>
        </ul>
      </template>
      <p class="note">
        {{ t('tags.parametrage.fusion_effet', concernees.length) }}
      </p>
      <MessageErreur :message="erreur" />
      <template #pied>
        <button
          type="button"
          class="bouton"
          @click="dialogue?.fermer()"
        >
          {{ t('tags.parametrage.annuler') }}
        </button>
        <button
          type="submit"
          class="bouton principal"
          :disabled="envoi || !valide"
        >
          {{ envoi ? t('tags.parametrage.en_cours', concernees.length) : t('tags.parametrage.valider') }}
        </button>
      </template>
    </Dialogue>
  </div>
</template>

<style scoped>
.onglet { display: grid; gap: 1rem; }
.aide { margin: 0; color: var(--texte-secondaire); }
.bilan { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce); }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(24rem, 1fr)); gap: 1.25rem; align-items: start; }
table { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 0.72rem; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); padding: 0.5rem 0.6rem; background: var(--surface-douce); }
td { padding: 0.5rem 0.6rem; border-top: 1px solid var(--bordure); }
tr.actif td { background: var(--surface-douce); }
.droite { text-align: right; }
.lien { font: inherit; font-weight: 700; border: 0; background: none; color: var(--texte); cursor: pointer; padding: 0; }
.doublon { margin-left: 0.5rem; padding: 0.05rem 0.55rem; border-radius: 999px; background: var(--statut-attente); color: var(--couleur-sur-statut); font-size: 0.72rem; font-weight: 700; }
.actions { display: flex; justify-content: flex-end; margin-bottom: 0.75rem; }
.pied { display: flex; justify-content: space-between; align-items: center; margin-top: 0.9rem; }
.note { margin: 0; color: var(--texte-secondaire); font-size: 0.85rem; }
.icone { border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); cursor: pointer; padding: 0.15rem 0.5rem; color: var(--texte-secondaire); }
.champ { display: block; font-weight: 600; font-size: 0.9rem; margin-bottom: 0.3rem; }
input[type='text'] { width: 100%; font: inherit; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.apercu { margin: 0.6rem 0; padding-left: 1.2rem; color: var(--texte-secondaire); }
</style>
