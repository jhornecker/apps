<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import CreerOpportunite from '~/components/preparation/CreerOpportunite.vue'
import type { Colonne } from '~/components/socle/Tableau.vue'
import BoutonPlus from '~/components/socle/BoutonPlus.vue'
import ColonnesCartes, { type ColonneListe, type RepliListe } from '~/components/socle/ColonnesCartes.vue'
import CelluleChamp from '~/components/socle/CelluleChamp.vue'
import GroupeCases from '~/components/socle/GroupeCases.vue'
import FiltresAccordeon from '~/components/socle/FiltresAccordeon.vue'
import MenuStatut from '~/components/socle/MenuStatut.vue'
import PastilleOrigine from '~/components/socle/PastilleOrigine.vue'
import { messages } from '~/i18n/messages'
import { creationVisible } from '~/utils/actions'
import { useContextePage } from '~/composables/useContextePage'
import { declarationListe } from '~/utils/contexte-page'
import { formaterChamp } from '~/utils/fiches/format'
import type { ChampVue, ResumeApi } from '~/utils/fiches/types'
import { estId, lienFiche } from '~/utils/ids'
import { useTitresObjets } from '~/composables/useTitresObjets'
import { encoderPersonne } from '~/utils/personnes'
import { LISTES, type FiltreListe } from '~/utils/listes'

/** Liste d'une rubrique, pilotée par `utils/listes.ts` : filtres, tableau triable, création, ouverture de la fiche. */
type Ligne = ResumeApi & { extrait: Record<string, string | number | null>; /** Colonnes de personne désignée par l'annuaire → identifiant d'annuaire : l'édition sur place garde le lien. */ designees?: Record<string, string> }
const props = defineProps<{
  rubrique: string
  /** Colonnes calculées par la page (ex. attente d'un ADR), par ID d'objet. */
  supplements?: { colonnes: readonly { cle: string; libelle: string }[]; valeurs: Readonly<Record<string, Readonly<Record<string, string>>>> }
  /** Filtre posé par la page (ex. tags) : seules ces lignes sont affichées. Absent : toutes. */
  idsVisibles?: ReadonlySet<string> | undefined
  /** Colonnes du type masquées par la page (sélecteur de colonnes). */
  masquees?: ReadonlySet<string> | undefined
  /** Nombre de filtres posés par la page, ajouté au compteur de l'accordéon. */
  filtresPage?: number
  /** Regroupement posé par la page (remplace celui d'un champ) : colonnes fixes, et chaque ligne dit sa colonne et sa zone (`fenetre`, ou un repli sous les colonnes). `null` : ligne non montrée en colonnes. */
  classement?: { colonnes: readonly { cle: string; libelle: string }[]; replis: readonly { cle: string; libelle: string }[]; classer: (l: { id: string; typeDecision: string; statut: string; dateDecision: string | null }) => { colonne: string; zone: string } | null }
}>()
/** `requete` : le statut et les filtres de la page posés dans la liste, tels que le serveur les reçoit (pour l'export). */
const emit = defineEmits<{ affichage: [vue: { colonnes: readonly { cle: string; libelle: string }[]; lignes: readonly Readonly<Record<string, string>>[]; requete: { statut?: string; filtres?: Readonly<Record<string, string>> } }] }>()
const { t, te } = useI18n()
const { date, echeance, nombre } = useFormat()
const { libelleStatut } = useI18nStatut()
const { etat: session } = useSession()
const api = useApiObjets()
const { parametrage, charger: chargerParametrage, libelle: libellePortefeuille } = useParametrage()
const { actives: extensions } = useExtensions()

const config = computed(() => LISTES[props.rubrique])
const lignes = ref<readonly Ligne[]>([])
const etat = ref<'chargement' | 'erreur' | 'pret'>('chargement')
/** Chaque filtre démarre à « tous » (valeur vide) : l'option « Toutes les … » est sélectionnée d'emblée. */
const filtresVides = (): Record<string, string> => Object.fromEntries((LISTES[props.rubrique]?.filtres ?? []).map((f) => [f.cle, '']))
const filtres = ref<Record<string, string>>(filtresVides())
const statut = ref('')
/** Rubrique à cases à cocher (`casesCochables`) : valeurs cochées par filtre (clé `statut` pour le statut), appliquées ici sur les lignes reçues. */
const cochees = ref<Record<string, string[]>>({})
const cocher = (cle: string, v: string[]): void => { cochees.value = { ...cochees.value, [cle]: v } }
const nbCochees = computed(() => Object.values(cochees.value).filter((v) => v.length > 0).length)
const creer = ref(false)
const creation = computed(() => (config.value ? creationVisible(config.value.type, session.value.roles, extensions.value) : undefined))
const codesStatut = computed<string[]>(() => {
  const statuts = (messages['fr']?.['statut'] ?? {}) as Record<string, Record<string, string>>
  return Object.keys(statuts[config.value?.type ?? ''] ?? {})
})
let courante = 0

/** `silencieux` : après une modification sur place, la liste se relit sans repasser par « chargement » (le tri, le filtre et le focus du tableau sont gardés). */
const charger = async (silencieux = false): Promise<void> => {
  const c = config.value
  if (!c) return
  const numero = ++courante
  if (silencieux !== true || etat.value !== 'pret') etat.value = 'chargement'
  const filtresActifs = config.value?.casesCochables === true ? {} : Object.fromEntries(Object.entries(filtres.value).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, v.trim()]))
  try {
    const r = await api.listerObjets<Ligne>({ type: c.type, statut: statut.value, filtres: filtresActifs })
    if (numero !== courante) return
    lignes.value = r
    etat.value = 'pret'
  } catch {
    if (numero === courante) etat.value = 'erreur'
  }
}
const route = useRoute()
onMounted(() => {
  // Un lien du menu (`?statut=soumise`) arrive filtré : la liste montre ce que le compteur du menu compte (E1/E18).
  const demande = route.query['statut']
  if (typeof demande === 'string' && demande !== '' && config.value !== undefined) {
    if (config.value.casesCochables) cocher('statut', [demande])
    else statut.value = demande
  }
  void chargerParametrage()
  void charger()
})
watch(() => props.rubrique, () => {
  statut.value = ''
  cochees.value = {}
  filtres.value = filtresVides()
})
watch([statut, filtres, () => props.rubrique], () => charger(), { deep: true })

// L'assistant connaît la liste affichée : son type, ses filtres et le nombre de lignes (UX-E13-F01). Le serveur revalide, rien d'autre n'est envoyé.
const contexte = useContextePage(() => (config.value === undefined || etat.value !== 'pret'
  ? null
  : declarationListe({ type: config.value.type, rubrique: t(`navigation.${props.rubrique}`, props.rubrique), statut: statut.value, filtres: filtres.value, nombre: lignes.value.length })))
// Un objet vient d'être enregistré par l'assistant : la liste se relit sur place (tri, filtre et focus gardés).
watch(() => contexte.enregistre.value.n, () => { void charger(true) })
// Une création faite ailleurs (autre onglet, autre conversation) : la liste se relit quand on y revient (rejeu 19/12, A5).
const auRetour = (): void => { if (document.visibilityState === 'visible' && etat.value === 'pret') void charger(true) }
onMounted(() => { document.addEventListener('visibilitychange', auRetour) })
onBeforeUnmount(() => { document.removeEventListener('visibilitychange', auRetour) })

const formater = (c: ChampVue): string => formaterChamp(c, { t, te, date, echeance, nombre, portefeuille: libellePortefeuille })
/** Options d'un filtre : figées, ou tirées du paramétrage (portefeuilles ou origines). */
const optionsFiltre = (f: FiltreListe): readonly { valeur: string; libelle: string }[] => {
  if (f.kind === 'code') return f.options.filter((o) => (extensions.value.includes('architecture') || !(f.reservees ?? []).includes(o)) && (extensions.value.includes('budget') || !(f.reserveesBudget ?? []).includes(o))).map((o) => ({ valeur: o, libelle: te(`choix.${f.espace}.${o}`) ? t(`choix.${f.espace}.${o}`) : o }))
  if (f.kind !== 'parametre') return []
  return f.source === 'portefeuilles'
    ? parametrage.value.portefeuilles.map((p) => ({ valeur: p.code, libelle: p.libelle }))
    : parametrage.value.origines.map((o) => ({ valeur: o, libelle: te(`code.origine.${o}`) ? t(`code.origine.${o}`) : o }))
}
/** Filtres actifs : le statut et chaque filtre renseigné (ce que montre le compteur de l'accordéon). */
const nbFiltres = computed(() => (props.filtresPage ?? 0) + nbCochees.value + (statut.value === '' ? 0 : 1) + Object.values(filtres.value).filter((v) => String(v ?? '').trim() !== '').length)
const parametree = (cle: string): boolean => cle === 'portefeuille' || cle === 'origine'
const colonnes = computed<Colonne[]>(() => [
  { cle: 'id', libelle: t('fiche.champ.id'), carte: 'repere' as const },
  { cle: 'titre', libelle: t('fiche.champ.titre'), carte: 'titre' as const },
  ...(config.value?.colonnes ?? []).filter((c) => props.masquees?.has(c.cle) !== true).map((c, i) => ({ cle: c.cle, ...(i >= 3 ? { carte: 'masque' as const } : {}), libelle: t(`fiche.champ.${c.cle}`), ...(c.cle === config.value?.triInitial?.cle ? { texte: (l: Readonly<Record<string, unknown>>) => String(l[`brut_${c.cle}`] ?? '') } : {}) })),
  ...(props.supplements?.colonnes ?? []),
  { cle: 'statutTexte', libelle: t('fiche.champ.statut'), carte: 'info' as const },
])
/** Ligne retenue par les cases cochées : au moins une valeur cochée par groupe renseigné. */
const cochee = (l: Ligne): boolean => Object.entries(cochees.value).every(([cle, v]) => v.length === 0 || v.includes(cle === 'statut' ? l.statut : String(l.extrait[cle] ?? '')))
/** Tri par défaut de la rubrique (`triInitial`) : appliqué à l'ordre des lignes, donc aussi aux cartes des colonnes. */
const ordonnees = computed<readonly Ligne[]>(() => {
  const ti = config.value?.triInitial
  if (ti === undefined) return lignes.value
  const val = (l: Ligne): string => String(l.extrait[ti.cle] ?? '')
  const sens = ti.sens === 'desc' ? -1 : 1
  return lignes.value.map((l, i) => [l, i] as const).sort(([x, i], [y, j]) => {
    const vx = val(x)
    const vy = val(y)
    if (vx === '' || vy === '') return (vx === '' ? 1 : 0) - (vy === '' ? 1 : 0) || i - j
    return sens * (vx < vy ? -1 : vx > vy ? 1 : 0) || i - j
  }).map(([l]) => l)
})
/** Règle « on garde les codes mais avec leur libellé » : une colonne texte qui ne contient qu'un identifiant (règle violée, objet concerné) le dit avec le titre de l'objet. */
const citesListe = useTitresObjets()
const estCite = (v: unknown): v is string => typeof v === 'string' && estId(v)
const idsCites = computed(() => ordonnees.value.flatMap((l) => (config.value?.colonnes ?? []).filter((c) => c.format === 'texte').map((c) => l.extrait[c.cle]).filter(estCite)))
watch(idsCites, (ids) => { void citesListe.charger(ids) }, { immediate: true })
const avecLibelle = (c: { format: string }, valeur: unknown, texte: string): string => (c.format === 'texte' && estCite(valeur) && citesListe.titre(valeur) !== valeur ? `${valeur} ${citesListe.titre(valeur)}` : texte)
const donnees = computed(() =>
  ordonnees.value.filter((l) => (props.idsVisibles === undefined || props.idsVisibles.has(l.id)) && cochee(l)).map((l) => ({
    id: l.id,
    titre: l.titre,
    type: l.type,
    statut: l.statut,
    statutTexte: libelleStatut(l.type, l.statut),
    atteignables: l.statutsAtteignables ?? [],
    modifiable: l.modifiable ?? [],
    objet: { id: l.id, type: l.type, titre: l.titre, statut: l.statut, ...l.extrait, ...Object.fromEntries(Object.entries(l.designees ?? {}).map(([cle, id]) => [cle, { annuaire: id }])) },
    ...Object.fromEntries((config.value?.colonnes ?? []).map((c) => [`brut_${c.cle}`, l.designees?.[c.cle] === undefined ? (l.extrait[c.cle] ?? null) : encoderPersonne({ annuaire: l.designees[c.cle] })])),
    ...Object.fromEntries((props.supplements?.colonnes ?? []).map((c) => [c.cle, props.supplements?.valeurs[l.id]?.[c.cle] ?? ''])),
    ...Object.fromEntries((config.value?.colonnes ?? []).map((c) => [c.cle, avecLibelle(c, l.extrait[c.cle], formater({ ...c, valeur: l.extrait[c.cle] ?? undefined }))])),
  })),
)
const requeteExport = (): { statut?: string; filtres?: Readonly<Record<string, string>> } => {
  const posés = config.value?.casesCochables === true ? {} : Object.fromEntries(Object.entries(filtres.value).filter(([, v]) => v.trim() !== '').map(([k, v]) => [k, v.trim()]))
  return { ...(statut.value === '' ? {} : { statut: statut.value }), ...(Object.keys(posés).length === 0 ? {} : { filtres: posés }) }
}
/** Ce que le tableau montre (après tous les filtres) : la page s'en sert pour l'export. */
const affichees = (l: readonly Readonly<Record<string, unknown>>[]): void => {
  emit('affichage', { colonnes: colonnes.value.map((c) => ({ cle: c.cle, libelle: c.libelle })), lignes: l.map((x) => Object.fromEntries(colonnes.value.map((c) => [c.cle, String(x[c.cle] ?? '')]))), requete: requeteExport() })
}
const vue = ref<'colonnes' | 'tableau'>('colonnes')
const groupeActif = computed(() => ((config.value?.groupePar !== undefined || props.classement !== undefined) && vue.value === 'colonnes' ? (config.value?.groupePar ?? 'classement') : undefined))
/** Colonnes de cartes : une par valeur du filtre du champ de regroupement (même vides), plus « Autres » pour une valeur hors liste. */
const colonnesCartes = computed<readonly ColonneListe[]>(() => {
  if (props.classement !== undefined) return colonnesClassees('fenetre')
  const g = config.value?.groupePar
  const f = (config.value?.filtres ?? []).find((x) => x.cle === g)
  if (g === undefined || f === undefined) return []
  const options = optionsFiltre(f)
  const reperesDe = (l: (typeof donnees.value)[number]): { libelle: string; valeur: string }[] =>
    [...(config.value?.colonnes ?? []), ...(props.supplements?.colonnes ?? [])]
      .filter((c) => c.cle !== g)
      .flatMap((c) => {
        const valeur = String((l as Record<string, unknown>)[c.cle] ?? '')
        return valeur === '' ? [] : [{ libelle: t(`fiche.champ.${c.cle}`, c.cle), valeur }]
      })
  const carte = (l: (typeof donnees.value)[number]) => ({ id: l.id, titre: l.titre, type: l.type, statut: l.statut, atteignables: l.atteignables, reperes: reperesDe(l) })
  const brut = (l: (typeof donnees.value)[number]): unknown => (l as Record<string, unknown>)[`brut_${g}`]
  const connues = new Set(options.map((o) => o.valeur))
  const colonnes = options.map((o) => ({ cle: o.valeur, libelle: o.libelle, cartes: donnees.value.filter((l) => brut(l) === o.valeur).map(carte) }))
  const autres = donnees.value.filter((l) => !connues.has(String(brut(l) ?? '')))
  return autres.length === 0 ? colonnes : [...colonnes, { cle: '_autres', libelle: t('liste.colonne_autre'), cartes: autres.map(carte) }]
})
/** Classement de la page : les cartes de la zone demandée, rangées dans les colonnes de la page (type, statut et date lus dans les valeurs brutes de la ligne). */
const colonnesClassees = (zone: string): readonly ColonneListe[] => {
  const c = props.classement
  if (c === undefined) return []
  const reperes = (l: (typeof donnees.value)[number]): { libelle: string; valeur: string }[] =>
    [...(config.value?.colonnes ?? []), ...(props.supplements?.colonnes ?? [])].flatMap((x) => {
      const valeur = String((l as Record<string, unknown>)[x.cle] ?? '')
      return valeur === '' ? [] : [{ libelle: t(`fiche.champ.${x.cle}`, x.cle), valeur }]
    })
  const rang = donnees.value.flatMap((l) => {
    const r = c.classer({ id: l.id, typeDecision: String((l as Record<string, unknown>)['brut_typeDecision'] ?? ''), statut: l.statut, dateDecision: ((l as Record<string, unknown>)['brut_dateDecision'] as string | null) ?? null })
    return r === null ? [] : [{ l, ...r }]
  })
  return c.colonnes.map((col) => ({
    cle: col.cle, libelle: col.libelle,
    cartes: rang.filter((x) => x.colonne === col.cle && x.zone === zone).map((x) => ({ id: x.l.id, titre: x.l.titre, type: x.l.type, statut: x.l.statut, atteignables: x.l.atteignables, reperes: reperes(x.l) })),
  }))
}
const replisCartes = computed<readonly RepliListe[]>(() => (props.classement?.replis ?? []).map((r) => ({ cle: r.cle, libelle: r.libelle, colonnes: colonnesClassees(r.cle).filter((c) => c.cartes.length > 0) })).filter((r) => r.colonnes.length > 0))
const ouvrir = async (l: Readonly<Record<string, unknown>>): Promise<void> => {
  await navigateTo(lienFiche(String(l['id'])))
}
const cree = async (resultat: unknown): Promise<void> => {
  creer.value = false
  const id = (resultat as { id?: unknown } | null)?.id
  if (typeof id === 'string') await navigateTo(lienFiche(id))
  else await charger()
}
/**
 * Non-conformités : la ligne entière prend un fond rouge léger (majeure) ou orange léger (moyenne). Règles : une règle violée par au moins
 * une NC ouverte (compte du serveur) prend le fond orange léger. Les autres listes ne changent pas.
 */
const classeLigne = (l: Record<string, unknown>): string | undefined => {
  if (props.rubrique === 'regles') return typeof l['brut_ncOuvertes'] === 'number' && l['brut_ncOuvertes'] > 0 ? 'ligne-moyenne' : undefined
  if (props.rubrique !== 'nc') return undefined
  return l['brut_gravite'] === 'majeure' ? 'ligne-grave' : l['brut_gravite'] === 'moyenne' ? 'ligne-moyenne' : undefined
}
</script>

<template>
  <Carte v-if="config">
    <p
      v-if="config.type === 'initiative' && parametrage.erreur"
      class="alerte"
      role="alert"
    >
      {{ t('portefeuilles.parametrage_invalide', { erreur: parametrage.erreur }) }}
    </p>
    <div class="barre">
      <FiltresAccordeon :nombre="nbFiltres">
        <template v-if="config.casesCochables">
          <GroupeCases
            :legende="t('fiche.champ.statut')"
            :choix="codesStatut.map((s) => ({ valeur: s, libelle: libelleStatut(config!.type, s) }))"
            :model-value="cochees['statut'] ?? []"
            @update:model-value="cocher('statut', $event)"
          />
          <GroupeCases
            v-for="f in config.filtres.filter((x) => x.kind !== 'texte')"
            :key="f.cle"
            :legende="t(`fiche.champ.${f.cle}`)"
            :choix="optionsFiltre(f)"
            :model-value="cochees[f.cle] ?? []"
            @update:model-value="cocher(f.cle, $event)"
          />
        </template>
        <template v-else>
          <label>
            <span class="legende">{{ t('fiche.champ.statut') }}</span>
            <select v-model="statut">
              <option value="">
                {{ t('liste.tous_statuts') }}
              </option>
              <option
                v-for="s in codesStatut"
                :key="s"
                :value="s"
              >
                {{ libelleStatut(config.type, s) }}
              </option>
            </select>
          </label>
          <label
            v-for="f in config.filtres"
            :key="f.cle"
          >
            <span class="legende">{{ t(`fiche.champ.${f.cle}`) }}</span>
            <select
              v-if="f.kind === 'code' || f.kind === 'parametre'"
              v-model="filtres[f.cle]"
            >
              <option value="">
                {{ te(`liste.tous.${f.cle}`) ? t(`liste.tous.${f.cle}`) : t(`fiche.champ.${f.cle}`) }}
              </option>
              <option
                v-for="o in optionsFiltre(f)"
                :key="o.valeur"
                :value="o.valeur"
              >
                {{ o.libelle }}
              </option>
            </select>
            <input
              v-else
              v-model="filtres[f.cle]"
              type="search"
              :placeholder="t(`fiche.champ.${f.cle}`)"
            >
          </label>
        </template>
        <slot name="filtres" />
      </FiltresAccordeon>
      <p
        v-if="nbFiltres > 0 && classement"
        class="total-liste"
        role="status"
        data-testid="total-liste"
      >
        {{ t('liste.total', { n: donnees.length }, donnees.length) }}
      </p>
      <div
        v-if="config.groupePar || classement"
        class="bascule"
        role="group"
        :aria-label="t('liste.vue.etiquette')"
      >
        <button
          type="button"
          :aria-pressed="vue === 'colonnes'"
          @click="vue = 'colonnes'"
        >
          {{ t('liste.vue.colonnes') }}
        </button>
        <button
          type="button"
          :aria-pressed="vue === 'tableau'"
          @click="vue = 'tableau'"
        >
          {{ t('liste.vue.tableau') }}
        </button>
      </div>
      <slot name="outils" />
      <BoutonPlus
        v-if="creation"
        :libelle="t(`action.titre.${creation.cle}`)"
        @click="creer = true"
      />
    </div>
    <Chargement v-if="etat === 'chargement'" />
    <Erreur
      v-else-if="etat === 'erreur'"
      @reessayer="charger"
    />
    <ColonnesCartes
      v-else-if="groupeActif"
      :colonnes="colonnesCartes"
      :replis="replisCartes"
      @change="charger(true)"
    />
    <Tableau
      v-else
      :colonnes="colonnes"
      :lignes="donnees"
      :tri-initial="config.triInitial"
      cle-ligne="id"
      filtrable
      ouvrable
      puces="statutTexte"
      :classe-ligne="classeLigne"
      @ouvrir="ouvrir"
      @affichees="affichees"
    >
      <template #cell-id="{ valeur }">
        <IdLink :id="String(valeur)" />
      </template>
      <template #cell-titre="{ ligne, valeur }">
        <CelluleChamp
          :type="ligne['type'] as never"
          :objet="ligne['objet'] as never"
          :modifiable="ligne['modifiable'] as readonly string[]"
          cle="titre"
          :libelle="String(valeur ?? '')"
          :valeur="String(valeur ?? '')"
          @change="charger(true)"
        />
      </template>
      <template
        v-for="c in config?.colonnes ?? []"
        :key="c.cle"
        #[`cell-${c.cle}`]="{ ligne, valeur }"
      >
        <PastilleOrigine
          v-if="c.cle === 'origine' && ligne['brut_origine']"
          :code="String(ligne['brut_origine'])"
          :origines="parametrage.origines"
        />
        <span v-else-if="parametree(c.cle)">{{ valeur }}</span>
        <CelluleChamp
          v-else
          :type="ligne['type'] as never"
          :objet="ligne['objet'] as never"
          :modifiable="ligne['modifiable'] as readonly string[]"
          :cle="c.cle"
          :code="c.code"
          :libelle="String(valeur ?? '')"
          :valeur="ligne[`brut_${c.cle}`] as never"
          @change="charger(true)"
        />
      </template>
      <template #cell-statutTexte="{ ligne }">
        <MenuStatut
          :id="String(ligne['id'])"
          :type="ligne['type'] as never"
          :statut="String(ligne['statut'])"
          :atteignables="ligne['atteignables'] as readonly string[]"
          @change="charger(true)"
        />
      </template>
    </Tableau>
    <CreerOpportunite
      v-if="creer && creation && creation.cle === 'creer_initiative'"
      @ferme="creer = false"
      @cree="(id) => { creer = false; void navigateTo(`/fiches/${id}`) }"
    />
    <FormulaireCommande
      v-else-if="creer && creation"
      :action="creation"
      @fait="cree"
      @ferme="creer = false"
    />
  </Carte>
</template>

<style scoped>
/* Plus fort que le zébrage du tableau (`.ligne:nth-child(even) > *`) : une ligne paire garde sa couleur. */
:deep(tr.ligne.ligne-grave > td), :deep(tr.ligne.ligne-grave:nth-child(even) > td) { background: color-mix(in srgb, var(--statut-ecart) 12%, var(--surface)); }
:deep(tr.ligne.ligne-moyenne > td), :deep(tr.ligne.ligne-moyenne:nth-child(even) > td) { background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); }
.total-liste { margin: 0.4rem 0; font-size: 0.85rem; color: var(--texte-secondaire); }
.bascule { display: inline-flex; margin-left: auto; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); overflow: hidden; }
.bascule button { font: inherit; padding: 0.3rem 0.8rem; border: 0; background: var(--surface); color: var(--texte); cursor: pointer; }
.bascule button[aria-pressed='true'] { background: var(--couleur-accent); color: var(--couleur-sur-accent); }
.barre { display: flex; flex-wrap: wrap; align-items: flex-start; gap: 0.75rem; margin-bottom: 1rem; }
.barre > :first-child { flex: 1 1 16rem; min-width: 0; }
.legende { display: block; margin-bottom: 0.35rem; font-size: 0.72rem; font-weight: 700; letter-spacing: 0.07em; text-transform: uppercase; color: var(--texte-secondaire); }
select, input[type='search'] { width: 100%; font: inherit; padding: 0.4rem 0.65rem; border: 1px solid var(--bordure-controle); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
.alerte { margin: 0 0 0.75rem; padding: 0.5rem 0.75rem; border-radius: var(--rayon-petit); color: color-mix(in srgb, var(--statut-attente) 60%, var(--texte)); background: color-mix(in srgb, var(--statut-attente) 14%, var(--surface)); }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
