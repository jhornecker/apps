<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiBudget } from '~/api/budget'
import { useApiMep } from '~/api/mep'
import { useApiObjets } from '~/api/objets'
import { useApiParametrage } from '~/api/parametrage'
import { useApiRevues } from '~/api/revues'
import type { RevueApi, RevuesApi } from '~/api/revues.types'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { prochaineRevue } from '~/utils/a-completer'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import { lireMontantK } from '~/utils/fiches/atterrissage'
import type { FicheVue } from '~/utils/fiches/types'
import { DOCUMENT_DE_ATTENDU, etapesDe, rangDe, revueAPreparer, type Etape } from '~/utils/preparation-porte'
import { AXES_VALEUR, brouillonValeurDe, corpsNoterValeur, type AxeValeur, type InitiativeValeur } from '~/utils/valeur'

/**
 * Parcours « Préparer la porte » (UX-E40) : une seule fenêtre qui ne montre que ce qui manque à la porte, dans l'ordre des attendus servis par la revue. Chaque étape
 * écrit AU FIL DE L'EAU par une commande qui existe déjà (aucune donnée propre au parcours) ; quitter ne perd rien, rouvrir reprend au premier attendu manquant, et une saisie
 * faite dans la fiche est reconnue (les attendus sont relus après chaque écriture). La fiche reste l'outil libre. Rien n'est calculé ici : états, séances et gestes viennent du serveur.
 */
const props = defineProps<{ fiche: FicheVue; porte: 'a' | 'b' | null; etape: string | null }>()
const emit = defineEmits<{ change: []; ferme: []; ouvrirFiche: [onglet: string] }>()
const { t, te } = useI18n()
const { date } = useFormat()
const objets = useApiObjets()
const revuesApi = useApiRevues()
const budget = useApiBudget()
const mep = useApiMep()
const parametrageApi = useApiParametrage()
const { erreur, executer, envoi } = useEnvoi({ generique: 'preparation.erreur.ecriture' })

const vue = ref<RevuesApi | null>(null)
const chargee = ref(false)
const rang = ref(0)
const inscritLe = ref<string | null>(null)
const charger = async (): Promise<void> => {
  try { vue.value = await revuesApi.lireRevues({ id: props.fiche.id }) } catch { vue.value = null }
  chargee.value = true
}
const revue = computed<RevueApi | undefined>(() => revueAPreparer(vue.value?.revues ?? [], props.porte, prochaineRevue(vue.value ?? undefined)))
const etapes = ref<readonly Etape[]>([])
/** Les étapes sont figées à l'ouverture (reprise au premier manquant) : un attendu qui devient « fourni » en cours de route reste visible, coché. */
const figer = (): void => {
  if (revue.value === undefined) return
  etapes.value = etapesDe(revue.value)
  rang.value = rangDe(etapes.value, props.etape)
}
onMounted(async () => { await charger(); figer(); preparerEtape() })
const nomPorte = computed(() => (revue.value?.type === 'b' ? 'B' : 'A'))
const libelleAttendu = (code: string): string => (te(`validation.attendu.${code}`) ? t(`validation.attendu.${code}`) : code)
const total = computed(() => etapes.value.length)
const enInscription = computed(() => rang.value >= total.value)
const etapeCourante = computed<Etape | undefined>(() => etapes.value[rang.value])
const dejaFournis = computed(() => (revue.value?.attendus ?? []).filter((a) => a.statut === 'fourni' && !etapes.value.some((e) => e.codes.includes(a.code))).map((a) => libelleAttendu(a.code)))
const titreEtape = (e: Etape): string => (e.genre === 'document' || e.genre === 'fiche' ? libelleAttendu(e.code) : e.genre === 'avis' ? t('preparation.etape.avis') : t(`preparation.etape.${e.genre}`))
const manquants = computed(() => (revue.value?.attendus ?? []).filter((a) => a.statut !== 'fourni'))
const statutLib = (s: string): string => t(s === 'fourni' ? 'preparation.inscription.fourni' : s === 'partiel' ? 'preparation.inscription.partiel' : 'preparation.inscription.a_faire')

// ── Valeur : les quatre notes et la valeur attendue (commande noterValeur) ──
const brut = computed(() => props.fiche.brut as InitiativeValeur)
const notes = ref<Record<AxeValeur, number | null>>({ valeurMetier: null, urgence: null, reductionRisque: null, effetLevier: null })
const valeurAttendue = ref('')
const taille = ref<number | null>(null)
const TAILLES: readonly (readonly [string, number])[] = [['XS', 1], ['S', 2], ['M', 3], ['L', 5], ['XL', 8]]
// ── Origine ──
const portefeuille = ref('')
const origine = ref('')
const portefeuilles = ref<readonly { id: string; libelle?: string; nom?: string }[]>([])
const origines = ref<readonly string[]>([])
// ── Complexité ──
const proposee = ref<string | null>(null)
const niveau = ref('')
// ── Chiffrage ──
const build = ref('')
const nature = ref<'capex' | 'opex'>('capex')
const source = ref<'interne' | 'externe'>('interne')
const demarrage = ref('')
const duree = ref(2)
const existant = computed(() => {
  const l = (props.fiche.brut['sousEnveloppes'] ?? []) as readonly { montant?: number }[]
  return l.reduce((s, x) => s + (x.montant ?? 0), 0)
})
const trimestres = computed(() => {
  const d = new Date()
  const base = d.getFullYear() * 4 + Math.floor(d.getMonth() / 3)
  return Array.from({ length: 10 }, (_, i) => `${Math.floor((base + i) / 4)}-T${((base + i) % 4) + 1}`)
})
// ── Document, avis, séance ──
const url = ref('')
const libelleDoc = ref('')
const seanceAvis = ref('')
const seance = ref('')

const preparerEtape = (): void => {
  erreur.value = ''
  const e = etapeCourante.value
  const b = brouillonValeurDe(brut.value)
  notes.value = { ...b.notes }
  valeurAttendue.value = b.valeurAttendue
  taille.value = b.taille
  portefeuille.value = String(props.fiche.brut['portefeuille'] ?? '')
  origine.value = String(props.fiche.brut['origine'] ?? '')
  niveau.value = String(props.fiche.brut['complexite'] ?? '')
  proposee.value = null
  build.value = ''
  demarrage.value = String(props.fiche.brut['demarrage'] ?? trimestres.value[1] ?? '')
  url.value = ''
  libelleDoc.value = ''
  seanceAvis.value = revue.value?.avisPrealable.seancesPossibles?.[0]?.id ?? ''
  seance.value = revue.value?.seancesPossibles[0]?.id ?? revue.value?.seance?.id ?? ''
  if (e?.genre === 'origine' && portefeuilles.value.length === 0) {
    void parametrageApi.lirePortefeuilles().then((p) => { portefeuilles.value = p.portefeuilles as never; origines.value = p.origines }).catch(() => undefined)
  }
}
watch(rang, preparerEtape)

const avance = async (): Promise<void> => {
  await charger()
  emit('change')
  rang.value += 1
}
const enregistrer = async (): Promise<void> => {
  const e = etapeCourante.value
  const r = revue.value
  if (e === undefined || r === undefined) return
  const id = props.fiche.id
  const ok = await executer(async () => {
    switch (e.genre) {
      case 'valeur': {
        const b = brouillonValeurDe(brut.value)
        await objets.noterValeur(corpsNoterValeur(id, { ...b, notes: notes.value, taille: taille.value, valeurAttendue: valeurAttendue.value }))
        return
      }
      case 'origine': {
        const champs: Record<string, unknown> = {}
        if (portefeuille.value !== '') champs['portefeuille'] = portefeuille.value
        if (origine.value !== '') champs['origine'] = origine.value
        if (Object.keys(champs).length > 0) await objets.modifierObjet({ id, champs, ...(props.fiche.empreinte ? { empreinte: props.fiche.empreinte } : {}) })
        return
      }
      case 'complexite':
        if (niveau.value !== '') await objets.validerComplexite({ id, complexite: niveau.value })
        return
      case 'chiffrage': {
        const m = lireMontantK(build.value)
        if (typeof m === 'number' && m > 0) {
          const lignes = (props.fiche.brut['sousEnveloppes'] ?? []) as readonly { libelle: string | null; montant: number; nature: 'capex' | 'opex'; source: 'interne' | 'externe' }[]
          await budget.definirSousEnveloppes({ id, sousEnveloppes: [...lignes.map((l) => ({ libelle: l.libelle, montant: l.montant, nature: l.nature, source: l.source })), { libelle: t('preparation.etape.chiffrage'), montant: m, nature: nature.value, source: source.value }] })
        }
        if (demarrage.value !== '') await budget.definirDemarrage({ id, demarrage: demarrage.value, dureeTrimestres: duree.value })
        return
      }
      case 'document': {
        const type = DOCUMENT_DE_ATTENDU[e.code]
        if (type !== undefined && url.value.trim() !== '') await mep.definirDocumentGouvernance({ initiative: id, type, url: url.value.trim(), libelle: libelleDoc.value })
        return
      }
      case 'avis':
        if (r.avisPrealable.etat === 'a_demander') await revuesApi.demanderAvisArchitecture({ id, revue: r.id, ...(seanceAvis.value === '' ? {} : { seance: seanceAvis.value }) })
        return
      default:
    }
  })
  if (ok) await avance()
}
const proposer = async (): Promise<void> => {
  await executer(async () => { proposee.value = (await objets.proposerComplexite({ id: props.fiche.id })).propose; if (proposee.value !== null) niveau.value = proposee.value })
}
const passer = (): void => { rang.value += 1 }
const precedent = (): void => { rang.value = Math.max(0, rang.value - 1) }
const creerPorte = async (): Promise<void> => {
  if (await executer(() => revuesApi.preparerRevue({ id: props.fiche.id, type: 'a' }))) { await charger(); figer(); preparerEtape(); emit('change') }
}
const inscrire = async (): Promise<void> => {
  const r = revue.value
  if (r === undefined || seance.value === '') return
  if (await executer(() => revuesApi.modifierRevue({ id: props.fiche.id, revue: r.id, seance: seance.value }))) {
    await charger()
    inscritLe.value = (vue.value?.revues.find((x) => x.id === r.id)?.seance?.date) ?? ''
    emit('change')
  }
}
const nbManquants = computed(() => manquants.value.length)
const peutInscrire = computed(() => revue.value?.gestes.changerSeance.permis === true)
const seancesOuvertes = computed(() => revue.value?.seancesPossibles ?? [])
const aide = (c: string): string => t(`preparation.${c}`)
</script>

<template>
  <Dialogue
    :titre="t('preparation.titre', { porte: nomPorte })"
    variante="tiroir"
    voile
    croix
    largeur="moyenne"
    @ferme="emit('ferme')"
  >
    <div
      class="prep"
      data-testid="preparation-porte"
    >
      <p
        v-if="!chargee"
        class="note"
      >
        {{ t('preparation.chargement') }}
      </p>
      <section
        v-else-if="revue === undefined"
        class="vide"
      >
        <h3>{{ t('preparation.rien.titre') }}</h3>
        <p>{{ t('preparation.rien.texte') }}</p>
        <MessageErreur :message="erreur" />
        <button
          v-if="vue?.preparer.permis"
          type="button"
          class="bouton principal"
          :disabled="envoi"
          @click="creerPorte"
        >
          {{ t('preparation.rien.creer') }}
        </button>
        <button
          v-else
          type="button"
          class="bouton"
          @click="emit('ouvrirFiche', 'gouvernance')"
        >
          {{ t('preparation.rien.voir') }}
        </button>
      </section>
      <template v-else>
        <header class="tete">
          <h3>{{ t('preparation.titre', { porte: t(revue.type === 'b' ? 'preparation.porte_b' : 'preparation.porte_a') }) }}</h3>
          <ol
            class="etapes"
            :aria-label="t('preparation.etapes')"
          >
            <li
              v-for="(e, i) in etapes"
              :key="e.cle"
              :aria-current="i === rang ? 'step' : undefined"
              :class="{ fait: i < rang }"
            >
              <b>{{ i < rang ? '✓' : i + 1 }}</b>{{ titreEtape(e) }}
            </li>
            <li
              :aria-current="enInscription ? 'step' : undefined"
              :class="{ fait: inscritLe !== null }"
            >
              <b>{{ inscritLe !== null ? '✓' : total + 1 }}</b>{{ t('preparation.etape.inscription') }}
            </li>
          </ol>
        </header>
        <p
          v-if="rang === 0 && dejaFournis.length > 0 && !enInscription"
          class="note"
        >
          {{ t('preparation.deja', { liste: dejaFournis.join(', ') }) }}
        </p>
        <MessageErreur :message="erreur" />

        <!-- Étape courante -->
        <section
          v-if="etapeCourante !== undefined"
          class="etape"
          :data-etape="etapeCourante.cle"
        >
          <h4>{{ titreEtape(etapeCourante) }}</h4>

          <template v-if="etapeCourante.genre === 'valeur'">
            <p class="aide">
              {{ t('preparation.valeur.aide') }}
            </p>
            <div
              v-for="a in AXES_VALEUR"
              :key="a"
              class="axe"
            >
              <b>{{ te(`notation.axe.${a}`) ? t(`notation.axe.${a}`) : a }}</b>
              <span
                class="notes"
                role="group"
                :aria-label="a"
              >
                <button
                  v-for="n in [1, 2, 3, 4, 5]"
                  :key="n"
                  type="button"
                  class="puce"
                  :aria-pressed="notes[a] === n"
                  @click="notes[a] = n"
                >{{ n }}</button>
              </span>
            </div>
            <div class="axe">
              <b>{{ t('preparation.valeur.taille') }}</b>
              <span
                class="notes"
                role="group"
              >
                <button
                  v-for="[l, v] in TAILLES"
                  :key="l"
                  type="button"
                  class="puce"
                  :aria-pressed="taille === v"
                  @click="taille = v"
                >{{ l }}</button>
              </span>
              <small>{{ t('preparation.valeur.taille_aide') }}</small>
            </div>
            <label class="champ">{{ t('preparation.valeur.attendue') }}
              <textarea
                v-model="valeurAttendue"
                rows="3"
              />
            </label>
          </template>

          <template v-else-if="etapeCourante.genre === 'origine'">
            <label class="champ">{{ t('preparation.origine.portefeuille') }}
              <select v-model="portefeuille">
                <option value="">{{ t('preparation.origine.choisir') }}</option>
                <option
                  v-for="p in portefeuilles"
                  :key="p.id"
                  :value="p.id"
                >{{ p.libelle ?? p.nom ?? p.id }}</option>
              </select>
            </label>
            <label class="champ">{{ t('preparation.origine.origine') }}
              <select v-model="origine">
                <option value="">{{ t('preparation.origine.choisir') }}</option>
                <option
                  v-for="o in origines"
                  :key="o"
                  :value="o"
                >{{ o }}</option>
              </select>
            </label>
          </template>

          <template v-else-if="etapeCourante.genre === 'complexite'">
            <p class="aide">
              {{ t('preparation.complexite.aide') }}
            </p>
            <button
              type="button"
              class="bouton"
              :disabled="envoi"
              @click="proposer"
            >
              {{ t('preparation.complexite.proposer') }}
            </button>
            <p
              v-if="proposee"
              class="calc"
            >
              {{ t('preparation.complexite.propose', { niveau: te(`validation.complexite.niveau.${proposee}`) ? t(`validation.complexite.niveau.${proposee}`) : proposee }) }}
            </p>
            <label class="champ">{{ t('preparation.complexite.niveau') }}
              <select v-model="niveau">
                <option value="" />
                <option
                  v-for="n in ['simple', 'moyenne', 'complexe']"
                  :key="n"
                  :value="n"
                >{{ t(`validation.complexite.niveau.${n}`) }}</option>
              </select>
            </label>
          </template>

          <template v-else-if="etapeCourante.genre === 'chiffrage'">
            <p class="aide">
              {{ t('preparation.chiffrage.aide') }}
            </p>
            <p
              v-if="existant > 0"
              class="calc"
            >
              {{ t('preparation.chiffrage.existant', { montant: `${Math.round(existant / 1000)} k€` }) }}
            </p>
            <div class="deux">
              <label class="champ">{{ t('preparation.chiffrage.build') }}
                <span class="nombre"><input
                  v-model="build"
                  type="text"
                  inputmode="decimal"
                > {{ t('preparation.chiffrage.unite') }}</span>
              </label>
              <label class="champ">{{ t('preparation.chiffrage.nature') }}
                <select v-model="nature">
                  <option value="capex">{{ t('preparation.chiffrage.capex') }}</option>
                  <option value="opex">{{ t('preparation.chiffrage.opex') }}</option>
                </select>
              </label>
            </div>
            <label class="champ">{{ t('preparation.chiffrage.source') }}
              <select v-model="source">
                <option value="interne">{{ t('preparation.chiffrage.interne') }}</option>
                <option value="externe">{{ t('preparation.chiffrage.externe') }}</option>
              </select>
            </label>
            <div class="deux">
              <label class="champ">{{ t('preparation.chiffrage.demarrage') }}
                <select v-model="demarrage">
                  <option
                    v-for="q in trimestres"
                    :key="q"
                    :value="q"
                  >{{ libelleTrimestre(q) }}</option>
                </select>
              </label>
              <label class="champ">{{ t('preparation.chiffrage.duree') }}
                <select v-model.number="duree">
                  <option
                    v-for="n in [1, 2, 3, 4, 6, 8]"
                    :key="n"
                    :value="n"
                  >{{ t('preparation.chiffrage.trimestres', { n }, n) }}</option>
                </select>
              </label>
            </div>
            <p
              v-if="etapeCourante.codes.includes('charge_transverse')"
              class="aide"
            >
              {{ t('preparation.chiffrage.charge') }}
            </p>
          </template>

          <template v-else-if="etapeCourante.genre === 'document'">
            <p class="aide">
              {{ t('preparation.document.aide') }}
            </p>
            <label class="champ">{{ t('preparation.document.lien') }}
              <input
                v-model="url"
                type="url"
                :placeholder="t('preparation.document.exemple')"
              >
            </label>
            <label class="champ">{{ t('preparation.document.libelle') }}
              <input
                v-model="libelleDoc"
                type="text"
              >
            </label>
          </template>

          <template v-else-if="etapeCourante.genre === 'avis'">
            <p class="aide">
              {{ t('preparation.avis.aide') }}
            </p>
            <p
              v-if="revue.avisPrealable.etat !== 'a_demander'"
              class="calc"
            >
              {{ t('preparation.avis.demande') }}
            </p>
            <label
              v-else-if="(revue.avisPrealable.seancesPossibles ?? []).length > 0"
              class="champ"
            >{{ t('preparation.avis.seance') }}
              <select v-model="seanceAvis">
                <option
                  v-for="s in revue.avisPrealable.seancesPossibles"
                  :key="s.id"
                  :value="s.id"
                >{{ date(s.date) }}</option>
              </select>
            </label>
            <p
              v-else
              class="aide"
            >
              {{ t('preparation.avis.aucune') }}
            </p>
          </template>

          <template v-else>
            <p class="aide">
              {{ t('preparation.fiche.texte') }}
            </p>
            <button
              type="button"
              class="bouton"
              @click="emit('ouvrirFiche', etapeCourante.onglet)"
            >
              {{ t('preparation.fiche.ouvrir') }}
            </button>
          </template>
        </section>

        <!-- Inscription -->
        <section
          v-else
          class="etape"
          data-etape="inscription"
        >
          <div v-if="inscritLe === null">
            <h4>{{ t('preparation.inscription.titre', { porte: nomPorte }) }}</h4>
            <ul class="attendus">
              <li
                v-for="a in revue.attendus"
                :key="a.code"
              >
                <span :class="['pill', a.statut]">{{ statutLib(a.statut) }}</span>{{ libelleAttendu(a.code) }}
              </li>
            </ul>
            <p
              class="calc"
              :class="{ ok: nbManquants === 0 }"
            >
              {{ nbManquants === 0 ? t('preparation.inscription.complet') : t('preparation.inscription.manque', { n: nbManquants }, nbManquants) }}
            </p>
            <h4>{{ t('preparation.inscription.seance') }}</h4>
            <p
              v-if="!peutInscrire"
              class="aide"
            >
              {{ t('preparation.inscription.interdit') }}
            </p>
            <p
              v-else-if="seancesOuvertes.length === 0"
              class="aide"
            >
              {{ t('preparation.inscription.aucune') }}
            </p>
            <div
              v-else
              class="seances"
            >
              <label
                v-for="s in seancesOuvertes"
                :key="s.id"
                class="seance"
              >
                <input
                  v-model="seance"
                  type="radio"
                  name="seance"
                  :value="s.id"
                ><span>{{ date(s.date) }}</span>
              </label>
            </div>
          </div>
          <p
            v-else
            class="calc ok"
          >
            {{ t('preparation.inscription.fait', { date: inscritLe === '' ? '—' : date(inscritLe) }) }}
          </p>
        </section>
      </template>
    </div>
    <footer
      v-if="chargee && revue !== undefined"
      class="pied"
    >
      <button
        type="button"
        class="bouton"
        :disabled="rang === 0 || inscritLe !== null"
        @click="precedent"
      >
        {{ aide('precedent') }}
      </button>
      <span class="espace">{{ enInscription ? aide('derniere') : t('preparation.position', { n: rang + 1, total: total + 1 }) }}</span>
      <button
        type="button"
        class="bouton"
        @click="emit('ferme')"
      >
        {{ inscritLe === null ? aide('quitter') : aide('fermer') }}
      </button>
      <button
        v-if="etapeCourante !== undefined && etapeCourante.genre !== 'fiche'"
        type="button"
        class="bouton principal"
        :disabled="envoi"
        data-testid="preparation-suivant"
        @click="enregistrer"
      >
        {{ aide('suivant') }}
      </button>
      <button
        v-else-if="etapeCourante !== undefined"
        type="button"
        class="bouton principal"
        @click="passer"
      >
        {{ aide('passer') }}
      </button>
      <button
        v-else-if="inscritLe === null && peutInscrire && seancesOuvertes.length > 0"
        type="button"
        class="bouton principal"
        :disabled="envoi || seance === ''"
        data-testid="preparation-inscrire"
        @click="inscrire"
      >
        {{ t('preparation.inscription.inscrire') }}
      </button>
    </footer>
  </Dialogue>
</template>

<style scoped>
.prep { display: grid; gap: 0.9rem; }
.tete h3 { margin: 0 0 0.6rem; }
.etapes { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 0.4rem 0.9rem; font-size: 0.85rem; color: var(--texte-secondaire); }
.etapes li { display: inline-flex; align-items: center; gap: 0.35rem; }
.etapes b { display: inline-grid; place-items: center; width: 1.4rem; height: 1.4rem; border-radius: 50%; border: 1px solid var(--bordure); font-size: 0.75rem; }
.etapes li[aria-current='step'] { color: var(--texte); font-weight: 600; }
.etapes li[aria-current='step'] b { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--surface); }
.etapes li.fait b { background: var(--statut-conforme); border-color: var(--statut-conforme); color: var(--surface); }
.etape { display: grid; gap: 0.8rem; }
.etape h4 { margin: 0; }
.note, .aide { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.calc { margin: 0; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); background: var(--surface-douce, #eef1fb); }
.calc.ok { color: var(--statut-conforme); }
.axe { display: grid; gap: 0.2rem; }
.notes { display: inline-flex; gap: 0.3rem; flex-wrap: wrap; }
.puce { min-width: 2.2rem; padding: 0.25rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); font: inherit; color: var(--texte); cursor: pointer; }
.puce[aria-pressed='true'] { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--surface); }
.champ { display: grid; gap: 0.25rem; font-size: 0.875rem; font-weight: 600; }
.champ input, .champ select, .champ textarea { font: inherit; font-weight: 400; padding: 0.35rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.nombre { display: inline-flex; align-items: center; gap: 0.4rem; font-weight: 400; }
.deux { display: grid; grid-template-columns: 1fr 1fr; gap: 0.75rem; }
.attendus { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.3rem; }
.attendus li { display: flex; align-items: center; gap: 0.6rem; }
.pill { display: inline-block; min-width: 4.5rem; text-align: center; padding: 0.05rem 0.5rem; border-radius: 999px; font-size: 0.75rem; font-weight: 600; background: var(--surface-douce, #eef0f4); color: var(--texte-secondaire); }
.pill.fourni { background: color-mix(in srgb, var(--statut-conforme) 18%, var(--surface)); color: var(--statut-conforme); }
.pill.partiel { background: color-mix(in srgb, var(--statut-attente) 20%, var(--surface)); color: var(--texte-attente); }
.seances { display: grid; gap: 0.4rem; }
.seance { display: flex; gap: 0.6rem; align-items: center; padding: 0.5rem 0.75rem; border: 1px solid var(--bordure); border-radius: var(--rayon); }
.pied { position: sticky; bottom: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem; padding: 0.75rem 0; margin-top: 1rem; border-top: 1px solid var(--bordure); background: var(--surface); }
.espace { margin-right: auto; flex: 1 1 100%; color: var(--texte-secondaire); font-size: 0.85rem; }
.vide { display: grid; gap: 0.6rem; justify-items: start; }
@media (max-width: 40rem) { .deux { grid-template-columns: minmax(0, 1fr); } }
</style>
