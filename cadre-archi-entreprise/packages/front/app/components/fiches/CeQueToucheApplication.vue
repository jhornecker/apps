<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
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
const chargerIlots = async (): Promise<void> => {
  const ids = (section(SECTIONS.capacites)?.lignes ?? []).map((l) => l.id)
  const lus = await Promise.all(ids.map(async (id) => {
    try {
      const anc = (await api.lireFiche({ id })).hierarchie?.ancetres ?? []
      const parent = anc[anc.length - 1]
      return [id, parent === undefined ? '' : parent.titre] as const
    } catch { return [id, ''] as const }
  }))
  ilots.value = Object.fromEntries(lus)
}
onMounted(() => { void charger(); void chargerIlots() })
watch(() => [props.fiche.id, props.fiche.empreinte], () => { void charger(); void chargerIlots() })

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
    const r = await api.listerReferences({ texte: filtre.value.trim(), types: g.cibles, limite: 8, statuts: a === undefined ? undefined : champCible(a)?.statuts })
    const pris = new Set((section(cle)?.lignes ?? []).map((l) => l.id))
    candidats.value = r.filter((x) => !pris.has(x.id))
  } catch {
    candidats.value = []
  }
}
let minuteur: ReturnType<typeof setTimeout> | undefined
watch(filtre, () => {
  if (minuteur !== undefined) clearTimeout(minuteur)
  minuteur = setTimeout(() => void chercher(), 200)
})
const fermerAjout = (): void => { ajoutEn.value = undefined; filtre.value = ''; candidats.value = []; formulaire.value = undefined; erreur.value = '' }
const rattacher = (cle: string): void => { ajoutEn.value = cle; void chercher() }
const lier = async (cle: string, cible: string): Promise<void> => {
  const a = action(cle)
  if (occupe.value || a === undefined) return
  const reduite = avecCible(a, cible)
  if (reduite.champs.length > 0) { formulaire.value = reduite; return }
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
    @ouvrir="emit('ouvrir', $event)"
    @deplie="fermerAjout"
  >
    <template #liste="{ cle }">
      <MessageErreur :message="erreur" />
      <table
        v-if="section(cle) !== undefined && section(cle)!.lignes.length > 0"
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
        v-else
        class="vide"
      >
        {{ t('fiche.touche.vide') }}
      </p>
      <p
        v-if="!gerable(cle)"
        class="vide"
        data-testid="lecture-seule"
      >
        {{ t('fiche.touche_app.lecture_seule') }}
      </p>
      <div
        v-else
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
.candidats button { font: inherit; background: none; border: 0; cursor: pointer; text-align: left; color: var(--texte); }
.candidats button:hover { color: var(--couleur-accent); }
.vide, .aide { margin: 0.5rem 0 0; color: var(--texte-secondaire); }
</style>
