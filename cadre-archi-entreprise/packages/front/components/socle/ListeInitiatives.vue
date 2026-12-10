<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import ListeObjets from '~/components/socle/ListeObjets.vue'
import { useTagsParc } from '~/composables/useTagsParc'
import { telechargerTexte, versCsv, type ColonneExport } from '~/utils/export-tableau'
import type { ReponseEnjeuxServis } from '~/utils/enjeux-servis'
import { LISTES } from '~/utils/listes'
import { cleTag, famillesDuParc, valeursDeFamille } from '~/utils/tags'

/**
 * Liste des initiatives avec les tags en facettes : une colonne par famille choisie (sélecteur « Colonnes »), des filtres « famille : valeur », la colonne
 * « Enjeux servis » et l'export (CSV) des lignes filtrées et des colonnes affichées. Les droits sont ceux du serveur : la liste ne contient que les initiatives
 * que l'utilisateur peut voir, et l'export part de ce qui est affiché. SIMULÉ en maquette : la colonne Enjeux servis (liens directs) et l'export Excel (.xlsx).
 */
const { t } = useI18n()
const api = useApi()
const { parc, etat, charger } = useTagsParc()
const familles = computed(() => famillesDuParc(parc.value))
const choisies = ref<readonly string[] | undefined>(undefined)
const affichees = computed(() => choisies.value ?? familles.value.slice(0, 3).map((f) => f.famille))
const avecEnjeux = ref(true)
/** Colonnes propres au type que le sélecteur peut masquer ; celles qui encombrent l'écran sont masquées au départ (elles restent dans la fiche et l'export si cochées). */
const NATIVES = computed(() => (LISTES['initiatives']?.colonnes ?? []).map((c) => c.cle))
const MASQUEES_AU_DEPART = ['sponsor', 'categorie', 'completude', 'classement', 'dateSouhaitee', 'echeance']
const masquees = ref<ReadonlySet<string>>(new Set(MASQUEES_AU_DEPART))
const basculerNative = (cle: string): void => {
  const s = new Set(masquees.value)
  if (s.has(cle)) s.delete(cle)
  else s.add(cle)
  masquees.value = s
}
const panneau = ref<'colonnes' | 'export' | 'filtre' | undefined>(undefined)
const bascule = (p: 'colonnes' | 'export' | 'filtre'): void => { panneau.value = panneau.value === p ? undefined : p }
const basculerFamille = (famille: string): void => {
  const cur = new Set(affichees.value)
  if (cur.has(famille)) cur.delete(famille)
  else cur.add(famille)
  choisies.value = familles.value.map((f) => f.famille).filter((f) => cur.has(f))
}

type Filtre = { famille: string; valeur: string }
const filtres = ref<readonly Filtre[]>([])
const nouvelleFamille = ref('')
const nouvelleValeur = ref('')
const valeursPossibles = computed(() => familles.value.find((f) => f.famille === nouvelleFamille.value)?.valeurs ?? [])
const ajouterFiltre = (): void => {
  if (nouvelleFamille.value === '' || nouvelleValeur.value === '') return
  const f = { famille: nouvelleFamille.value, valeur: nouvelleValeur.value }
  if (!filtres.value.some((x) => cleTag(x.famille) === cleTag(f.famille) && cleTag(x.valeur) === cleTag(f.valeur))) filtres.value = [...filtres.value, f]
  nouvelleValeur.value = ''
}
const retirerFiltre = (f: Filtre): void => { filtres.value = filtres.value.filter((x) => x !== f) }
/** Une valeur au sein d'une famille suffit (OU) ; toutes les familles filtrées doivent correspondre (ET). */
const idsVisibles = computed<ReadonlySet<string> | undefined>(() => {
  if (filtres.value.length === 0) return undefined
  const parFamille = new Map<string, Set<string>>()
  for (const f of filtres.value) parFamille.set(cleTag(f.famille), (parFamille.get(cleTag(f.famille)) ?? new Set()).add(cleTag(f.valeur)))
  return new Set(Object.entries(parc.value).filter(([, tags]) => [...parFamille.entries()].every(([fam, vals]) => {
    const famille = filtres.value.find((x) => cleTag(x.famille) === fam)?.famille ?? fam
    return valeursDeFamille(tags, famille).some((v) => vals.has(cleTag(v)))
  })).map(([id]) => id))
})

/** Enjeux servis par initiative : SIMULÉ en maquette (route absente du vrai serveur : la colonne n'apparaît alors pas). */
const enjeux = ref<Readonly<Record<string, string>> | undefined>(undefined)
onMounted(async () => {
  await charger()
  try {
    const ids = Object.keys(parc.value)
    const reponses = await Promise.all(ids.map((id) => api.lire<ReponseEnjeuxServis>(`enjeux-servis?initiative=${encodeURIComponent(id)}`)))
    enjeux.value = Object.fromEntries(ids.map((id, i) => [id, (reponses[i]?.lignes ?? []).map((l) => (l.lien === 'direct' ? l.code : `${l.code} (${t('enjeux.servis.lien.via_gap').toLowerCase()})`)).join(' · ')]))
  } catch {
    enjeux.value = undefined
  }
})
const supplements = computed(() => {
  const cols = [
    ...(avecEnjeux.value && enjeux.value !== undefined ? [{ cle: 'enjeuxServis', libelle: t('tags.liste.enjeux') }] : []),
    ...affichees.value.map((f, i) => ({ cle: `tag_${i}`, libelle: f })),
  ]
  const valeurs: Record<string, Record<string, string>> = {}
  for (const [id, tags] of Object.entries(parc.value)) {
    valeurs[id] = { enjeuxServis: enjeux.value?.[id] ?? '', ...Object.fromEntries(affichees.value.map((f, i) => [`tag_${i}`, valeursDeFamille(tags, f).join(', ')])) }
  }
  return { colonnes: cols, valeurs }
})

const vue = ref<{ colonnes: readonly ColonneExport[]; lignes: readonly Readonly<Record<string, string>>[] }>({ colonnes: [], lignes: [] })
const message = ref('')
const exporter = (format: 'csv' | 'xlsx'): void => {
  if (format === 'xlsx') { message.value = t('tags.liste.xlsx_indisponible'); return }
  message.value = ''
  telechargerTexte(`${t('tags.liste.fichier')}-${new Date().toISOString().slice(0, 10)}.csv`, versCsv(vue.value.colonnes, vue.value.lignes), 'text/csv')
  panneau.value = undefined
}
const CROIX = '×'
const GLYPHE_COLONNES = '▦'
const GLYPHE_EXPORT = '⭳'
const FLECHE = '▾'
</script>

<template>
  <ListeObjets
    rubrique="initiatives"
    :supplements="supplements"
    :ids-visibles="idsVisibles"
    :masquees="masquees"
    :filtres-page="filtres.length"
    @affichage="vue = $event"
  >
    <template #filtres>
      <div class="tags-filtres">
        <span class="legende">{{ t('tags.liste.filtre_etiquette') }}</span>
        <p
          v-if="etat === 'chargement'"
          class="note"
        >
          {{ t('tags.liste.chargement') }}
        </p>
        <ul
          v-if="filtres.length > 0"
          class="pastilles"
        >
          <li
            v-for="f in filtres"
            :key="f.famille + f.valeur"
            class="pastille"
          >
            <span class="famille">{{ f.famille }} :</span>{{ f.valeur }}
            <button
              type="button"
              :aria-label="t('tags.liste.filtre_retirer', { tag: `${f.famille} : ${f.valeur}` })"
              @click="retirerFiltre(f)"
            >
              {{ CROIX }}
            </button>
          </li>
        </ul>
        <div class="ajout">
          <select
            v-model="nouvelleFamille"
            :aria-label="t('tags.liste.filtre_famille')"
            @change="nouvelleValeur = ''"
          >
            <option value="">
              {{ t('tags.liste.filtre_famille') }}
            </option>
            <option
              v-for="f in familles"
              :key="f.famille"
              :value="f.famille"
            >
              {{ f.famille }}
            </option>
          </select>
          <select
            v-model="nouvelleValeur"
            :aria-label="t('tags.liste.filtre_valeur')"
            :disabled="nouvelleFamille === ''"
            @change="ajouterFiltre"
          >
            <option value="">
              {{ t('tags.liste.filtre_valeur') }}
            </option>
            <option
              v-for="v in valeursPossibles"
              :key="v.valeur"
              :value="v.valeur"
            >
              {{ v.valeur }} ({{ v.nombre }})
            </option>
          </select>
        </div>
      </div>
    </template>
    <template #outils>
      <div class="menu">
        <button
          type="button"
          class="declencheur"
          :aria-expanded="panneau === 'colonnes'"
          @click="bascule('colonnes')"
        >
          {{ GLYPHE_COLONNES }} {{ t('tags.liste.colonnes') }} {{ FLECHE }}
        </button>
        <div
          v-if="panneau === 'colonnes'"
          class="panneau"
          role="group"
          :aria-label="t('tags.liste.colonnes_etiquette')"
        >
          <p class="rubrique">
            {{ t('tags.liste.familles') }}
          </p>
          <label
            v-for="f in familles"
            :key="f.famille"
          >
            <input
              type="checkbox"
              :checked="affichees.includes(f.famille)"
              @change="basculerFamille(f.famille)"
            >
            {{ f.famille }} <span class="note">· {{ t('tags.liste.valeurs', f.valeurs.length) }}</span>
          </label>
          <p class="rubrique">
            {{ t('tags.liste.autres') }}
          </p>
          <label v-if="enjeux !== undefined">
            <input
              v-model="avecEnjeux"
              type="checkbox"
            >
            {{ t('tags.liste.enjeux') }}
          </label>
          <label
            v-for="c in NATIVES"
            :key="c"
          >
            <input
              type="checkbox"
              :checked="!masquees.has(c)"
              @change="basculerNative(c)"
            >
            {{ t(`fiche.champ.${c}`) }}
          </label>
        </div>
      </div>
      <div class="menu">
        <button
          type="button"
          class="declencheur"
          :aria-expanded="panneau === 'export'"
          @click="bascule('export')"
        >
          {{ GLYPHE_EXPORT }} {{ t('tags.liste.exporter') }} {{ FLECHE }}
        </button>
        <div
          v-if="panneau === 'export'"
          class="panneau"
        >
          <button
            type="button"
            class="choix"
            @click="exporter('xlsx')"
          >
            {{ t('tags.liste.exporter_xlsx') }}
          </button>
          <button
            type="button"
            class="choix"
            @click="exporter('csv')"
          >
            {{ t('tags.liste.exporter_csv') }}
          </button>
          <p class="note">
            {{ t('tags.liste.exporter_resume', vue.lignes.length) }}
          </p>
          <p
            v-if="message"
            class="note alerte"
            role="status"
          >
            {{ message }}
          </p>
        </div>
      </div>
    </template>
  </ListeObjets>
</template>

<style scoped>
.menu { position: relative; }
.declencheur { font: inherit; font-weight: 600; padding: 0.4rem 0.9rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.declencheur[aria-expanded='true'] { background: var(--surface-douce); }
.panneau { position: absolute; z-index: 20; top: calc(100% + 0.3rem); left: 0; width: 20rem; padding: 0.7rem 0.9rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon); box-shadow: var(--ombre); display: grid; gap: 0.25rem; }
.panneau label { display: flex; gap: 0.5rem; align-items: center; }
.rubrique { margin: 0.3rem 0 0; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.choix { font: inherit; text-align: left; padding: 0.35rem 0.5rem; border: 0; border-radius: var(--rayon-petit); background: none; color: var(--texte); font-weight: 600; cursor: pointer; }
.choix:hover { background: var(--surface-douce); }
.note { margin: 0.25rem 0 0; color: var(--texte-secondaire); font-size: 0.8rem; }
.alerte { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.legende { display: block; margin-bottom: 0.35rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
.tags-filtres { grid-column: 1 / -1; }
.pastilles { list-style: none; margin: 0 0 0.5rem; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; }
.pastille { display: inline-flex; align-items: center; gap: 0.3rem; padding: 0.1rem 0.6rem; border: 1px solid var(--bordure); border-radius: 999px; background: var(--surface-douce); font-size: 0.85rem; }
.pastille button { border: 0; background: none; color: var(--texte-secondaire); cursor: pointer; font-size: 1rem; padding: 0; }
.famille { color: var(--texte-secondaire); font-weight: 600; }
.ajout { display: flex; gap: 0.6rem; flex-wrap: wrap; }
.ajout select { width: auto; min-width: 12rem; font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
</style>
