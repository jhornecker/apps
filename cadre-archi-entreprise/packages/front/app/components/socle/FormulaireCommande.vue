<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { champVisible, construireCorps, lireErreurApi, type ActionConfig, type ChampForm, type Saisie } from '~/utils/actions'
import ReferenceRecherche from './ReferenceRecherche.vue'
import ChoixPersonne from './ChoixPersonne.vue'
import ChoixPersonnes from './ChoixPersonnes.vue'
import Dialogue from '~/components/socle/Dialogue.vue'
import MessageErreur from '~/components/socle/MessageErreur.vue'
import type { FichierBase64Api } from '~/api/objets.types'
import { declencherTelechargement, octetsDepuisBase64 } from '~/utils/telechargement'
import type { NomsApi } from '~/utils/personnes'
import BoutonGeste from '~/components/notation/BoutonGeste.vue'

/**
 * Formulaire d'une commande décrite par configuration, dans un `Dialogue` (focus piégé, Échap). Il fabrique le
 * corps, appelle la commande par le BFF et rend le résultat à l'appelant ; la validation qui fait foi est côté serveur.
 */
const props = defineProps<{ action: ActionConfig; idObjet?: string; /** Noms d'annuaire déjà servis (fiche) : une personne désignée s'affiche par son nom. */ noms?: NomsApi | undefined; /** Ce que le formulaire concerne (« CAP-04 · Échanger… ») : rappelé en tête, pour ne pas oublier l'objet choisi avant. */ sujet?: string | undefined }>()
const emit = defineEmits<{ fait: [resultat: unknown]; ferme: [] }>()
const { t, te } = useI18n()
const api = useApiObjets()
const dialogue = ref<InstanceType<typeof Dialogue> | null>(null)
/** Valeurs initiales : la valeur actuelle quand elle est fournie, sinon vide (un `choix` affiche « Choisir… »). */
const saisie = ref<Record<string, string | boolean | undefined>>(Object.fromEntries(props.action.champs.map((c) => [c.cle, c.kind === 'booleen' ? false : (c.defaut ?? '')])))
const erreursChamp = ref<Record<string, string>>({})
const message = ref('')
const envoi = ref(false)
const nom = (cle: string): string => cle.replaceAll('.', '_')
/** Libellé d'un champ : propre à l'action, sinon `action.champ.*`, sinon le libellé du champ d'objet (`fiche.champ.*`), sinon la clé. */
const libelleChamp = (cle: string): string => {
  // Parent d'une capacité : « Quartier parent » plutôt qu'un générique, selon le niveau choisi.
  const dependant = props.action.champs.find((c) => c.cle === cle && c.niveauParent !== undefined)
  const attendu = dependant?.niveauParent?.parNiveau[String(saisie.value[dependant.niveauParent.cle] ?? '')]
  if (attendu !== undefined && te(`action.parent_attendu.${attendu}`)) return t(`action.parent_attendu.${attendu}`)
  const dernier = cle.split('.').pop() ?? cle
  // Libellé propre à l'action (`action.libelle.<action>.<champ>`) : « ADR à inscrire » plutôt que le générique « ID ».
  const propre = `action.libelle.${props.action.cle}.${nom(cle)}`
  if (te(propre)) return t(propre)
  if (te(`action.champ.${nom(cle)}`)) return t(`action.champ.${nom(cle)}`)
  return te(`fiche.champ.${dernier}`) ? t(`fiche.champ.${dernier}`) : dernier
}

/** Options d'un `choix` : fixes, ou — s'il dépend d'un autre champ — celles du champ déjà choisi (aucune tant qu'il ne l'est pas). */
const optionsDe = (c: ChampForm): readonly string[] =>
  c.dependDe === undefined ? (c.options ?? []) : (c.dependDe.options[String(saisie.value[c.dependDe.cle] ?? '')] ?? [])
// Changer le champ dont dépend un choix efface la valeur choisie : elle ne correspondrait plus.
for (const c of props.action.champs) {
  const parent = c.dependDe?.cle
  if (parent !== undefined) watch(() => saisie.value[parent], () => { saisie.value[c.cle] = '' })
}

// Même principe pour un parent de capacité : changer le niveau efface le parent retenu, qui n'aurait plus le bon niveau.
for (const c of props.action.champs) {
  const niveau = c.niveauParent?.cle
  if (niveau !== undefined) watch(() => saisie.value[niveau], () => { saisie.value[c.cle] = '' })
}
/** Niveau de capacité que doit avoir l'objet désigné par ce champ, selon le champ dont il dépend ; absent : pas de filtre. */
const niveauxDe = (c: ChampForm): readonly string[] | undefined => {
  const attendu = c.niveauParent?.parNiveau[String(saisie.value[c.niveauParent.cle] ?? '')]
  return attendu === undefined ? undefined : [attendu]
}

const libelleOption = (espace: string, code: string): string => (te(`choix.${espace}.${code}`) ? t(`choix.${espace}.${code}`) : code)
/** Valeur d'un champ verrouillé, telle que l'utilisateur la connaît : le libellé du choix, ou « ID · libellé » d'un objet. */
const valeurVerrouillee = (c: ChampForm): string => {
  const v = String(saisie.value[c.cle] ?? '')
  if (c.kind === 'choix' && c.espace) return libelleOption(c.espace, v)
  return c.libelleDefaut ? `${v} · ${c.libelleDefaut}` : v
}

/** Geste refusé par le serveur pour la valeur choisie (`action.gestes`) : l'envoi est désactivé avec sa raison. */
const refuse = computed(() => {
  const g = props.action.gestes
  const geste = g === undefined ? undefined : g.parValeur[String(saisie.value[g.cle] ?? '')]
  return geste?.permis === false ? geste : undefined
})

/** Titre déjà porté par un objet du même type (comparaison sans casse ni espaces autour) : on le dit avant l'envoi, le serveur ne l'interdit pas. */
const titrePris = async (titre: unknown): Promise<{ id: string } | undefined> => {
  const types = props.action.titreUniqueParmi
  if (types === undefined || typeof titre !== 'string' || titre.trim() === '') return undefined
  try {
    const trouves = await api.listerReferences({ texte: titre.trim(), types, limite: 20 })
    return trouves.find((r) => r.titre.trim().toLowerCase() === titre.trim().toLowerCase())
  } catch {
    return undefined
  }
}
const valider = async (): Promise<void> => {
  if (envoi.value || refuse.value !== undefined) return
  const { corps, erreurs } = construireCorps(props.action, saisie.value as Saisie, props.idObjet)
  erreursChamp.value = Object.fromEntries(erreurs.map((e) => [e.cle, t(`action.${e.code}`)]))
  if (erreurs.length > 0) return
  envoi.value = true
  message.value = ''
  try {
    const pris = await titrePris(corps['titre'])
    if (pris !== undefined) {
      erreursChamp.value = { titre: t('action.titre_deja_pris', { id: pris.id }) }
      return
    }
    const resultat = await api.executerCommande(props.action.commande, corps)
    if (props.action.telecharge) {
      const f = resultat as FichierBase64Api
      declencherTelechargement(f.nom, f.type, octetsDepuisBase64(f.contenuBase64))
    }
    const suite = props.action.puis?.(resultat, props.idObjet)
    if (suite !== undefined) await api.executerCommande(suite.commande, suite.corps)
    emit('fait', resultat)
  } catch (e) {
    const err = lireErreurApi(e)
    // Un détail connu (ex. sortie de l'assistant invalide) a son propre message ; sinon le message du code.
    const propre = props.action.erreurs?.[err.code]
    const cle = propre ?? (err.detail !== undefined && te(`erreur.detail.${err.detail}`) ? `erreur.detail.${err.detail}` : `erreur.${err.code}`)
    const fautif = err.chemin === undefined ? undefined : props.action.champs.find((c) => err.chemin === c.cle || err.chemin?.startsWith(`${c.cle}.`))
    // Erreur de champ : message sous le champ fautif ; sinon message général avec le champ libellé.
    if (fautif) erreursChamp.value = { [fautif.cle]: te(cle) ? t(cle, { champ: libelleChamp(fautif.cle) }) : t('erreur.generique') }
    else message.value = te(cle) ? t(cle, { champ: err.chemin === undefined ? '' : libelleChamp(err.chemin) }) : t('erreur.generique')
  } finally {
    envoi.value = false
  }
}
</script>

<template>
  <Dialogue
    ref="dialogue"
    :titre="te(`action.titre.${action.cle}`) ? t(`action.titre.${action.cle}`) : action.cle"
    variante="simple"
    soumettre
    @ferme="emit('ferme')"
    @soumet="valider"
  >
    <p
      v-if="sujet !== undefined && sujet !== ''"
      class="sujet"
      data-testid="sujet-formulaire"
    >
      {{ sujet }}
    </p>
    <div
      v-for="c in action.champs.filter((x) => champVisible(x, saisie as Saisie))"
      :key="c.cle"
      class="champ"
    >
      <label :for="`f-${nom(c.cle)}`">
        {{ libelleChamp(c.cle) }}<span v-if="c.requis"> *</span>
      </label>
      <p
        v-if="te(`action.aide.${action.cle}.${nom(c.cle)}`)"
        class="aide"
      >
        {{ t(`action.aide.${action.cle}.${nom(c.cle)}`) }}
      </p>
      <input
        v-if="c.verrouille"
        :id="`f-${nom(c.cle)}`"
        class="verrouille"
        type="text"
        readonly
        :value="valeurVerrouillee(c)"
      >
      <select
        v-else-if="c.kind === 'choix' && (c.options || c.dependDe) && c.espace"
        :id="`f-${nom(c.cle)}`"
        v-model="saisie[c.cle]"
      >
        <option value="">
          {{ t('action.choisir') }}
        </option>
        <option
          v-for="o in optionsDe(c)"
          :key="o"
          :value="o"
        >
          {{ libelleOption(c.espace, o) }}
        </option>
      </select>
      <ReferenceRecherche
        v-else-if="c.kind === 'reference' && c.types"
        :id="`f-${nom(c.cle)}`"
        :model-value="String(saisie[c.cle] ?? '')"
        :types="c.types"
        :statuts="c.statuts"
        :niveaux="niveauxDe(c)"
        :fixes="c.fixes"
        :invalide="Boolean(erreursChamp[c.cle])"
        :decrit="erreursChamp[c.cle] ? `e-${nom(c.cle)}` : undefined"
        @update:model-value="(v: string) => (saisie[c.cle] = v)"
      />
      <ChoixPersonne
        v-else-if="c.kind === 'personne'"
        :id="`f-${nom(c.cle)}`"
        :model-value="String(saisie[c.cle] ?? '')"
        :noms="noms"
        :invalide="Boolean(erreursChamp[c.cle])"
        :decrit="erreursChamp[c.cle] ? `e-${nom(c.cle)}` : undefined"
        @update:model-value="(v: string) => (saisie[c.cle] = v)"
      />
      <ChoixPersonnes
        v-else-if="c.kind === 'personnes'"
        :id="`f-${nom(c.cle)}`"
        :model-value="String(saisie[c.cle] ?? '')"
        :noms="noms"
        :invalide="Boolean(erreursChamp[c.cle])"
        :decrit="erreursChamp[c.cle] ? `e-${nom(c.cle)}` : undefined"
        @update:model-value="(v: string) => (saisie[c.cle] = v)"
      />
      <input
        v-else-if="c.kind === 'booleen'"
        :id="`f-${nom(c.cle)}`"
        v-model="saisie[c.cle]"
        type="checkbox"
      >
      <textarea
        v-else-if="c.kind === 'long'"
        :id="`f-${nom(c.cle)}`"
        v-model="saisie[c.cle] as string"
        rows="4"
      />
      <input
        v-else
        :id="`f-${nom(c.cle)}`"
        v-model="saisie[c.cle] as string"
        :type="c.kind === 'date' ? 'date' : c.kind === 'heure' ? 'time' : 'text'"
        :min="c.kind === 'date' ? '1900-01-01' : undefined"
        :max="c.kind === 'date' ? '9999-12-31' : undefined"
        :inputmode="c.kind === 'nombre' ? 'numeric' : undefined"
        :placeholder="c.exemple"
        :maxlength="c.kind === 'texte' ? 200 : undefined"
        :aria-invalid="erreursChamp[c.cle] ? 'true' : undefined"
        :aria-describedby="erreursChamp[c.cle] ? `e-${nom(c.cle)}` : undefined"
      >
      <p
        v-if="erreursChamp[c.cle]"
        :id="`e-${nom(c.cle)}`"
        class="erreur"
      >
        {{ erreursChamp[c.cle] }}
      </p>
    </div>
    <MessageErreur
      :message="message"
    />
    <template #pied>
      <button
        type="button"
        class="secondaire"
        @click="dialogue?.fermer()"
      >
        {{ t('action.annuler') }}
      </button>
      <BoutonGeste
        v-if="refuse"
        :geste="refuse"
        :libelle="t('action.valider')"
      />
      <button
        v-else
        type="submit"
        :disabled="envoi"
      >
        {{ envoi ? t('action.envoi') : t('action.valider') }}
      </button>
    </template>
  </Dialogue>
</template>

<style scoped>
.champ { display: grid; gap: 0.3rem; margin-bottom: 0.9rem; }
@media (max-width: 56.25rem) { .champ { grid-template-columns: minmax(0, 1fr); } }
label { font-weight: 600; font-size: 0.9rem; }
.sujet { margin: 0 0 0.8rem; font-weight: 600; }
.aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
input[type='text'], input[type='date'], input[type='time'], select, textarea { font: inherit; padding: 0.45rem 0.65rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); }
input.verrouille { background: var(--surface-douce); color: var(--texte); cursor: default; }
input[type='checkbox'] { justify-self: start; }
.erreur { margin: 0; color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); font-size: 0.875rem; }
button { font: inherit; padding: 0.45rem 1.1rem; border: 1px solid var(--couleur-accent); border-radius: var(--rayon-petit); background: var(--couleur-accent); color: var(--couleur-sur-accent); cursor: pointer; }
button.secondaire { background: var(--surface); color: var(--couleur-accent); }
button:disabled { opacity: 0.55; cursor: not-allowed; }
</style>
