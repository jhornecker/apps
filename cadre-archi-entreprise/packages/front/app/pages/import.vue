<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useApiImport } from '~/api/import'
import { useI18n } from 'vue-i18n'
import SignalAgent from '~/components/import/SignalAgent.vue'
import type { Colonne } from '~/components/socle/Tableau.vue'
import type { TypeObjet } from '~/composables/useI18nStatut'
import { lireErreurApi, type ActionConfig } from '~/utils/actions'
import {
  circuitDuDepot, compter, EXTENSIONS_DEPOT, filtrer, FILTRES, objetArbitrable, repartition, sansAlerte, titreDe, validable,
  type FiltreImport, type LotApi, type ObjetImporteApi, type ResumeLotApi,
} from '~/utils/import'
import MessageErreur from '~/components/socle/MessageErreur.vue'

/**
 * Import et revue (architecte) : dépôt de documents (pptx, docx, pdf, md : l'assistant propose des objets) ou d'un classeur de
 * gabarit (sans IA), zone de préparation, revue objet par objet (accepter, corriger, fusionner, arbitrer par ADR, rejeter),
 * filtres par signal. Rien n'entre dans le référentiel avant l'acceptation. Les textes des documents sont des données : affichés
 * échappés, jamais en HTML.
 */
const GABARITS = ['regles', 'gaps-enjeux', 'initiatives', 'applications', 'collecte'] as const

const { t, te } = useI18n()
const { date } = useFormat()
const { aRole, etat: session } = useSession()
const api = useApiImport()
const lots = ref<readonly ResumeLotApi[]>([])
const lot = ref<LotApi | undefined>(undefined)
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
const message = ref('')
const info = ref('')
const occupe = ref(false)
/** Les documents déposés décrivent l'arborescence des capacités métier : l'assistant ne propose alors que des capacités (L2-E01-F02). */
const capacites = ref(false)
const filtre = ref<FiltreImport>('tous')
const action = ref<{ config: ActionConfig } | undefined>(undefined)
const peut = computed(() => aRole('architecte'))

const messageErreur = (e: unknown): string => {
  const code = lireErreurApi(e)
  if (code.code === 'import_refuse') return te(`import.refus.${String(code.raison ?? '')}`) ? t(`import.refus.${String(code.raison)}`) : t('import.refuse')
  if (code.code === 'validation' && code.detail === 'sortie_assistant_invalide') return t('import.sortie_invalide')
  if (code.code === 'validation' && code.detail?.startsWith('assistant_erreur') === true) return t('import.assistant_erreur', { detail: code.detail })
  return te(`erreur.${code.code}`) ? t(`erreur.${code.code}`, { champ: code.chemin ?? '' }) : t('erreur.generique')
}
const chargerLots = async (): Promise<void> => {
  try {
    lots.value = await api.lireLotsImport()
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
const ouvrirLot = async (id: string): Promise<void> => {
  message.value = ''
  info.value = ''
  try {
    lot.value = await api.lireLotImport({ id })
    filtre.value = 'tous'
  } catch (e) {
    message.value = messageErreur(e)
  }
}
watch(peut, (v) => { if (v) void chargerLots() }, { immediate: true })

const base64 = (octets: Uint8Array): string => {
  let s = ''
  for (let i = 0; i < octets.length; i += 0x8000) s += String.fromCodePoint(...octets.subarray(i, i + 0x8000))
  return btoa(s)
}
const encoder = async (f: File): Promise<{ nom: string; contenuBase64: string }> => ({ nom: f.name, contenuBase64: base64(new Uint8Array(await f.arrayBuffer())) })

const deposer = async (fichiers: File[]): Promise<void> => {
  if (occupe.value) return
  message.value = ''
  info.value = ''
  const circuit = circuitDuDepot(fichiers.map((f) => f.name))
  if (circuit === 'melange' || circuit === 'trop') {
    message.value = t(`import.depot_${circuit}`)
    return
  }
  occupe.value = true
  try {
    if (circuit === 'gabarit') {
      const [f] = fichiers
      lot.value = await api.importerDocuments(await encoder(f as File))
    } else {
      const r = await api.extraireDepuisDocuments({ documents: await Promise.all(fichiers.map(encoder)), ...(capacites.value ? { types: ['capacite'] } : {}) })
      if (r.degrade || r.lot === null) info.value = t('import.degrade')
      else {
        lot.value = r.lot
        filtre.value = 'tous'
      }
    }
    await chargerLots()
  } catch (e) {
    message.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}
const refuses = (noms: string[]): void => {
  message.value = t('depot.refuses', { noms: noms.join(', ') })
}

const apres = async (): Promise<void> => {
  action.value = undefined
  if (lot.value) await ouvrirLot(lot.value.id)
  await chargerLots()
}
const direct = async (commande: () => Promise<unknown>): Promise<void> => {
  occupe.value = true
  message.value = ''
  try {
    await commande()
    await apres()
  } catch (e) {
    message.value = messageErreur(e)
  } finally {
    occupe.value = false
  }
}
const objets = computed<ObjetImporteApi[]>(() => lot.value?.objets ?? [])
const comptes = computed(() => compter(objets.value))
const accepterSansAlerte = (): Promise<void> => {
  const id = lot.value?.id
  return id === undefined ? Promise.resolve() : direct(() => api.validerObjetsImportes({ lot: id, cles: objets.value.filter(sansAlerte).map((o) => o.cle) }))
}
const validerUn = (cle: unknown): Promise<void> => {
  const id = lot.value?.id
  return id === undefined ? Promise.resolve() : direct(() => api.validerObjetImporte({ lot: id, cle: String(cle) }))
}
const rejeterUn = (cle: unknown): Promise<void> => {
  const id = lot.value?.id
  return id === undefined ? Promise.resolve() : direct(() => api.rejeterObjetImporte({ lot: id, cle: String(cle) }))
}
const corriger = (o: ObjetImporteApi): void => {
  if (!lot.value) return
  const reservees = o.origine === 'assistant' ? ['id', 'statut'] : []
  const colonnesErreur = [...new Set(o.erreurs.map((e) => e.colonne))]
  action.value = {
    config: {
      cle: 'import_corriger',
      commande: 'corrigerObjetImporte',
      roles: ['architecte'],
      constantes: { lot: lot.value.id, cle: o.cle },
      champs: (colonnesErreur.length > 0 ? colonnesErreur : Object.keys(o.brut).filter((c) => !reservees.includes(c))).map((c) => ({ cle: `corrections.${c}`, kind: 'texte' as const, defaut: o.brut[c] ?? '' })),
    },
  }
}
const fusionner = (o: ObjetImporteApi): void => {
  if (!lot.value) return
  action.value = { config: { cle: 'import_fusionner', commande: 'fusionnerObjetImporte', roles: ['architecte'], constantes: { lot: lot.value.id, cle: o.cle }, champs: [{ cle: 'avec', kind: 'reference', types: [o.type as TypeObjet], requis: true }] } }
}
const arbitrer = (o: ObjetImporteApi): void => {
  if (!lot.value) return
  action.value = { config: { cle: 'import_arbitrer', commande: 'arbitrerObjetImporteParAdr', roles: ['architecte'], constantes: { lot: lot.value.id, cle: o.cle }, champs: [{ cle: 'decideur', kind: 'texte', requis: true }, { cle: 'titre', kind: 'texte' }] } }
}

const colonnes = computed<Colonne[]>(() => [
  { cle: 'typeTexte', libelle: t('import.type') },
  { cle: 'titre', libelle: t('import.objet') },
  { cle: 'sourceTexte', libelle: t('import.source') },
  { cle: 'signauxTexte', libelle: t('import.signal_agent'), tri: false },
  { cle: 'actions', libelle: t('action.actions'), tri: false, filtre: false },
])
const lignes = computed(() =>
  filtrer(objets.value, filtre.value).map((o) => ({
    ...o,
    typeTexte: t(`fiche.type.${o.type}`),
    titre: titreDe(o),
    sourceTexte: o.source ? `${o.source.document} · ${o.source.repere}` : `${o.feuille} · ${t('import.ligne')} ${String(o.ligne)}`,
    signauxTexte: [...o.signaux.map((s) => t(`import.signal.${s.nature}`)), ...o.erreurs.map((e) => e.colonne)].join(' '),
  })),
)
const objetDe = (cle: unknown): ObjetImporteApi | undefined => objets.value.find((o) => o.cle === cle)
const libelleFiltre = (f: FiltreImport): string => (f === 'tous' ? t('import.filtre.tous', { n: comptes.value.tous }) : t(`import.filtre.${f}`, { n: comptes.value[f] }))
const types = computed(() => repartition(objets.value))
const bilan = computed(() => ({
  valides: objets.value.filter((o) => o.statut === 'valide' || o.statut === 'fusionne').length,
  aRevoir: objets.value.filter((o) => o.statut === 'a_revoir').length,
  arbitres: objets.value.filter((o) => o.statut === 'arbitre').length,
}))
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
    <MessageErreur
      :message="message"
    />
    <p
      v-if="info"
      role="status"
      class="info"
    >
      {{ info }}
    </p>
    <div class="colonnes">
      <div class="gauche">
        <ZoneDepot
          :acceptees="EXTENSIONS_DEPOT"
          :occupe="occupe"
          multiple
          @fichiers="deposer"
          @refus="refuses"
        />
        <p class="aide">
          {{ occupe ? t('import.envoi') : t('import.depot_aide') }}
        </p>
        <label class="option">
          <input
            v-model="capacites"
            type="checkbox"
            :disabled="occupe"
          >
          {{ t('import.depot_capacites') }}
        </label>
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
        <Carte :titre="t('import.documents')">
          <EtatVide
            v-if="!lot || lot.documents.length === 0"
            :titre="t('import.aucun_document')"
            :texte="t('import.aucun_document_texte')"
          />
          <ul
            v-else
            class="documents"
          >
            <li
              v-for="d in lot.documents"
              :key="d.nom"
            >
              <span class="nom">{{ d.nom }}</span>
              <Pill
                :libelle="d.format === 'xlsx' ? t('import.document.gabarit') : t('import.document.analyse')"
                :couleur="d.format === 'xlsx' ? 'brouillon' : 'conforme'"
              />
            </li>
          </ul>
          <p
            v-if="lot?.modele"
            class="trace"
          >
            {{ t('import.trace', { modele: lot.modele, version: lot.versionPrompt ?? '' }) }}
          </p>
        </Carte>
        <Carte :titre="t('import.proposes')">
          <EtatVide
            v-if="types.length === 0"
            :titre="t('import.aucun_objet')"
            :texte="t('import.aucun_objet_texte')"
          />
          <template v-else>
            <dl class="comptes">
              <div
                v-for="c in types"
                :key="c.type"
              >
                <dt>{{ t(`fiche.type.${c.type}`) }}</dt>
                <dd>{{ c.n }}</dd>
              </div>
            </dl>
            <p class="trace">
              {{ t('import.bilan', { valides: bilan.valides, aRevoir: bilan.aRevoir, arbitres: bilan.arbitres }) }}
            </p>
          </template>
        </Carte>
        <Carte :titre="t('import.gabarits')">
          <p class="aide">
            {{ t('import.gabarits_aide') }}
          </p>
          <ul>
            <li
              v-for="g in GABARITS"
              :key="g"
            >
              <a :href="`/api/templates/${g}?langue=fr`">{{ t(`import.gabarit.${g}`) }}</a>
            </li>
          </ul>
        </Carte>
      </div>
      <Carte
        class="droite"
        :titre="lot ? t('import.revue', { lot: lot.id }) : t('import.revue_titre')"
      >
        <template #action>
          <button
            v-if="lot"
            type="button"
            class="principal"
            :disabled="occupe || !objets.some(sansAlerte)"
            @click="accepterSansAlerte"
          >
            {{ t('import.accepter_sans_alerte') }}
          </button>
        </template>
        <EtatVide
          v-if="!lot"
          :titre="t('import.choisir_lot')"
          :texte="t('import.choisir_lot_texte')"
        />
        <template v-else>
          <div
            class="filtres"
            role="group"
            :aria-label="t('import.filtres')"
          >
            <button
              v-for="f in FILTRES"
              :key="f"
              type="button"
              class="filtre"
              :class="[`filtre--${f}`, { actif: filtre === f }]"
              :aria-pressed="filtre === f"
              @click="filtre = f"
            >
              {{ libelleFiltre(f) }}
            </button>
          </div>
          <EtatVide
            v-if="objets.length === 0"
            :titre="t('import.aucun_objet')"
            :texte="t('import.aucun_objet_propose')"
          />
          <Tableau
            v-else
            :colonnes="colonnes"
            :lignes="lignes"
            cle-ligne="cle"
            filtrable
          >
            <template #cell-typeTexte="{ ligne }">
              <Pill
                :libelle="String(ligne['typeTexte'])"
                couleur="brouillon"
              />
            </template>
            <template #cell-sourceTexte="{ ligne }">
              <span
                class="source"
                :title="objetDe(ligne['cle'])?.source?.extrait"
              >{{ ligne['sourceTexte'] }}</span>
            </template>
            <template #cell-signauxTexte="{ ligne }">
              <SignalAgent
                v-if="objetDe(ligne['cle'])"
                :objet="objetDe(ligne['cle']) as ObjetImporteApi"
              />
            </template>
            <template #cell-actions="{ ligne }">
              <div
                v-if="objetDe(ligne['cle'])?.statut === 'a_revoir'"
                class="actions"
              >
                <button
                  type="button"
                  class="accepter"
                  :disabled="occupe || !validable(objetDe(ligne['cle']) as ObjetImporteApi)"
                  @click="validerUn(ligne['cle'])"
                >
                  {{ t('import.accepter') }}
                </button>
                <button
                  type="button"
                  @click="corriger(objetDe(ligne['cle']) as ObjetImporteApi)"
                >
                  {{ t('import.corriger') }}
                </button>
                <button
                  type="button"
                  @click="fusionner(objetDe(ligne['cle']) as ObjetImporteApi)"
                >
                  {{ t('import.fusionner') }}
                </button>
                <button
                  v-if="objetArbitrable(objetDe(ligne['cle']) as ObjetImporteApi)"
                  type="button"
                  @click="arbitrer(objetDe(ligne['cle']) as ObjetImporteApi)"
                >
                  {{ t('import.arbitrer') }}
                </button>
                <button
                  type="button"
                  :disabled="occupe"
                  @click="rejeterUn(ligne['cle'])"
                >
                  {{ t('import.rejeter') }}
                </button>
              </div>
              <span
                v-else
                class="issue"
              >
                <Pill
                  :libelle="t(`import.statut.${String(ligne['statut'])}`)"
                  :couleur="ligne['statut'] === 'rejete' ? 'brouillon' : ligne['statut'] === 'arbitre' ? 'nuance' : 'conforme'"
                />
                <IdLink
                  v-if="objetDe(ligne['cle'])?.integreAvec"
                  :id="String(objetDe(ligne['cle'])?.integreAvec)"
                />
                <IdLink
                  v-else-if="objetDe(ligne['cle'])?.adr"
                  :id="String(objetDe(ligne['cle'])?.adr)"
                />
              </span>
            </template>
          </Tableau>
        </template>
      </Carte>
    </div>
    <FormulaireCommande
      v-if="action"
      :action="action.config"
      @fait="apres"
      @ferme="action = undefined"
    />
  </div>
</template>

<style scoped>
.import { display: grid; gap: 1rem; }
@media (max-width: 56.25rem) { .import { grid-template-columns: minmax(0, 1fr); } }
.colonnes { display: grid; grid-template-columns: minmax(16rem, 22rem) minmax(0, 1fr); gap: 1.25rem; align-items: start; }
.gauche { display: grid; gap: 1rem; min-width: 0; }
@media (max-width: 56.25rem) { .gauche { grid-template-columns: minmax(0, 1fr); } }
.droite { min-width: 0; }
@media (max-width: 62rem) { .colonnes { grid-template-columns: minmax(0, 1fr); } }
.option { display: flex; gap: 0.5rem; align-items: center; margin: 0 0 0.75rem; font-size: 0.875rem; }
.aide { margin: 0 0 0.75rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.trace { margin: 0.75rem 0 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.erreur { margin: 0; }
.info { margin: 0; color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
ul { margin: 0; padding-left: 1.2rem; display: grid; gap: 0.4rem; }
@media (max-width: 56.25rem) { ul { grid-template-columns: minmax(0, 1fr); } }
.lots, .documents { list-style: none; padding: 0; }
.lots li, .documents li { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; justify-content: space-between; }
.lots button { font: inherit; background: none; border: 0; padding: 0; color: var(--couleur-accent); cursor: pointer; text-align: left; overflow-wrap: anywhere; }
.id { font-family: var(--police-mono); }
.nom { overflow-wrap: anywhere; }
.comptes { margin: 0; display: grid; gap: 0.35rem; }
@media (max-width: 56.25rem) { .comptes { grid-template-columns: minmax(0, 1fr); } }
.comptes div { display: flex; justify-content: space-between; }
.comptes dt { color: var(--texte); }
.comptes dd { margin: 0; font-weight: 600; }
.filtres { display: flex; flex-wrap: wrap; gap: 0.5rem; margin-bottom: 0.75rem; }
.filtre { font: inherit; font-size: 0.8125rem; font-weight: 600; padding: 0.15rem 0.7rem; border-radius: 999px; border: 1px solid transparent; cursor: pointer; color: var(--texte); background: var(--surface-douce); }
.filtre--contradiction { background: color-mix(in srgb, var(--statut-ecart) 16%, var(--surface)); }
.filtre--doublon { background: color-mix(in srgb, var(--statut-attente) 16%, var(--surface)); }
.filtre--lien_suppose { background: color-mix(in srgb, var(--statut-brouillon) 16%, var(--surface)); }
.filtre.actif { border-color: var(--couleur-accent); }
.source { color: var(--texte-secondaire); overflow-wrap: anywhere; }
.issue { display: inline-flex; flex-wrap: wrap; gap: 0.35rem; align-items: center; }
.actions { display: flex; flex-wrap: wrap; gap: 0.35rem; }
button { font: inherit; }
.actions button, .principal { padding: 0.25rem 0.7rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--surface); color: var(--couleur-accent); cursor: pointer; }
.actions .accepter, .principal { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.actions button:disabled, .principal:disabled { opacity: 0.5; cursor: not-allowed; }
</style>
