<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { useApiParametrage } from '~/api/parametrage'
import { useApiEnjeux } from '~/api/enjeux'
import { corpsLienEnjeu } from '~/utils/enjeux-servis'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { QUESTIONS_QUALIFICATION } from '~/utils/a-completer'
import { libelleTrimestre } from '~/utils/edition-rubriques'
import { AXES_VALEUR, type AxeValeur } from '~/utils/valeur'

/**
 * « Créer une opportunité » (UX-E40, maquette `wizards-porteur/maquettes/index.html`) : cinq étapes (quoi, pourquoi, combien et quand, qualification, récapitulatif) qui remplacent
 * le formulaire à deux champs. Rien n'est écrit avant « Créer l'initiative » ; la création enchaîne des commandes qui existent déjà : `creerInitiative`, `noterValeur` (notes, taille,
 * valeur attendue), `repondreQualification` (une par réponse). Objectifs servis : lien direct vers l'enjeu opérationnel (`gererLien`). Pas encore : applications touchées, schéma. Entrées « idée » et « document » : à venir.
 */
const emit = defineEmits<{ ferme: []; cree: [id: string] }>()
const { t } = useI18n()
const { nombre } = useFormat()
const objets = useApiObjets()
const parametrageApi = useApiParametrage()
const enjeuxApi = useApiEnjeux()
const { erreur, executer, envoi } = useEnvoi({ generique: 'preparation.creation.erreur' })
const { etat: session } = useSession()

const ETAPES = ['quoi', 'pourquoi', 'combien', 'qualification', 'recap'] as const
const etape = ref(0)
const titre = ref('')
const description = ref('')
const portefeuille = ref('')
const sponsor = ref('')
const categorie = ref('nouveau_produit')
const notes = ref<Partial<Record<AxeValeur, number>>>({})
const valeurAttendue = ref('')
const taille = ref<number | null>(null)
const demarrage = ref('')
const duree = ref('')
const reponses = ref<Record<string, string>>({})
const nsp = ref<Record<string, boolean>>({})
const portefeuilles = ref<readonly { id: string; libelle?: string; nom?: string }[]>([])
const sponsors = ref<readonly string[]>([])
const cree = ref<{ id: string } | null>(null)
/** Objectifs servis : les enjeux opérationnels actifs de l'arbre (codes O1.1… servis par le serveur), un ou deux choisis ; liés à la création par `gererLien` (lien direct `sert`). */
const objectifs = ref<readonly { id: string; code: string; titre: string }[]>([])
const choisis = ref<string[]>([])
const basculerObjectif = (id: string): void => { choisis.value = choisis.value.includes(id) ? choisis.value.filter((x) => x !== id) : [...choisis.value, id] }

onMounted(async () => {
  try {
    const a = await enjeuxApi.lireArbreEnjeux()
    objectifs.value = a.strategiques.flatMap((st) => st.operationnels.filter((o) => o.statut !== 'abandonne').map((o) => ({ id: o.id, code: o.code, titre: o.titre })))
  } catch { objectifs.value = [] }
  try { portefeuilles.value = (await parametrageApi.lirePortefeuilles()).portefeuilles as never } catch { portefeuilles.value = [] }
  try {
    const l = await objets.listerObjets<{ sponsor?: string }>({ type: 'initiative' })
    sponsors.value = [...new Set(l.map((x) => x.sponsor).filter((x): x is string => typeof x === 'string' && x !== ''))].sort()
  } catch { sponsors.value = [] }
})

const TAILLES: readonly number[] = [1, 2, 3, 5, 8]
const niveau = computed(() => {
  const v = Object.values(notes.value)
  return v.length === 0 ? null : Math.round(v.reduce((a, b) => a + b, 0) / v.length * 10) / 10
})
const trimestres = computed(() => {
  const d = new Date()
  const base = d.getFullYear() * 4 + Math.floor(d.getMonth() / 3)
  return Array.from({ length: 8 }, (_, i) => `${Math.floor((base + i) / 4)}-T${((base + i) % 4) + 1}`)
})
/** Questions qui n'ont pas besoin d'être reposées : titre et nature viennent de l'étape 1 (sponsor aussi). */
const DEDUITES: Readonly<Record<string, string>> = { sponsor: 'sponsor', nature: 'nature' }
const nbReponses = computed(() => QUESTIONS_QUALIFICATION.filter((q) => DEDUITES[q] !== undefined || (reponses.value[q] ?? '').trim() !== '').length)
const restantes = computed(() => QUESTIONS_QUALIFICATION.filter((q) => DEDUITES[q] === undefined && (reponses.value[q] ?? '').trim() === '').length)
const manque = computed(() => {
  const m: string[] = []
  if (choisis.value.length === 0) m.push(t('preparation.creation.reste_objectifs'))
  const n = 4 - Object.keys(notes.value).length
  if (n > 0) m.push(t('preparation.creation.reste_valeur', { n }))
  if (taille.value === null) m.push(t('preparation.creation.reste_taille'))
  if (restantes.value > 0) m.push(t('preparation.creation.reste_qualif', { n: restantes.value }))
  m.push(t('preparation.creation.reste_avis'), t('preparation.creation.reste_inscription'))
  return m
})
const nomPortefeuille = (id: string): string => { const p = portefeuilles.value.find((x) => x.id === id); return p === undefined ? '—' : (p.libelle ?? p.nom ?? p.id) }
const peutAvancer = computed(() => etape.value > 0 || titre.value.trim() !== '')
const lignes = computed(() => [
  [t('preparation.creation.ligne_titre'), titre.value || '—'],
  [t('preparation.creation.ligne_portefeuille'), portefeuille.value === '' ? '—' : nomPortefeuille(portefeuille.value)],
  [t('preparation.creation.ligne_sponsor'), sponsor.value || '—'],
  [t('preparation.creation.ligne_porteur'), t('preparation.creation.vous', { nom: session.value.nom ?? '—' })],
  [t('preparation.creation.objectifs'), choisis.value.length === 0 ? '—' : objectifs.value.filter((o) => choisis.value.includes(o.id)).map((o) => `${o.code} · ${o.titre}`).join(' ; ')],
  [t('preparation.creation.ligne_valeur'), niveau.value === null ? '—' : `${nombre(niveau.value)} / 5`],
  [t('preparation.creation.ligne_taille'), taille.value === null ? '—' : `${t(`preparation.chiffrage.tailles.${taille.value}`)} (${t(`preparation.chiffrage.fourchettes.${taille.value}`)})`],
  [t('preparation.creation.ligne_demarrage'), `${demarrage.value === '' ? t('preparation.creation.a_dater') : libelleTrimestre(demarrage.value)} · ${duree.value === '' ? t('preparation.creation.duree_precisee') : t('preparation.creation.trimestre', { n: Number(duree.value) }, Number(duree.value))}`],
  [t('preparation.creation.ligne_qualif'), t('preparation.creation.qualif_compte', { n: nbReponses.value })],
])
const precedent = (): void => { etape.value = Math.max(0, etape.value - 1) }
const suivant = async (): Promise<void> => {
  if (etape.value < ETAPES.length - 1) { etape.value += 1; return }
  const ok = await executer(async () => {
    const r = await objets.executerCommande<{ id: string }>('creerInitiative', {
      titre: titre.value.trim(), categorie: categorie.value,
      ...(sponsor.value === '' ? {} : { sponsor: sponsor.value }), ...(portefeuille.value === '' ? {} : { portefeuille: portefeuille.value }),
      ...(demarrage.value === '' ? {} : { dateSouhaitee: demarrage.value }), ...(duree.value === '' ? {} : { dureeTrimestres: Number(duree.value) }),
      ...(description.value.trim() === '' ? {} : { corps: description.value.trim() }),
    })
    cree.value = { id: r.id }
    for (const e of choisis.value) await objets.gererLien(corpsLienEnjeu(r.id, e, 'ajouter'))
    if (Object.keys(notes.value).length > 0 || taille.value !== null || valeurAttendue.value.trim() !== '') {
      await objets.noterValeur({ id: r.id, ...notes.value, taille: taille.value, valeurAttendue: valeurAttendue.value.trim() === '' ? null : valeurAttendue.value.trim() })
    }
    for (const q of QUESTIONS_QUALIFICATION) {
      const rep = (reponses.value[q] ?? '').trim()
      if (DEDUITES[q] !== undefined || rep === '') continue
      await objets.repondreQualification({ id: r.id, question: q, reponse: rep, source: 'saisie', valide: true })
    }
  })
  if (ok && cree.value !== null) emit('cree', cree.value.id)
}
</script>

<template>
  <Dialogue
    :titre="t('preparation.creation.titre')"
    variante="tiroir"
    largeur="plein"
    voile
    croix
    @ferme="emit('ferme')"
  >
    <div
      class="wz"
      data-testid="creer-opportunite"
    >
      <div
        class="carte"
        style="border: 0"
      >
        <header style="border: 0; padding-left: 0">
          <h2>{{ t('preparation.creation.titre') }}</h2>
          <span class="pill">{{ t('preparation.creation.saisie') }}</span>
          <ol
            class="etapes"
            style="margin-left: auto"
          >
            <li
              v-for="(e, i) in ETAPES"
              :key="e"
              :aria-current="i === etape ? 'step' : undefined"
              :class="{ fait: i < etape }"
            >
              <b>{{ i < etape ? '✓' : i + 1 }}</b>{{ t(`preparation.creation.etapes.${e}`) }}
            </li>
          </ol>
        </header>
        <MessageErreur :message="erreur" />

        <!-- 1 Quoi -->
        <div
          v-if="etape === 0"
          class="corps"
        >
          <div>
            <label
              class="k"
              for="wz-titre"
            >{{ t('preparation.creation.titre_champ') }} *</label>
            <input
              id="wz-titre"
              v-model="titre"
              type="text"
              :placeholder="t('preparation.creation.titre_ex')"
            >
          </div>
          <div>
            <label
              class="k"
              for="wz-desc"
            >{{ t('preparation.creation.quoi') }}</label>
            <textarea
              id="wz-desc"
              v-model="description"
              :placeholder="t('preparation.creation.quoi_ex')"
            />
          </div>
          <div class="deux">
            <div>
              <label
                class="k"
                for="wz-pf"
              >{{ t('preparation.creation.portefeuille') }}</label>
              <select
                id="wz-pf"
                v-model="portefeuille"
              >
                <option value="">
                  {{ t('preparation.creation.choisir') }}
                </option>
                <option
                  v-for="p in portefeuilles"
                  :key="p.id"
                  :value="p.id"
                >
                  {{ p.libelle ?? p.nom ?? p.id }}
                </option>
              </select>
              <div class="aide">
                {{ t('preparation.creation.portefeuille_aide') }}
              </div>
            </div>
            <div>
              <label
                class="k"
                for="wz-sp"
              >{{ t('preparation.creation.sponsor') }}</label>
              <select
                id="wz-sp"
                v-model="sponsor"
              >
                <option value="">
                  {{ t('preparation.creation.choisir') }}
                </option>
                <option
                  v-for="s in sponsors"
                  :key="s"
                  :value="s"
                >
                  {{ s }}
                </option>
              </select>
              <div class="aide">
                {{ t('preparation.creation.sponsor_aide') }}
              </div>
            </div>
          </div>
          <div class="deux">
            <div>
              <span class="k">{{ t('preparation.creation.porteur') }}</span><span
                class="pill"
                style="font-size: 0.85rem"
              >{{ t('preparation.creation.vous', { nom: session.nom ?? '—' }) }}</span>
            </div>
            <div>
              <span class="k">{{ t('preparation.creation.nature') }}</span>
              <div class="puces">
                <button
                  v-for="c in ['nouveau_produit', 'evolution', 'remplacement', 'tactique']"
                  :key="c"
                  type="button"
                  class="puce"
                  :aria-pressed="categorie === c"
                  @click="categorie = c"
                >
                  {{ t(`preparation.creation.categorie.${c}`) }}
                </button>
              </div>
            </div>
          </div>
          <div>
            <span class="k">{{ t('preparation.creation.applis') }}</span><div class="aide">
              {{ t('preparation.creation.applis_aide') }}
            </div>
          </div>
        </div>

        <!-- 2 Pourquoi -->
        <div
          v-else-if="etape === 1"
          class="corps"
        >
          <div>
            <span class="k">{{ t('preparation.creation.objectifs') }}</span><div class="aide">
              {{ t('preparation.creation.objectifs_aide') }}
            </div>
            <div class="puces">
              <button
                v-for="o in objectifs"
                :key="o.id"
                type="button"
                class="puce"
                :aria-pressed="choisis.includes(o.id)"
                @click="basculerObjectif(o.id)"
              >
                {{ o.code }} · {{ o.titre }}
              </button>
              <span
                v-if="objectifs.length === 0"
                class="m petit"
              >{{ t('preparation.creation.objectifs_aucun') }}</span>
            </div>
          </div>
          <div>
            <span class="k">{{ t('preparation.creation.valeur') }}</span>
            <div
              v-for="a in AXES_VALEUR"
              :key="a"
              class="axe"
            >
              <b>{{ t(`preparation.valeur.axe.${a}`) }}</b>
              <span
                class="notes"
                role="group"
                :aria-label="t(`preparation.valeur.axe.${a}`)"
              >
                <button
                  v-for="n in [1, 2, 3, 4, 5]"
                  :key="n"
                  type="button"
                  :aria-pressed="notes[a] === n"
                  @click="notes[a] = n"
                >{{ n }}</button>
              </span>
              <small>{{ t(`preparation.valeur.axe.aide_${a}`) }}</small>
            </div>
          </div>
          <div class="encart">
            <span
              class="k"
              style="margin: 0"
            >{{ t('preparation.creation.niveau') }}</span>
            <span class="gros">{{ niveau === null ? '—' : `${nombre(niveau)} / 5` }}</span>
            <span class="petit m">{{ niveau === null ? t('preparation.creation.niveau_vide') : t('preparation.creation.niveau_n', { n: Object.keys(notes).length }) }}</span>
          </div>
          <div>
            <label
              class="k"
              for="wz-va"
            >{{ t('preparation.creation.valeur_phrase') }}</label>
            <textarea
              id="wz-va"
              v-model="valeurAttendue"
              :placeholder="t('preparation.creation.valeur_ex')"
            />
          </div>
        </div>

        <!-- 3 Combien, quand -->
        <div
          v-else-if="etape === 2"
          class="corps"
        >
          <div>
            <span class="k">{{ t('preparation.creation.taille') }}</span>
            <div
              class="aide"
              style="margin: 0 0 0.5rem"
            >
              {{ t('preparation.creation.taille_aide') }}
            </div>
            <div class="tailles">
              <button
                v-for="n in TAILLES"
                :key="n"
                type="button"
                class="taille"
                :aria-pressed="taille === n"
                @click="taille = n"
              >
                <b>{{ t(`preparation.chiffrage.tailles.${n}`) }}</b><span>{{ t(`preparation.chiffrage.fourchettes.${n}`) }}</span>
              </button>
            </div>
          </div>
          <div class="deux">
            <div>
              <label
                class="k"
                for="wz-trim"
              >{{ t('preparation.creation.demarrage') }}</label>
              <select
                id="wz-trim"
                v-model="demarrage"
              >
                <option value="">
                  {{ t('preparation.creation.pas_connu') }}
                </option>
                <option
                  v-for="q in trimestres"
                  :key="q"
                  :value="q"
                >
                  {{ libelleTrimestre(q) }}
                </option>
              </select>
            </div>
            <div>
              <label
                class="k"
                for="wz-dur"
              >{{ t('preparation.creation.duree') }}</label>
              <select
                id="wz-dur"
                v-model="duree"
              >
                <option value="">
                  {{ t('preparation.creation.pas_connue') }}
                </option>
                <option
                  v-for="n in [1, 2, 3, 4]"
                  :key="n"
                  :value="String(n)"
                >
                  {{ t('preparation.creation.trimestre', { n }, n) }}
                </option>
              </select>
            </div>
          </div>
          <div class="encart">
            <span
              class="k"
              style="margin: 0"
            >{{ t('preparation.creation.place.titre') }}</span>
            <span class="petit">{{ taille === null ? t('preparation.creation.place.vide_taille') : niveau === null ? t('preparation.creation.place.vide_valeur') : t('preparation.creation.place.texte', { taille: t(`preparation.chiffrage.tailles.${taille}`), fourchette: t(`preparation.chiffrage.fourchettes.${taille}`), valeur: nombre(niveau) }) }}</span>
          </div>
        </div>

        <!-- 4 Qualification -->
        <div
          v-else-if="etape === 3"
          class="corps"
        >
          <p
            class="m petit"
            style="margin: 0"
          >
            {{ t('preparation.creation.qualif') }} <b>{{ t('preparation.creation.qualif_compte', { n: nbReponses }) }}</b>
          </p>
          <div
            v-for="q in QUESTIONS_QUALIFICATION"
            :key="q"
            class="q"
          >
            <label
              class="k"
              :for="`wz-q-${q}`"
              style="margin: 0"
            >{{ t(`preparation.creation.q.${q}`) }}</label>
            <div class="ligne">
              <span
                v-if="DEDUITES[q]"
                class="deduit"
              >{{ t('preparation.creation.deja_repondu', { source: DEDUITES[q] }) }}</span>
              <template v-else>
                <input
                  :id="`wz-q-${q}`"
                  v-model="reponses[q]"
                  type="text"
                  :placeholder="t('preparation.creation.reponse')"
                  :disabled="nsp[q]"
                >
                <label class="case"><input
                  v-model="nsp[q]"
                  type="checkbox"
                  @change="reponses[q] = ''"
                > {{ t('preparation.creation.nsp') }}</label>
              </template>
            </div>
          </div>
        </div>

        <!-- 5 Récapitulatif -->
        <div
          v-else
          class="corps"
        >
          <div
            class="deux"
            style="align-items: start"
          >
            <div>
              <h3 style="margin-bottom: 0.5rem">
                {{ t('preparation.creation.recap_titre') }}
              </h3>
              <table>
                <tbody>
                  <tr
                    v-for="[a, b] in lignes"
                    :key="a"
                  >
                    <td>{{ a }}</td><td>{{ b }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div style="display: grid; gap: 0.6rem">
              <h3>{{ t('preparation.creation.reste_titre') }}</h3>
              <ul class="manque">
                <li
                  v-for="m in manque"
                  :key="m"
                >
                  <span>{{ m }}</span><span class="pill att">{{ t('preparation.creation.a_completer') }}</span>
                </li>
              </ul>
              <p
                class="petit m"
                style="margin: 0"
              >
                {{ t('preparation.creation.reste_note') }}
              </p>
            </div>
          </div>
        </div>

        <div class="pied">
          <button
            type="button"
            class="btn"
            :disabled="etape === 0"
            @click="precedent"
          >
            {{ t('preparation.precedent') }}
          </button>
          <span
            class="m petit"
            style="margin-right: auto"
          >{{ t('preparation.creation.etape', { n: etape + 1 }) }}</span>
          <button
            type="button"
            class="btn l"
            @click="emit('ferme')"
          >
            {{ t('preparation.creation.annuler') }}
          </button>
          <button
            type="button"
            class="btn p"
            :disabled="envoi || !peutAvancer"
            data-testid="creer-suivant"
            @click="suivant"
          >
            {{ etape === 4 ? t('preparation.creation.creer') : t('preparation.creation.suivant') }}
          </button>
        </div>
      </div>
    </div>
  </Dialogue>
</template>
