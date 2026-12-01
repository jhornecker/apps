<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import TableauClassement from '~/components/priorisation/TableauClassement.vue'
import PastillePriorite from '~/components/socle/PastillePriorite.vue'
import { lireErreurApi } from '~/utils/actions'
import type { DeclasseApi, LignePriorisationApi, NotesWsjfApi, VuePriorisationApi } from '~/utils/priorisation'

/**
 * Écran d'arbitrage (L4-E05-F02 et F03) d'un portefeuille : ses P1 par rang en vigueur puis non classées, un **brouillon de classement**
 * (glisser-déplacer, boutons, clavier) sans effet sur les rangs, les alertes du classement, le WSJF, le classement argumenté de l'assistant,
 * puis la validation qui soumet une décision de priorisation à la prochaine séance du comité. Tout chiffre, toute alerte et tout changement
 * est calculé par le serveur (`GET /priorisation`, évaluation du classement de travail sans rien écrire) ; ce fichier ne fait que de la présentation.
 */
const { t } = useI18n()
const api = useApi()
const route = useRoute()
const session = useSession()
const { parametrage, charger: chargerParametrage, libelle } = useParametrage()

const etat = ref<'chargement' | 'erreur' | 'pret' | 'vide'>('chargement')
const vue = ref<VuePriorisationApi | undefined>(undefined)
const portefeuille = ref(typeof route.query['portefeuille'] === 'string' ? route.query['portefeuille'] : '')
const ordre = ref<string[]>([])
const declasses = ref<DeclasseApi[]>([])
const evaluation = ref<VuePriorisationApi['evaluation'] | undefined>(undefined)
const erreur = ref('')
const info = ref('')
const annonce = ref('')
const occupe = ref(false)
let sequence = 0

const peutClasser = computed(() => session.aRole('architecte'))
const origines = computed(() => parametrage.value.origines)

const lignes = computed(() => new Map<string, LignePriorisationApi>([...(vue.value?.classees ?? []), ...(vue.value?.nonClassees ?? []), ...(vue.value?.autres ?? [])].map((l) => [l.id, l])))
const lignesOrdre = computed(() => ordre.value.flatMap((id) => {
  const l = lignes.value.get(id)
  return l === undefined ? [] : [l]
}))
const lignesDeclassees = computed(() => declasses.value.flatMap((d) => {
  const l = lignes.value.get(d.id)
  return l === undefined ? [] : [{ ...l, cible: d.priorite }]
}))
const autres = computed(() => (vue.value?.autres ?? []).filter((l) => !ordre.value.includes(l.id) && !declasses.value.some((d) => d.id === l.id)))
const rangsProposes = computed(() => new Map(ordre.value.map((id, i) => [id, i + 1])))
const rangsWsjf = computed(() => new Map((vue.value?.ordreWsjf ?? []).filter((id) => (lignes.value.get(id)?.wsjf.score ?? null) !== null).map((id, i) => [id, i + 1])))

const idsVigueur = computed(() => [...(vue.value?.classees ?? []), ...(vue.value?.nonClassees ?? [])].map((l) => l.id))
const referenceOrdre = computed(() => vue.value?.brouillon?.ordre ?? idsVigueur.value)
const referenceDeclasses = computed(() => vue.value?.brouillon?.declasses ?? [])
const cle = (d: readonly DeclasseApi[]): string => d.map((x) => `${x.id}:${x.priorite}`).toSorted((x, y) => Number(x > y) - Number(x < y)).join()
const modifie = computed(() => ordre.value.join() !== referenceOrdre.value.join() || cle(declasses.value) !== cle(referenceDeclasses.value))
const changements = computed(() => evaluation.value?.changements ?? [])
const alertes = computed(() => evaluation.value?.alertes ?? [])

const dire = (e: unknown): void => {
  const err = lireErreurApi(e)
  const cleDetail = `erreur.detail.${err.detail ?? ''}`
  if (t(cleDetail) !== cleDetail) erreur.value = t(cleDetail)
  else if (t(`erreur.${err.code}`) !== `erreur.${err.code}`) erreur.value = t(`erreur.${err.code}`, { champ: err.chemin ?? '' })
  else erreur.value = t('erreur.generique')
}

const requete = (avecClassement: boolean): string => {
  const p = new URLSearchParams({ portefeuille: portefeuille.value })
  if (avecClassement) {
    p.set('ordre', ordre.value.join(','))
    if (declasses.value.length > 0) p.set('declasses', declasses.value.map((d) => `${d.id}:${d.priorite}`).join(','))
  }
  return `priorisation?${p.toString()}`
}

/** Lit l'écran : le classement de travail est celui du brouillon, sinon le classement en vigueur. */
const charger = async (): Promise<void> => {
  await chargerParametrage()
  if (portefeuille.value === '') portefeuille.value = parametrage.value.portefeuilles[0]?.code ?? ''
  if (portefeuille.value === '') {
    etat.value = 'vide'
    return
  }
  try {
    const v = await api.lire<VuePriorisationApi>(requete(false))
    vue.value = v
    ordre.value = [...v.evaluation.ordre]
    declasses.value = [...v.evaluation.declasses]
    evaluation.value = v.evaluation
    etat.value = 'pret'
  } catch {
    etat.value = 'erreur'
  }
}
onMounted(charger)

/** Évalue le classement de travail (changements, alertes) sans rien écrire ; la dernière réponse seule compte. */
const evaluer = async (): Promise<void> => {
  const mien = ++sequence
  if (ordre.value.length === 0) {
    evaluation.value = { ordre: [], declasses: [], depuisBrouillon: false, changements: [], alertes: [] }
    return
  }
  try {
    const v = await api.lire<VuePriorisationApi>(requete(true))
    if (mien === sequence) evaluation.value = v.evaluation
  } catch (e) {
    if (mien === sequence) dire(e)
  }
}
watch([ordre, declasses], () => {
  // Un classement identique à celui que le serveur vient d'évaluer (premier chargement, retour d'un enregistrement) n'est pas réévalué.
  const e = evaluation.value
  if (e?.ordre.join() === ordre.value.join() && cle(e.declasses) === cle(declasses.value)) return
  if (etat.value === 'pret') void evaluer()
}, { deep: true })

const changerPortefeuille = async (code: string): Promise<void> => {
  portefeuille.value = code
  erreur.value = ''
  info.value = ''
  etat.value = 'chargement'
  await charger()
}

const deplacer = (de: number, vers: number): void => {
  const liste = [...ordre.value]
  const [x] = liste.splice(de, 1)
  if (x === undefined) return
  liste.splice(vers, 0, x)
  ordre.value = liste
  annonce.value = t('priorisation.classement.annonce_deplacee', { id: x, position: vers + 1, total: liste.length })
}
const declasser = (id: string, priorite: 'p2' | 'p3'): void => {
  ordre.value = ordre.value.filter((x) => x !== id)
  declasses.value = [...declasses.value.filter((d) => d.id !== id), { id, priorite }]
}
const remettre = (id: string): void => {
  declasses.value = declasses.value.filter((d) => d.id !== id)
  ordre.value = [...ordre.value, id]
}
const promouvoir = (id: string): void => {
  ordre.value = [...ordre.value, id]
}
const reinitialiser = (): void => {
  ordre.value = [...idsVigueur.value]
  declasses.value = []
}

const ecrire = async <T>(chemin: string, corps: unknown): Promise<T | undefined> => {
  if (occupe.value) return undefined
  occupe.value = true
  erreur.value = ''
  info.value = ''
  try {
    return await api.ecrire<T>(`commandes/${chemin}`, 'POST', corps)
  } catch (e) {
    dire(e)
    return undefined
  } finally {
    occupe.value = false
  }
}
const enregistrer = async (): Promise<string | undefined> => {
  const d = await ecrire<{ id: string }>('enregistrerBrouillonPriorisation', { portefeuille: portefeuille.value, ordre: ordre.value, declasses: declasses.value })
  if (d === undefined) return undefined
  info.value = t('priorisation.actions.enregistre', { id: d.id })
  await charger()
  return d.id
}
const valider = async (): Promise<void> => {
  let id = vue.value?.brouillon?.id
  if (modifie.value || id === undefined) {
    id = await enregistrer()
    if (id === undefined) return
  }
  const d = await ecrire<{ id: string }>('validerBrouillonPriorisation', { id })
  if (d === undefined) return
  info.value = t('priorisation.actions.valide', { id: d.id })
  await charger()
}
const proposerIa = async (): Promise<void> => {
  const r = await ecrire<{ mode: 'propose' | 'indisponible' }>('proposerClassement', { portefeuille: portefeuille.value })
  if (r === undefined) return
  info.value = r.mode === 'propose' ? t('priorisation.actions.ia_propose') : t('priorisation.actions.ia_indisponible')
  await charger()
}
const redigerIa = async (): Promise<void> => {
  let id = vue.value?.brouillon?.id
  if (modifie.value || id === undefined) {
    id = await enregistrer()
    if (id === undefined) return
  }
  const r = await ecrire<{ mode: 'propose' | 'indisponible' }>('redigerPriorisation', { id })
  if (r === undefined) return
  info.value = r.mode === 'propose' ? t('priorisation.actions.ia_redige') : t('priorisation.actions.ia_indisponible')
  await charger()
}
const noter = async (id: string, wsjf: NotesWsjfApi | null): Promise<void> => {
  const r = await ecrire('noterWsjf', { id, wsjf })
  if (r === undefined) return
  info.value = t('priorisation.wsjf.enregistre', { id })
  const garde = { ordre: [...ordre.value], declasses: [...declasses.value] }
  await charger()
  ordre.value = garde.ordre
  declasses.value = garde.declasses
}
const changerPriorite = async (id: string, e: Event): Promise<void> => {
  const priorite = (e.target as HTMLSelectElement).value
  const r = await ecrire('definirPriorite', { id, priorite })
  if (r === undefined) return
  info.value = t('priorisation.autres.enregistre', { id })
  const garde = { ordre: [...ordre.value], declasses: [...declasses.value] }
  await charger()
  ordre.value = garde.ordre
  declasses.value = garde.declasses
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    @reessayer="charger"
  />
  <EtatVide
    v-else-if="etat === 'vide' || !vue"
    :titre="t('priorisation.aucun_portefeuille')"
    :texte="t('priorisation.aucun_portefeuille_texte')"
  />
  <div
    v-else
    class="page"
  >
    <header class="entete">
      <h1>{{ t('priorisation.titre') }}</h1>
      <p>{{ t('priorisation.intro') }}</p>
      <label class="champ">
        <span>{{ t('priorisation.portefeuille') }}</span>
        <select
          class="selecteur"
          :value="portefeuille"
          @change="changerPortefeuille(($event.target as HTMLSelectElement).value)"
        >
          <option
            v-for="p in vue.portefeuilles"
            :key="p.code"
            :value="p.code"
          >{{ t('priorisation.portefeuille_option', { portefeuille: libelle(p.code), n: p.nombreP1 }) }}</option>
        </select>
      </label>
    </header>

    <p
      class="plafond"
      :class="{ depasse: vue.plafond.depasse }"
      role="status"
      :aria-label="t('priorisation.plafond.aria')"
    >
      {{ vue.plafond.depasse ? t('priorisation.plafond.depasse', { nombre: vue.plafond.nombre, plafond: vue.plafond.plafond, excedent: vue.plafond.excedent }) : t('priorisation.plafond.ok', { nombre: vue.plafond.nombre, plafond: vue.plafond.plafond }) }}
    </p>

    <p
      v-if="erreur !== ''"
      class="message erreur"
      role="alert"
    >
      {{ erreur }}
    </p>
    <p
      v-if="info !== ''"
      class="message"
      role="status"
    >
      {{ info }}
    </p>
    <p
      class="sr-only"
      aria-live="polite"
    >
      {{ annonce }}
    </p>

    <section class="carte">
      <div class="barre">
        <h2>{{ t('priorisation.classement.titre') }}</h2>
        <span class="etat-brouillon">
          <template v-if="modifie">{{ t('priorisation.etat.modifie') }}</template>
          <template v-else-if="vue.brouillon !== null">{{ vue.brouillon.generePar === 'assistant' ? t('priorisation.etat.brouillon_ia', { id: vue.brouillon.id }) : t('priorisation.etat.brouillon', { id: vue.brouillon.id }) }}</template>
          <template v-else>{{ t('priorisation.etat.aucun_brouillon') }}</template>
        </span>
        <span class="espace" />
        <template v-if="peutClasser">
          <button
            v-if="vue.assistantActif"
            type="button"
            class="bouton"
            :disabled="occupe"
            @click="proposerIa"
          >
            {{ occupe ? t('priorisation.actions.en_cours') : t('priorisation.actions.proposer_ia') }}
          </button>
          <button
            v-if="vue.assistantActif"
            type="button"
            class="bouton"
            :disabled="occupe || ordre.length === 0"
            @click="redigerIa"
          >
            {{ t('priorisation.actions.rediger_ia') }}
          </button>
          <button
            type="button"
            class="bouton"
            :disabled="!modifie && vue.brouillon === null"
            @click="reinitialiser"
          >
            {{ t('priorisation.actions.reinitialiser') }}
          </button>
          <button
            type="button"
            class="bouton"
            :disabled="occupe || !modifie || ordre.length === 0"
            @click="enregistrer"
          >
            {{ t('priorisation.actions.enregistrer') }}
          </button>
          <button
            type="button"
            class="bouton principal"
            :disabled="occupe || ordre.length === 0 || (!modifie && vue.brouillon === null) || changements.length === 0"
            @click="valider"
          >
            {{ t('priorisation.actions.valider') }}
          </button>
        </template>
      </div>
      <p
        v-if="vue.decisionEnAttente !== null"
        class="message"
        role="status"
      >
        {{ t('priorisation.etat.en_attente', { id: vue.decisionEnAttente.id }) }}
        <NuxtLink :to="`/fiches/${vue.decisionEnAttente.id}`">
          {{ t('priorisation.decision.voir', { id: vue.decisionEnAttente.id }) }}
        </NuxtLink>
      </p>
      <EtatVide
        v-if="lignesOrdre.length === 0"
        :titre="t('priorisation.classement.vide')"
        :texte="t('priorisation.classement.vide_texte')"
      />
      <TableauClassement
        v-else
        :lignes="lignesOrdre"
        :origines="origines"
        :alertes="alertes"
        :rangs-proposes="rangsProposes"
        :rangs-wsjf="rangsWsjf"
        :modifiable="peutClasser"
        @deplacer="deplacer"
        @declasser="declasser"
        @noter="noter"
      />
      <p
        v-if="rangsWsjf.size > 0"
        class="secondaire"
      >
        {{ t('priorisation.wsjf.ordre', { ids: [...rangsWsjf.keys()].join(', ') }) }}
      </p>
    </section>

    <div class="deux">
      <section class="carte">
        <h2>{{ t('priorisation.alerte.titre') }}</h2>
        <p
          v-if="alertes.length === 0"
          class="secondaire"
        >
          {{ t('priorisation.alerte.aucune') }}
        </p>
        <ul
          v-else
          class="liste"
        >
          <li
            v-for="a in alertes"
            :key="`${a.code}-${a.id}-${a.avec}`"
            class="alerte"
          >
            {{ t(`priorisation.alerte.${a.code}`, { id: a.id, avec: a.avec }) }}
          </li>
        </ul>
      </section>
      <section class="carte">
        <h2>{{ t('priorisation.changements.titre') }}</h2>
        <p
          v-if="changements.length === 0"
          class="secondaire"
        >
          {{ t('priorisation.changements.aucun') }}
        </p>
        <ul
          v-else
          class="liste"
        >
          <li
            v-for="c in changements"
            :key="c.id"
          >
            {{ t(`priorisation.changements.${c.nature}`, { id: c.id, avant: c.avant.rang ?? '', apres: c.apres.rang ?? '', priorite: t(`priorisation.court.${c.apres.priorite}`) }) }}
          </li>
        </ul>
      </section>
    </div>

    <section
      v-if="lignesDeclassees.length > 0"
      class="carte"
    >
      <h2>{{ t('priorisation.declassees.titre') }}</h2>
      <ul class="liste">
        <li
          v-for="l in lignesDeclassees"
          :key="l.id"
          class="rangee"
        >
          <IdLink :id="l.id" />
          <span>{{ l.titre }}</span>
          <PastillePriorite :priorite="l.cible" />
          <button
            v-if="peutClasser"
            type="button"
            class="bouton petit"
            @click="remettre(l.id)"
          >
            {{ t('priorisation.declassees.remettre', { id: l.id }) }}
          </button>
        </li>
      </ul>
    </section>

    <section class="carte">
      <h2>{{ t('priorisation.autres.titre') }}</h2>
      <p class="secondaire">
        {{ t('priorisation.autres.intro') }}
      </p>
      <p
        v-if="autres.length === 0"
        class="secondaire"
      >
        {{ t('priorisation.autres.vide') }}
      </p>
      <ul
        v-else
        class="liste"
      >
        <li
          v-for="l in autres"
          :key="l.id"
          class="rangee"
        >
          <IdLink :id="l.id" />
          <span>{{ l.titre }}</span>
          <PastillePriorite :priorite="l.priorite" />
          <template v-if="peutClasser">
            <select
              class="selecteur"
              :value="l.priorite"
              :aria-label="t('priorisation.autres.priorite', { id: l.id })"
              @change="changerPriorite(l.id, $event)"
            >
              <option value="p2">
                {{ t('priorisation.court.p2') }}
              </option>
              <option value="p3">
                {{ t('priorisation.court.p3') }}
              </option>
            </select>
            <button
              type="button"
              class="bouton petit"
              @click="promouvoir(l.id)"
            >
              {{ t('priorisation.autres.promouvoir', { id: l.id }) }}
            </button>
          </template>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.page { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1.25rem; }
.entete h1 { margin: 0 0 0.25rem; font-size: 1.5rem; }
.entete p { margin: 0 0 0.6rem; color: var(--texte-secondaire); }
.champ { display: inline-flex; gap: 0.5rem; align-items: center; font-size: 0.875rem; }
.selecteur { font: inherit; padding: 0.3rem 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.plafond { margin: 0; padding: 0.55rem 1rem; border: 1.5px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.plafond.depasse { border-color: color-mix(in srgb, var(--statut-attente) 70%, var(--surface)); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); font-weight: 600; }
.message { margin: 0; padding: 0.5rem 0.9rem; border-radius: var(--rayon-petit); background: var(--surface-douce); }
.message.erreur { background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
.carte { min-width: 0; grid-template-columns: minmax(0, 1fr); border: 1px solid var(--bordure); border-radius: var(--rayon); padding: 0.9rem 1rem; background: var(--surface); display: grid; gap: 0.7rem; }
.carte h2 { margin: 0; font-size: 1rem; }
.barre { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; }
.espace { flex: 1 1 auto; }
.etat-brouillon { color: var(--texte-secondaire); font-size: 0.8125rem; }
.bouton { font: inherit; padding: 0.35rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.bouton.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--surface); }
.bouton.petit { padding: 0.15rem 0.5rem; font-size: 0.8125rem; }
.bouton:disabled { opacity: 0.45; cursor: default; }
.deux { display: grid; grid-template-columns: repeat(auto-fit, minmax(20rem, 1fr)); gap: 1.25rem; }
.liste { margin: 0; padding-left: 1.1rem; display: grid; gap: 0.3rem; }
.liste .rangee { list-style: none; margin-left: -1.1rem; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
.alerte { color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); }
.secondaire { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
</style>
