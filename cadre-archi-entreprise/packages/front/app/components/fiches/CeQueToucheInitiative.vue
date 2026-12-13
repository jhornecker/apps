<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiAdherences } from '~/api/adherences'
import type { DependanceApi } from '~/api/adherences.types'
import { useApiEnjeux } from '~/api/enjeux'
import { useApiObjets } from '~/api/objets'
import IdLink from '~/components/socle/IdLink.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import Pill from '~/components/socle/Pill.vue'
import { useEnvoi } from '~/composables/useEnvoi'
import { construireCorps, type ActionConfig } from '~/utils/actions'
import { corpsLienEnjeu, type LigneEnjeuServi } from '~/utils/enjeux-servis'
import type { ChampVue, FicheVue, SectionVue } from '~/utils/fiches/types'
import { actionAjoutLien, avecCible, champCible, corpsRetraitLien } from '~/utils/liens'
import type { Reference } from '~/utils/references'
import FenetreEnjeuxServis from './FenetreEnjeuxServis.vue'
import PastillesDepliables, { type PastilleDepliable } from './PastillesDepliables.vue'

/**
 * « Ce que touche l'initiative » : sept pastilles à la place de l'arbre « Environnement » (UX-E20). Les listes viennent de la fiche déjà chargée
 * (gaps visés, applications touchées, règles évaluées, non-conformités) et des enjeux servis ; dépendances et séances renvoient vers l'onglet
 * qui les détaille. Rattacher et détacher passent par les mêmes commandes que l'ancien arbre (le serveur reste l'autorité des droits).
 */
const props = defineProps<{ fiche: FicheVue }>()
const emit = defineEmits<{ change: []; ouvrir: [onglet: string] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const { date: formaterDate } = useFormat()
const apiEnjeux = useApiEnjeux()
const apiAdherences = useApiAdherences()
const { aRole } = useSession()
const formater = useFormatChamp()
const champDe = (champs: readonly ChampVue[], cle: string): string => { const c = champs.find((x) => x.cle === cle); return c === undefined ? '' : formater(c) }
const { erreur, executer, envoi: occupe } = useEnvoi({ generique: 'environnement.erreur' })

const enjeux = ref<readonly LigneEnjeuServi[] | undefined>(undefined)
const dependances = ref<readonly DependanceApi[]>([])
const nbDependances = computed(() => dependances.value.length)
/** Criticité et classement TIME des applications touchées (lus sur chaque application, tolérant : absents si la lecture échoue). */
const detailsApplications = ref<Record<string, { criticite: string | null; time: string | null }>>({})

/** Séances déjà posées sur une porte (à venir) : elles comptent avec celles qui ont traité l'initiative. */
const seancesPrevues = ref<readonly { porte: string; date: string }[]>([])
const chargerSeances = async (): Promise<void> => {
  try {
    const v = await api.lireValidation({ id: props.fiche.id })
    seancesPrevues.value = v.portes.filter((p) => p.prevue !== null && p.etat !== 'franchie').map((p) => ({ porte: p.libelle, date: p.prevue as string }))
  } catch {
    seancesPrevues.value = []
  }
}
const charger = async (): Promise<void> => {
  void chargerSeances()
  try {
    enjeux.value = (await apiEnjeux.lireEnjeuxServis({ initiative: props.fiche.id })).lignes
  } catch {
    enjeux.value = undefined
  }
  try {
    const d = await apiAdherences.lireDependancesInitiative({ id: props.fiche.id })
    dependances.value = d.noeuds.flatMap((n) => n.dependDe)
  } catch {
    dependances.value = []
  }
  await chargerApplications()
}
const chargerApplications = async (): Promise<void> => {
  const lignes = section('sortant_touche')?.lignes ?? []
  const lues = await Promise.all(lignes.map(async (l) => {
    try {
      const b = (await api.lireFiche({ id: l.id })).objet
      return [l.id, { criticite: typeof b['criticite'] === 'string' ? b['criticite'] : null, time: typeof b['time'] === 'string' ? b['time'] : null }] as const
    } catch {
      return [l.id, { criticite: null, time: null }] as const
    }
  }))
  detailsApplications.value = Object.fromEntries(lues)
}
onMounted(charger)
watch(() => [props.fiche.id, props.fiche.empreinte], () => { void charger() })

/** La pastille « séances » lit la section des instances qui ont traité l'initiative. */
const section = (cle: string): SectionVue | undefined => props.fiche.sections.find((s) => s.cle === (cle === 'seances' ? 'entrant_traite_instance' : cle))
const nb = (cle: string): number => section(cle)?.lignes.length ?? 0
const libelle = (cle: string, n: number): string => t(`fiche.touche.${cle}`, { n }, n)

const pastilles = computed<readonly PastilleDepliable[]>(() => [
  { cle: 'sortant_vise', libelle: libelle('gaps', nb('sortant_vise')) },
  ...(enjeux.value === undefined ? [] : [{ cle: 'enjeux', libelle: libelle('enjeux', enjeux.value.length) }]),
  { cle: 'sortant_touche', libelle: libelle('applications', nb('sortant_touche')) },
  { cle: 'sortant_evaluee_sur', libelle: libelle('regles', nb('sortant_evaluee_sur')) },
  { cle: 'entrant_concerne_nc', libelle: libelle('nc', nb('entrant_concerne_nc')) },
  { cle: 'dependances', libelle: libelle('dependances', nbDependances.value) },
  { cle: 'seances', libelle: libelle('seances', nb('entrant_traite_instance') + seancesPrevues.value.length) },
])

/** Colonnes de chaque liste : un en-tête et une valeur par colonne (les listes n'ont pas les mêmes). */
const colonnesDe = (cle: string): readonly string[] => {
  const base = cle === 'sortant_touche' ? ['criticite', 'time'] : []
  return [...base, ...(section(cle)?.colonnes ?? []).map((c) => c.cle)]
}
const enteteColonne = (c: string): string => (te(`fiche.touche.colonne.${c}`) ? t(`fiche.touche.colonne.${c}`) : te(`fiche.champ.${c}`) ? t(`fiche.champ.${c}`) : c)

const peutGerer = computed(() => aRole('architecte') || aRole('porteur'))
const gerable = (cle: string): boolean => peutGerer.value && section(cle)?.gerable !== undefined && section(cle)?.gerable?.inverse !== true
const detacher = async (cle: string, cible: string): Promise<void> => {
  const lien = section(cle)?.gerable?.lien
  if (occupe.value || lien === undefined) return
  await executer(async () => {
    await api.gererLien(corpsRetraitLien(props.fiche.id, lien, cible))
    emit('change')
  })
}
const detacherEnjeu = async (id: string): Promise<void> => {
  await executer(async () => {
    await api.gererLien(corpsLienEnjeu(props.fiche.id, id, 'retirer'))
    await charger()
  })
}

// Rattachement : recherche libre dans la liste dépliée, un clic sur un candidat pose le lien (formulaire des attributs s'il en reste à saisir).
const ajoutEn = ref<string | undefined>(undefined)
const filtre = ref('')
const candidats = ref<readonly Reference[]>([])
const formulaire = ref<ActionConfig | undefined>(undefined)
const fenetreEnjeux = ref(false)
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
const rattacher = (cle: string): void => {
  if (cle === 'enjeux') { fenetreEnjeux.value = true; return }
  ajoutEn.value = cle
  void chercher()
}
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
const enjeuxRattaches = async (): Promise<void> => { fenetreEnjeux.value = false; await charger() }
const repli = ref<InstanceType<typeof PastillesDepliables> | null>(null)
</script>

<template>
  <PastillesDepliables
    ref="repli"
    :titre="t('fiche.touche.titre_initiative')"
    :pastilles="pastilles"
    @ouvrir="emit('ouvrir', $event)"
    @deplie="fermerAjout"
  >
    <template #liste="{ cle }">
      <MessageErreur :message="erreur" />
      <ul
        v-if="cle === 'seances' && seancesPrevues.length > 0"
        class="seances-prevues"
      >
        <li
          v-for="sp in seancesPrevues"
          :key="sp.porte"
        >
          {{ t('fiche.touche.seance_prevue', { porte: sp.porte, date: formaterDate(sp.date) }) }}
        </li>
      </ul>
      <!-- Enjeux servis -->
      <table
        v-if="cle === 'enjeux' && enjeux !== undefined"
        class="tableau"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t('fiche.touche.colonne.enjeu') }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.niveau') }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.lien') }}
            </th>
            <th />
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="l in enjeux"
            :key="l.id"
          >
            <td><IdLink :id="l.id" /> {{ l.titre }}</td>
            <td>{{ t(`fiche.touche.niveau.${l.niveau}`) }}</td>
            <td>{{ t(`fiche.touche.lien.${l.lien}`) }}</td>
            <td class="action">
              <button
                v-if="l.lien === 'direct' && peutGerer"
                type="button"
                class="detacher"
                @click="detacherEnjeu(l.id)"
              >
                {{ t('fiche.touche.detacher') }}
              </button>
            </td>
          </tr>
        </tbody>
      </table>
      <!-- Dépendances de l'initiative et de ses lots -->
      <table
        v-else-if="cle === 'dependances' && dependances.length > 0"
        class="tableau"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t('fiche.touche.colonne.dependance') }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.cible') }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.criticite_dep') }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.etat') }}
            </th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="d in dependances"
            :key="d.id"
          >
            <td><IdLink :id="d.source" /></td>
            <td><IdLink :id="d.cibleResolue ?? d.cible" /> {{ d.cibleTitre ?? '' }}</td>
            <td>{{ te(`dependances.criticite.${d.criticite}`) ? t(`dependances.criticite.${d.criticite}`) : d.criticite }}</td>
            <td>{{ te(`dependances.etat.${d.etat}`) ? t(`dependances.etat.${d.etat}`) : d.etat }}</td>
          </tr>
        </tbody>
      </table>
      <!-- Listes issues des liens de la fiche -->
      <table
        v-else-if="cle !== 'dependances' && section(cle) !== undefined && section(cle)!.lignes.length > 0"
        class="tableau"
      >
        <thead>
          <tr>
            <th scope="col">
              {{ t(`fiche.touche.colonne.${cle}`) }}
            </th>
            <th scope="col">
              {{ t('fiche.touche.colonne.statut') }}
            </th>
            <th
              v-for="c in colonnesDe(cle)"
              :key="c"
              scope="col"
            >
              {{ enteteColonne(c) }}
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
            <td>
              <Pill
                v-if="l.type !== undefined && l.statut !== null"
                :type="l.type"
                :code="l.statut"
              />
            </td>
            <td
              v-for="c in colonnesDe(cle)"
              :key="c"
            >
              <template v-if="c === 'criticite' || c === 'time'">
                <template v-if="detailsApplications[l.id]?.[c] != null">
                  {{ t(`code.${c}.${detailsApplications[l.id]![c]}`) }}
                </template>
              </template>
              <template v-else>
                {{ champDe(l.champs, c) }}
              </template>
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

      <div
        v-if="cle === 'enjeux' ? peutGerer : gerable(cle)"
        class="rattacher"
      >
        <button
          v-if="ajoutEn !== cle"
          type="button"
          class="bouton"
          @click="rattacher(cle)"
        >
          {{ t(`fiche.touche.rattacher.${cle}`) }}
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
  <FenetreEnjeuxServis
    v-if="fenetreEnjeux && enjeux !== undefined"
    :initiative="fiche.id"
    :titre="fiche.titre"
    :lignes="enjeux"
    @fait="enjeuxRattaches"
    @ferme="fenetreEnjeux = false"
  />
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
.vide, .aide { margin: 0; color: var(--texte-secondaire); }
.seances-prevues { margin: 0 0 0.5rem; padding-left: 1.1rem; }
</style>
