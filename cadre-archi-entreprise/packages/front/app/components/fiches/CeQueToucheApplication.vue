<script setup lang="ts">
import { computed, onActivated, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiNotation } from '~/api/notation'
import { useApiObjets } from '~/api/objets'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { construireCorps, type ActionConfig } from '~/utils/actions'
import type { ChampVue, FicheVue, SectionVue } from '~/utils/fiches/types'
import { actionAjoutLien, avecCible, champCible, corpsRetraitLien } from '~/utils/liens'
import type { Reference } from '~/utils/references'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'

/**
 * « Ce que touche l'application » (UX-E20, lot 2) : le même composant de pastilles que sur la fiche initiative, à la place de l'arbre « Environnement ».
 * Capacités servies (rattachables), initiatives, gaps, décisions et non-conformités sont en lecture seule (le lien se pose depuis l'autre fiche) ;
 * les technologies renvoient vers l'onglet d'adéquation technique. Une pastille à zéro est grisée et ne s'ouvre pas.
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const apiNotation = useApiNotation()
const { aRole } = useSession()
const formater = useFormatChamp()
const champDe = (champs: readonly ChampVue[], cle: string): string => { const c = champs.find((x) => x.cle === cle); return c === undefined ? '' : formater(c) }
const { erreur, executer, envoi: occupe } = useEnvoi({ generique: 'environnement.erreur' })

const SECTIONS = { capacites: 'sortant_sert_capacite', initiatives: 'entrant_touche_initiative', gaps: 'entrant_porte_sur_gap', decisions: 'entrant_modifie_decision', nc: 'entrant_concerne_nc' } as const
const section = (cle: string): SectionVue | undefined => props.fiche.sections.find((s) => s.cle === cle)
const nb = (cle: string): number => section(cle)?.lignes.length ?? 0

const nbTechnologies = ref(0)
const charger = async (): Promise<void> => {
  try {
    nbTechnologies.value = (await apiNotation.lireOngletNotation({ id: props.fiche.id })).technologies.length
  } catch {
    nbTechnologies.value = 0
  }
}
// Îlot de chaque capacité servie (image : colonne « Îlot ») : le parent direct, lu sur la fiche de la capacité.
const ilots = ref<Readonly<Record<string, string>>>({})
/** Enjeux servis par les capacités de l'application (C5) : lus sur la fiche de chaque capacité (ses enjeux qui la visent), en lecture seule. */
type EnjeuServi = { id: string; titre: string; via: readonly { id: string; titre: string }[] }
const enjeuxServis = ref<readonly EnjeuServi[]>([])
const chargerIlots = async (): Promise<void> => {
  const ids = (section(SECTIONS.capacites)?.lignes ?? []).map((l) => l.id)
  const lus = await Promise.all(ids.map(async (id) => {
    try {
      const f = await api.lireFiche({ id })
      const anc = f.hierarchie?.ancetres ?? []
      const parent = anc[anc.length - 1]
      return [id, parent === undefined ? '' : parent.titre, f.entrants.filter((e) => e.lien.type === 'vise' && e.source.type === 'enjeu').map((e) => e.source)] as const
    } catch { return [id, '', []] as const }
  }))
  ilots.value = Object.fromEntries(lus.map(([id, nom]) => [id, nom]))
  const parEnjeu = new Map<string, { id: string; titre: string; via: { id: string; titre: string }[] }>()
  const titres = new Map((section(SECTIONS.capacites)?.lignes ?? []).map((l) => [l.id, l.titre]))
  for (const [capacite, , enjeux] of lus) {
    for (const e of enjeux) {
      const deja = parEnjeu.get(e.id) ?? { id: e.id, titre: e.titre, via: [] }
      deja.via.push({ id: capacite, titre: titres.get(capacite) ?? capacite })
      parEnjeu.set(e.id, deja)
    }
  }
  enjeuxServis.value = [...parEnjeu.values()]
}
onMounted(() => { void charger(); void chargerIlots() })
// Toute relecture de la fiche (une saisie ailleurs, un retour d'onglet) relit aussi les compteurs : « 0 technologies » ne reste pas affiché après un ajout.
watch(() => props.fiche, () => { void charger(); void chargerIlots() })
onActivated(() => { void charger() })
if (globalThis.document !== undefined) {
  const relire = (): void => { if (globalThis.document.visibilityState === 'visible') void charger() }
  onMounted(() => globalThis.document.addEventListener('visibilitychange', relire))
  onBeforeUnmount(() => globalThis.document.removeEventListener('visibilitychange', relire))
}

const peutGerer = computed(() => aRole('architecte'))
const gerable = (cle: string): boolean => peutGerer.value && section(cle)?.gerable !== undefined && section(cle)?.gerable?.inverse !== true

const pastille = (cle: keyof typeof SECTIONS, cleLibelle: string): PastilleDepliable => {
  const n = nb(SECTIONS[cle])
  return { cle: SECTIONS[cle], libelle: t(`fiche.touche_app.${cleLibelle}`, { n }, n), vide: n === 0 && !gerable(SECTIONS[cle]) }
}
const pastilles = computed<readonly PastilleDepliable[]>(() => [
  pastille('capacites', 'capacites'),
  pastille('initiatives', 'initiatives'),
  pastille('gaps', 'gaps'),
  pastille('decisions', 'decisions'),
  { cle: 'technologies', libelle: t('fiche.touche_app.technologies', { n: nbTechnologies.value }, nbTechnologies.value), vide: nbTechnologies.value === 0, renvoi: { onglet: 'adequation-technique', vers: t('adequation.onglet.technique') } },
  pastille('nc', 'nc'),
  { cle: 'enjeux', libelle: t('fiche.touche_app.enjeux', { n: enjeuxServis.value.length }, enjeuxServis.value.length), vide: enjeuxServis.value.length === 0 },
])

const enteteColonne = (c: string): string => (te(`fiche.touche.colonne.${c}`) ? t(`fiche.touche.colonne.${c}`) : te(`fiche.champ.${c}`) ? t(`fiche.champ.${c}`) : c)
const detacher = async (cle: string, cible: string): Promise<void> => {
  const lien = section(cle)?.gerable?.lien
  if (occupe.value || lien === undefined) return
  await executer(async () => {
    await api.gererLien(corpsRetraitLien(props.fiche.id, lien, cible))
    emit('change')
  })
}

const ajoutEn = ref<string | undefined>(undefined)
const filtre = ref('')
const candidats = ref<readonly Reference[]>([])
/** Combien de candidats répondent à la recherche (la liste n'en montre que `MONTRES`) : une liste coupée le dit. */
const MONTRES = 8
const total = ref(0)
/** L'objet choisi à lier : le formulaire de couverture le rappelle par son nom. */
const sujet = ref('')
const formulaire = ref<ActionConfig | undefined>(undefined)
const action = (cle: string): ActionConfig | undefined => {
  const g = section(cle)?.gerable
  return g === undefined ? undefined : actionAjoutLien(g.lien, g.cibles)
}
const chercher = async (): Promise<void> => {
  const cle = ajoutEn.value
  const g = cle === undefined ? undefined : section(cle)?.gerable
  if (cle === undefined || g === undefined) return
  const a = action(cle)
  try {
    const r = await api.listerReferences({ texte: filtre.value.trim(), types: g.cibles, limite: 20, statuts: a === undefined ? undefined : champCible(a)?.statuts })
    const pris = new Set((section(cle)?.lignes ?? []).map((l) => l.id))
    const restants = r.filter((x) => !pris.has(x.id))
    total.value = restants.length
    candidats.value = restants.slice(0, MONTRES)
  } catch {
    candidats.value = []
    total.value = 0
  }
}
let minuteur: ReturnType<typeof setTimeout> | undefined
watch(filtre, () => {
  if (minuteur !== undefined) clearTimeout(minuteur)
  minuteur = setTimeout(() => void chercher(), 200)
})
const fermerAjout = (): void => { ajoutEn.value = undefined; filtre.value = ''; candidats.value = []; total.value = 0; sujet.value = ''; formulaire.value = undefined; erreur.value = '' }
const rattacher = (cle: string): void => { ajoutEn.value = cle; void chercher() }
const lier = async (cle: string, cible: string): Promise<void> => {
  const a = action(cle)
  if (occupe.value || a === undefined) return
  const reduite = avecCible(a, cible)
  if (reduite.champs.length > 0) {
    const choisi = candidats.value.find((x) => x.id === cible)
    sujet.value = choisi === undefined ? cible : `${choisi.id} · ${choisi.titre}`
    formulaire.value = reduite
    return
  }
  await executer(async () => {
    await api.executerCommande(reduite.commande, construireCorps(reduite, {}, props.fiche.id).corps)
    fermerAjout()
    emit('change')
  })
}
const termine = (): void => { fermerAjout(); emit('change') }
</script>

<template>
  <PastillesDepliables
    :titre="t('fiche.touche.titre_application')"
    :pastilles="pastilles"
    :ouverte-par-defaut="gerable(SECTIONS.capacites) ? SECTIONS.capacites : undefined"
    @ouvrir="emit('ouvrir', $event)"
    @deplie="fermerAjout"
  >
    <template #liste="{ cle }">
      <MessageErreur :message="erreur" />
      <template v-if="cle === 'enjeux'">
        <table
          v-if="enjeuxServis.length > 0"
          v-cartes
          class="tableau"
          data-testid="enjeux-servis"
        >
          <thead>
            <tr>
              <th scope="col">
                {{ t('fiche.touche_app.colonne.enjeux') }}
              </th>
              <th scope="col">
                {{ t('fiche.touche_app.via') }}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in enjeuxServis"
              :key="e.id"
            >
              <td><IdLink :id="e.id" /> {{ e.titre }}</td>
              <td>
                <span
                  v-for="(c, i) in e.via"
                  :key="c.id"
                ><template v-if="i > 0">, </template><IdLink :id="c.id" /> {{ c.titre }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        <p
          v-else
          class="vide"
        >
          {{ t('fiche.touche.vide') }}
        </p>
        <p class="vide">
          {{ t('fiche.touche_app.enjeux_lecture') }}
        </p>
      </template>
      <table
        v-else-if="section(cle) !== undefined && section(cle)!.lignes.length > 0"
        v-cartes
        class="tableau"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t(`fiche.touche_app.colonne.${cle}`) }}
            </th>
            <th scope="col">
              {{ cle === SECTIONS.capacites ? t('fiche.touche.colonne.ilot') : t('fiche.touche.colonne.statut') }}
            </th>
            <th
              v-for="c in section(cle)!.colonnes"
              :key="c.cle"
              scope="col"
            >
              {{ enteteColonne(c.cle) }}
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in section(cle)!.lignes"
            :key="l.id"
          >
            <td><IdLink :id="l.id" /> {{ l.titre }}</td>
            <td v-if="cle === SECTIONS.capacites">
              {{ ilots[l.id] ?? '' }}
            </td>
            <td v-else>
              <Pill
                v-if="l.type !== undefined && l.statut !== null"
                :type="l.type"
                :code="l.statut"
              />
            </td>
            <td
              v-for="c in section(cle)!.colonnes"
              :key="c.cle"
            >
              {{ champDe(l.champs, c.cle) }}
            </td>
            <td class="action">
              <button
                v-if="gerable(cle)"
                type="button"
                class="detacher"
                @click="detacher(cle, l.id)"
              >
                {{ t('fiche.touche.detacher') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <p
        v-else-if="cle !== 'enjeux'"
        class="vide"
      >
        {{ t('fiche.touche.vide') }}
      </p>
      <p
        v-if="cle !== 'enjeux' && !gerable(cle)"
        class="vide"
        data-testid="lecture-seule"
      >
        {{ t('fiche.touche_app.lecture_seule') }}
      </p>
      <div
        v-else-if="cle !== 'enjeux'"
        class="rattacher"
      >
        <button
          v-if="ajoutEn !== cle"
          type="button"
          class="bouton"
          @click="rattacher(cle)"
        >
          {{ t('fiche.touche_app.rattacher') }}
        </button>
        <template v-else>
          <FormulaireCommande
            v-if="formulaire"
            :action="formulaire"
            :id-objet="fiche.id"
            :sujet="sujet"
            @fait="termine"
            @ferme="formulaire = undefined"
          />
          <template v-else>
            <input
              v-model="filtre"
              type="search"
              class="filtre"
              :aria-label="t('fiche.touche.filtre')"
              :placeholder="t('fiche.touche.filtre')"
            >
            <ul class="candidats">
              <li
                v-for="c in candidats"
                :key="c.id"
              >
                <button
                  type="button"
                  @click="lier(cle, c.id)"
                >
                  <strong>{{ c.id }}</strong> {{ c.titre }}
                </button>
              </li>
              <li
                v-if="total > candidats.length"
                class="vide"
                data-testid="liste-tronquee"
              >
                {{ t('fiche.touche.tronque', { n: candidats.length, total }) }}
              </li>
              <li
                v-if="candidats.length === 0"
                class="vide"
              >
                {{ t('environnement.aucun_candidat') }}
              </li>
            </ul>
            <button
              type="button"
              class="bouton"
              @click="fermerAjout"
            >
              {{ t('environnement.fermer_ajout') }}
            </button>
          </template>
        </template>
        <span
          v-if="ajoutEn !== cle"
          class="aide"
        >{{ t('fiche.touche.aide_id') }}</span>
      </div>
    </template>
  </PastillesDepliables>
</template>

<style scoped>
.tableau { width: 100%; border-collapse: collapse; }
th { text-align: left; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.03em; color: var(--texte-secondaire); padding: 0.3rem 0.5rem; border-bottom: 1px solid var(--bordure); }
td { padding: 0.45rem 0.5rem; border-bottom: 1px solid var(--bordure); }
.action { text-align: right; white-space: nowrap; }
.detacher { font: inherit; background: none; border: 0; color: var(--texte-secondaire); cursor: pointer; }
.detacher:hover { color: var(--texte); text-decoration: underline; }
.rattacher { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; margin-top: 0.75rem; }
.bouton { font: inherit; padding: 0.3rem 0.85rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.filtre { font: inherit; padding: 0.35rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); min-width: 16rem; }
.candidats { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; flex-basis: 100%; }
@media (max-width: 56.25rem) { .candidats { grid-template-columns: minmax(0, 1fr); } }
.candidats button { font: inherit; background: none; border: 0; cursor: pointer; text-align: left; color: var(--texte); }
.candidats button:hover { color: var(--couleur-accent); }
.vide, .aide { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
</style>
