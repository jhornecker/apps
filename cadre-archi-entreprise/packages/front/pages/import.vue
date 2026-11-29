<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { Colonne } from '~/components/socle/Tableau.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { lireErreurApi, type ActionConfig } from '~/utils/actions'

/**
 * Import et revue (architecte) : gabarits, dépôt du classeur, revue objet par objet (corriger, valider, rejeter, fusionner),
 * validation en lot des objets sans erreur. Rien n'entre dans le référentiel avant la validation.
 */
type Erreur = { colonne: string; code: string }
type Doublon = { nature: string; avec: string }
type Objet = { cle: string; type: string; ligne: number; id: string; statut: string; brut: Record<string, string>; erreurs: Erreur[]; doublons: Doublon[]; integreAvec: string | null }
type Lot = { id: string; fichier: string; auteur: string; deposeLe: string; objets: Objet[] }
type Resume = { id: string; fichier: string; deposeLe: string; total: number; aRevoir: number; valides: number; rejetes: number; fusionnes: number }
const GABARITS = ['regles', 'gaps-enjeux', 'initiatives', 'applications'] as const

const { t, te } = useI18n()
const { date } = useFormat()
const { aRole, etat: session } = useSession()
const api = useApi()
const lots = ref<readonly Resume[]>([])
const lot = ref<Lot | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const message = ref('')
const occupe = ref(false)
const action = ref<{ config: ActionConfig; idObjet?: string } | undefined>(undefined)
const peut = computed(() => aRole('architecte'))

const chargerLots = async (): Promise<void> => {
  try {
    lots.value = await api.lire<Resume[]>('import/lots')
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const ouvrirLot = async (id: string): Promise<void> => {
  message.value = ''
  try {
    lot.value = await api.lire<Lot>(`import/lots/${encodeURIComponent(id)}`)
  } catch (e) {
    message.value = messageErreur(e)
  }
}
const messageErreur = (e: unknown): string => {
  const code = lireErreurApi(e)
  if (code.code === 'import_refuse') return t('import.refuse')
  return te(`erreur.${code.code}`) ? t(`erreur.${code.code}`, { champ: code.chemin ?? '' }) : t('erreur.generique')
}
watch(peut, (v) => { if (v) void chargerLots() }, { immediate: true })

const base64 = (octets: Uint8Array): string => {
  let s = ''
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCharCode(...octets.subarray(i, i + 0x8000))
  return btoa(s)
}
const deposer = async (e: Event): Promise<void> => {
  const champ = e.target as HTMLInputElement
  const f = champ.files?.[0]
  if (!f || occupe.value) return
  occupe.value = true
  message.value = ''
  try {
    const cree = await api.ecrire<Lot>('commandes/importerDocuments', 'POST', { nom: f.name, contenuBase64: base64(new Uint8Array(await f.arrayBuffer())) })
    lot.value = cree
    await chargerLots()
  } catch (err) {
    message.value = messageErreur(err)
  } finally {
    occupe.value = false
    champ.value = ''
  }
}
const apres = async (): Promise<void> => {
  action.value = undefined
  if (lot.value) await ouvrirLot(lot.value.id)
  await chargerLots()
}
const direct = async (commande: string, corps: Record<string, unknown>): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    await api.ecrire(`commandes/${commande}`, 'POST', corps)
    await apres()
  } catch (e) {
    message.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}
const validable = (o: Objet): boolean => o.statut === 'a_revoir' && o.erreurs.length === 0 && !o.doublons.some((d) => d.nature === 'id_referentiel')
const validerTout = (): Promise<void> => (lot.value ? direct('validerObjetsImportes', { lot: lot.value.id, cles: lot.value.objets.filter(validable).map((o) => o.cle) }) : Promise.resolve())
const corriger = (o: Objet): void => {
  if (!lot.value) return
  action.value = {
    config: {
      cle: 'import_corriger',
      commande: 'corrigerObjetImporte',
      roles: ['architecte'],
      constantes: { lot: lot.value.id, cle: o.cle },
      champs: (o.erreurs.length > 0 ? [...new Set(o.erreurs.map((e) => e.colonne))] : Object.keys(o.brut)).map((c) => ({ cle: `corrections.${c}`, kind: 'texte' as const, defaut: o.brut[c] ?? '' })),
    },
  }
}
const fusionner = (o: Objet): void => {
  if (!lot.value) return
  action.value = { config: { cle: 'import_fusionner', commande: 'fusionnerObjetImporte', roles: ['architecte'], constantes: { lot: lot.value.id, cle: o.cle }, champs: [{ cle: 'avec', kind: 'reference', types: [o.type as TypeObjet], requis: true }] } }
}

const colonnes = computed<Colonne[]>(() => [
  { cle: 'ligne', libelle: t('import.ligne') },
  { cle: 'type', libelle: t('import.type') },
  { cle: 'id', libelle: t('fiche.champ.id') },
  { cle: 'problemes', libelle: t('import.problemes'), tri: false },
  { cle: 'statutTexte', libelle: t('fiche.champ.statut') },
  { cle: 'actions', libelle: t('action.actions'), tri: false },
])
const lignes = computed(() =>
  (lot.value?.objets ?? []).map((o) => ({
    ...o,
    type: t(`fiche.type.${o.type}`),
    statutTexte: t(`import.statut.${o.statut}`),
    problemes: [...o.erreurs.map((e) => `${e.colonne} : ${t(`import.erreur.${e.code}`)}`), ...o.doublons.map((d) => `${t(`import.doublon.${d.nature}`)} (${d.avec})`)].join(' ; '),
  })),
)
const objetDe = (cle: unknown): Objet | undefined => lot.value?.objets.find((o) => o.cle === cle)
</script>

<template>
  <Chargement v-if="!session.chargee || (peut && etat === 'chargement')" />
  <EtatVide
    v-else-if="!peut"
    :titre="t('import.reserve_titre')"
    :texte="t('import.reserve_texte')"
  />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="chargerLots"
  />
  <div
    v-else
    class="import"
  >
    <p
      v-if="message"
      role="alert"
      class="erreur"
    >
      {{ message }}
    </p>
    <div class="deux">
      <Carte :titre="t('import.gabarits')">
        <p class="aide">
          {{ t('import.gabarits_aide') }}
        </p>
        <ul>
          <li
            v-for="g in GABARITS"
            :key="g"
          >
            <a :href="`/api/gabarits/${g}?langue=fr`">{{ t(`import.gabarit.${g}`) }}</a>
          </li>
        </ul>
      </Carte>
      <Carte :titre="t('import.depot')">
        <p class="aide">
          {{ t('import.depot_aide') }}
        </p>
        <label class="depot">
          <span>{{ occupe ? t('import.envoi') : t('import.choisir') }}</span>
          <input
            type="file"
            accept=".xlsx"
            :disabled="occupe"
            @change="deposer"
          >
        </label>
      </Carte>
    </div>
    <Carte :titre="t('import.lots')">
      <EtatVide
        v-if="lots.length === 0"
        :titre="t('import.aucun_lot')"
        :texte="t('import.aucun_lot_texte')"
      />
      <ul
        v-else
        class="lots"
      >
        <li
          v-for="l in lots"
          :key="l.id"
        >
          <button
            type="button"
            :aria-current="lot?.id === l.id ? 'true' : undefined"
            @click="ouvrirLot(l.id)"
          >
            <span class="id">{{ l.id }}</span> {{ l.fichier }} · {{ date(l.deposeLe, 'long') }}
          </button>
          <Pill
            :libelle="t('import.a_revoir', { n: l.aRevoir })"
            :couleur="l.aRevoir > 0 ? 'attente' : 'conforme'"
          />
        </li>
      </ul>
    </Carte>
    <Carte
      v-if="lot"
      :titre="t('import.revue', { lot: lot.id })"
    >
      <template #action>
        <button
          type="button"
          class="principal"
          :disabled="occupe || !lot.objets.some(validable)"
          @click="validerTout"
        >
          {{ t('import.valider_tout') }}
        </button>
      </template>
      <Tableau
        :colonnes="colonnes"
        :lignes="lignes"
        cle-ligne="cle"
        filtrable
      >
        <template #cell-id="{ valeur }">
          {{ valeur }}
        </template>
        <template #cell-actions="{ ligne }">
          <div
            v-if="objetDe(ligne['cle'])?.statut === 'a_revoir'"
            class="actions"
          >
            <button
              type="button"
              :disabled="occupe || !validable(objetDe(ligne['cle']) as Objet)"
              @click="direct('validerObjetImporte', { lot: lot.id, cle: String(ligne['cle']) })"
            >
              {{ t('import.valider') }}
            </button>
            <button
              type="button"
              @click="corriger(objetDe(ligne['cle']) as Objet)"
            >
              {{ t('import.corriger') }}
            </button>
            <button
              type="button"
              @click="fusionner(objetDe(ligne['cle']) as Objet)"
            >
              {{ t('import.fusionner') }}
            </button>
            <button
              type="button"
              :disabled="occupe"
              @click="direct('rejeterObjetImporte', { lot: lot.id, cle: String(ligne['cle']) })"
            >
              {{ t('import.rejeter') }}
            </button>
          </div>
          <IdLink
            v-else-if="objetDe(ligne['cle'])?.integreAvec"
            :id="String(objetDe(ligne['cle'])?.integreAvec)"
          />
        </template>
      </Tableau>
    </Carte>
    <FormulaireCommande
      v-if="action"
      :action="action.config"
      @fait="apres"
      @ferme="action = undefined"
    />
  </div>
</template>

<style scoped>
.import { display: grid; gap: 1.25rem; }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(18rem, 1fr)); gap: 1.25rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
ul { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.4rem; }
.lots { list-style: none; padding: 0; }
.lots li { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; }
.lots button { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; text-align: left; }
.id { font-family: var(--police-mono); }
.depot { display: grid; gap: 0.4rem; justify-items: start; }
.actions { display: flex; flex-wrap: wrap; gap: 0.35rem; }
button { font: inherit; }
.actions button, .principal { padding: 0.25rem 0.7rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.actions button:disabled, .principal:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
