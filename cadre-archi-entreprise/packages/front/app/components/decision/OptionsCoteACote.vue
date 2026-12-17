<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { OptionGesteApi } from '~/api/instances.types'
import Pill from '~/components/socle/Pill.vue'
import TexteAvecIds from '~/components/socle/TexteAvecIds.vue'
import type { CritereDecisionApi, SaisieCritereApi } from '~/api/revues.types'
import { CLE_AUJOURDHUI, LIGNES_EFFET, texteCellule, VALEUR_CRITERE_MAX, type LigneEffet } from '~/utils/geste-decision'

/**
 * Les options d'une décision, côte à côte (UX-E29-F02, PNG `fiche-decision`) : la colonne choisie (un clic) est en vert léger avec un point plein, sans cadre ; la recommandée porte sa pastille.
 * Les effets sont calculés par le serveur ; ici on ne fait que les mettre en mots. Une option dont l'effet n'est pas calculable (`ignore`) reste en texte seul.
 */
const props = withDefaults(defineProps<{
  options: readonly OptionGesteApi[]; autres: readonly OptionGesteApi[]; choisie: string | null; figee: boolean; aujourdhui: Readonly<Partial<Record<LigneEffet, string>>>
  /** Fiche décision unique : ✕ pour retirer une option (jamais sous deux options) et « + Ajouter une option ». */ modifiable?: boolean
  /** ADR : pas de lignes d'arbitrage (calendrier, budget, portefeuille…). Un ADR n'a que ses critères libres (UX-E36 Q3). */ adr?: boolean
  /** Critères libres de la décision (ADR et arbitrage seulement), servis par le serveur ; absents pour une porte. */ criteres?: readonly CritereDecisionApi[]
  /** Le serveur permet de modifier les critères (architecte, décision ouverte, ADR ou arbitrage) : sans cela ils se lisent seulement. */ avecCriteres?: boolean
  /** Nombre maximal de critères, servi par le serveur. */ maxCriteres?: number
}>(), { maxCriteres: 12, criteres: () => [] })
const emit = defineEmits<{ choisir: [id: string]; retirer: [id: string]; ajouter: []; recommander: [id: string]; definirCriteres: [liste: SaisieCritereApi[]] }>()
/** ADR : « accepte » seulement parmi les lignes calculées de l'arbitrage. */
const lignesEffet = computed<readonly LigneEffet[]>(() => (props.adr === true ? ['accepte'] : LIGNES_EFFET))
const critere = ref('')
const ouvrirCritere = ref(false)
const saisies = computed<SaisieCritereApi[]>(() => (props.criteres ?? []).map((c) => ({ id: c.id, libelle: c.libelle, valeurs: { ...c.valeurs } })))
const ajouterCritere = (): void => {
  const libelle = critere.value.trim()
  if (libelle === '') return
  emit('definirCriteres', [...saisies.value, { libelle }])
  critere.value = ''
  ouvrirCritere.value = false
}
const retirerCritere = (id: string): void => emit('definirCriteres', saisies.value.filter((c) => c.id !== id))
const valeurDe = (c: CritereDecisionApi, option: string): string => c.valeurs[option] ?? ''
const saisirValeur = (c: CritereDecisionApi, option: string, texte: string): void => {
  if (texte.trim() === valeurDe(c, option)) return
  emit('definirCriteres', saisies.value.map((x) => (x.id === c.id ? { ...x, valeurs: { ...x.valeurs, [option]: texte.trim() } } : x)))
}
/** Zone de texte qui s'agrandit avec son contenu (critères sur plusieurs lignes). */
const vAjuste = {
  mounted: (el: HTMLElement): void => ajuster(el),
  updated: (el: HTMLElement): void => ajuster(el),
}
const ajuster = (el: HTMLElement): void => { el.style.height = 'auto'; el.style.height = `${el.scrollHeight + 2}px` }
const retirable = computed(() => props.modifiable === true && !props.figee && props.options.length > 2)
/** Lignes calculées par Cadre (pastille « Cadre ») ; « Ce qu'on accepte » est saisi. */
const calculee = (l: LigneEffet): boolean => l !== 'accepte'
const { t } = useI18n()
const choisir = (o: OptionGesteApi): void => { if (!props.figee) emit('choisir', o.id) }
const cellule = (o: OptionGesteApi, l: LigneEffet): { texte: string; precision: string | null; ton: string } | null => {
  const c = o.lignes[l]
  return c === undefined ? null : texteCellule(c, (cle, v) => (typeof v['trimestres'] === 'number' ? t(cle, v, v['trimestres']) : t(cle, v)))
}
</script>

<template>
  <section
    class="carte"
    data-testid="options-cote-a-cote"
  >
    <h2>
      {{ t('geste_decision.options.titre') }}
      <span class="aide">· {{ t(adr === true ? 'geste_decision.options.aide_adr' : 'geste_decision.options.aide') }}</span>
    </h2>
    <p
      v-if="options.length === 0"
      class="aide"
    >
      {{ t('geste_decision.options.aucune') }}
    </p>
    <div
      v-else
      class="defile"
    >
      <table class="cmp">
        <thead>
          <tr>
            <th class="etiquette" />
            <th class="auj">
              {{ t('geste_decision.options.aujourdhui') }}
            </th>
            <th
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="{ reco: o.recommandee, choisie: choisie === o.id }"
              :data-testid="`colonne-${o.id}`"
            >
              <button
                type="button"
                class="choix"
                :aria-pressed="choisie === o.id"
                :aria-label="t('geste_decision.options.choisir', { option: o.titre })"
                :disabled="figee"
                @click="choisir(o)"
              >
                <span
                  class="rond"
                  :class="{ plein: choisie === o.id }"
                  aria-hidden="true"
                />
                <span class="phrase-tete"><TexteAvecIds :texte="o.titre" /></span>
                <span
                  v-if="o.ignore"
                  class="aide"
                >{{ t(`geste_decision.ignore.${o.ignore}`) }}</span>
                <Pill
                  v-if="o.recommandee"
                  couleur="conforme"
                  :libelle="t('geste_decision.options.recommandee')"
                />
              </button>
              <button
                v-if="modifiable && !figee && !o.recommandee"
                type="button"
                class="reco-bouton"
                :data-testid="`recommander-${o.id}`"
                @click="emit('recommander', o.id)"
              >
                {{ t('geste_decision.options.recommander') }}
              </button>
              <button
                v-if="retirable"
                type="button"
                class="croix"
                :aria-label="t('geste_decision.options.retirer', { option: o.titre })"
                :data-testid="`retirer-${o.id}`"
                @click="emit('retirer', o.id)"
              >
                {{ t('geste_decision.symbole.croix') }}
              </button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-if="options.some((o) => o.resume !== '')">
            <th
              scope="row"
              class="etiquette"
            >
              {{ t('geste_decision.options.phrase') }}
            </th>
            <td class="auj">
              {{ t('geste_decision.options.vide') }}
            </td>
            <td
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="{ choisie: choisie === o.id }"
            >
              {{ o.resume === '' ? t('geste_decision.options.vide') : o.resume }}
            </td>
          </tr>
          <tr
            v-for="l in lignesEffet"
            :key="l"
          >
            <th
              scope="row"
              class="etiquette"
            >
              {{ t(`geste_decision.options.ligne.${l}`) }}
              <Pill
                v-if="calculee(l)"
                couleur="brouillon"
                :libelle="t('geste_decision.options.cadre')"
              />
            </th>
            <td class="auj">
              {{ aujourdhui[l] ?? t('geste_decision.options.vide') }}
            </td>
            <td
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="[`ton-${cellule(o, l)?.ton ?? 'neutre'}`, { reco: o.recommandee, choisie: choisie === o.id }]"
            >
              <template v-if="cellule(o, l)">
                {{ cellule(o, l)?.texte }}
                <span
                  v-if="cellule(o, l)?.precision"
                  class="calcule"
                >{{ cellule(o, l)?.precision }}</span>
              </template>
              <template v-else>
                {{ t('geste_decision.options.vide') }}
              </template>
            </td>
          </tr>
          <tr
            v-for="c in criteres ?? []"
            :key="c.id"
            :data-testid="`critere-${c.id}`"
          >
            <th
              scope="row"
              class="etiquette"
            >
              {{ c.libelle }}
              <button
                v-if="avecCriteres === true"
                type="button"
                class="croix"
                :aria-label="t('geste_decision.options.retirer_critere', { critere: c.libelle })"
                :data-testid="`retirer-critere-${c.id}`"
                @click="retirerCritere(c.id)"
              >
                {{ t('geste_decision.symbole.croix') }}
              </button>
            </th>
            <td class="auj">
              <textarea
                v-if="avecCriteres === true"
                v-ajuste
                class="champ zone"
                rows="2"
                :maxlength="VALEUR_CRITERE_MAX"
                :value="valeurDe(c, CLE_AUJOURDHUI)"
                :aria-label="t('geste_decision.options.valeur_critere_aujourdhui', { critere: c.libelle })"
                :placeholder="t('geste_decision.options.a_renseigner')"
                :data-testid="`valeur-${c.id}-${CLE_AUJOURDHUI}`"
                @input="ajuster($event.target as HTMLElement)"
                @change="saisirValeur(c, CLE_AUJOURDHUI, ($event.target as HTMLTextAreaElement).value)"
              />
              <template v-else>
                {{ valeurDe(c, CLE_AUJOURDHUI) === '' ? t('geste_decision.options.vide') : valeurDe(c, CLE_AUJOURDHUI) }}
              </template>
            </td>
            <td
              v-for="o in options"
              :key="o.id"
              class="o"
              :class="{ choisie: choisie === o.id }"
            >
              <textarea
                v-if="avecCriteres === true"
                v-ajuste
                class="champ zone"
                rows="2"
                :maxlength="VALEUR_CRITERE_MAX"
                :value="valeurDe(c, o.id)"
                :aria-label="t('geste_decision.options.valeur_critere', { critere: c.libelle, option: o.titre })"
                :placeholder="t('geste_decision.options.a_renseigner')"
                :data-testid="`valeur-${c.id}-${o.id}`"
                @input="ajuster($event.target as HTMLElement)"
                @change="saisirValeur(c, o.id, ($event.target as HTMLTextAreaElement).value)"
              />
              <template v-else>
                <span class="multi">{{ valeurDe(c, o.id) === '' ? t('geste_decision.options.a_renseigner') : valeurDe(c, o.id) }}</span>
              </template>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p
      v-if="modifiable && !figee"
      class="aide ajout"
    >
      <button
        type="button"
        class="lien"
        data-testid="ajouter-option"
        @click="emit('ajouter')"
      >
        {{ t('geste_decision.options.ajouter') }}
      </button>
      <button
        v-if="avecCriteres === true && (criteres?.length ?? 0) < maxCriteres"
        type="button"
        class="lien"
        data-testid="ajouter-critere"
        @click="ouvrirCritere = true"
      >
        {{ t('geste_decision.options.ajouter_critere') }}
      </button>
      {{ t(adr === true ? 'geste_decision.options.retirer_aide_adr' : 'geste_decision.options.retirer_aide') }}
    </p>
    <form
      v-if="ouvrirCritere"
      class="critere"
      @submit.prevent="ajouterCritere"
    >
      <input
        v-model="critere"
        type="text"
        class="champ"
        :aria-label="t('geste_decision.options.nouveau_critere')"
        :placeholder="t('geste_decision.options.nouveau_critere')"
        data-testid="nouveau-critere"
      >
      <button type="submit">
        {{ t('geste_decision.options.ajouter_bouton') }}
      </button>
    </form>
    <p
      v-if="autres.length > 0"
      class="aide autres"
    >
      {{ t('geste_decision.options.autres_n', { n: autres.length }, autres.length) }}
    </p>
  </section>
</template>

<style scoped>
.carte { padding: 0.8rem 1rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
h2 { margin: 0 0 0.6rem; font-size: 1rem; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; font-weight: 400; }
.autres { margin: 0.6rem 0 0; }
.defile { overflow-x: auto; max-width: 100%; }
.carte[data-testid="options-cote-a-cote"] { min-width: 0; max-width: 100%; }
.cmp { border-collapse: separate; border-spacing: 0; width: 100%; min-width: 46rem; table-layout: auto; }
.cmp th, .cmp td { padding: 0.45rem 0.7rem; text-align: left; vertical-align: top; border-bottom: 1px solid var(--bordure); font-weight: 400; }
.etiquette { width: 11rem; color: var(--texte-secondaire); font-size: 0.875rem; }
.auj { width: 14rem; color: var(--texte-secondaire); }
.o { min-width: 14rem; position: relative; }
.cmp th.o { padding-right: 2.4rem; }
.phrase-tete { flex: 1 1 6rem; min-width: 0; overflow-wrap: break-word; word-break: normal; hyphens: manual; }
.o.choisie { background: color-mix(in srgb, var(--statut-conforme) 9%, var(--surface)); }
.croix { all: unset; position: absolute; top: 0.4rem; right: 0.5rem; cursor: pointer; padding: 0 0.35rem; color: var(--texte-secondaire); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); font-size: 0.8125rem; }
.croix:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.lien { all: unset; cursor: pointer; color: var(--couleur-accent); }
.lien:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.ajout { margin: 0.6rem 0 0; display: flex; gap: 1.2rem; align-items: baseline; flex-wrap: wrap; }
.critere { display: flex; gap: 0.5rem; align-items: center; margin-top: 0.4rem; flex-wrap: wrap; }
.zone { display: block; width: 100%; min-height: 3rem; resize: none; overflow: hidden; line-height: 1.35; }
.multi { white-space: pre-line; }
.champ { padding: 0.3rem 0.6rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); font: inherit; color: var(--texte); }
.reco-bouton { font: inherit; font-size: 0.8125rem; margin-left: 0.4rem; padding: 0 0.5rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); color: var(--texte); cursor: pointer; }
.choix { all: unset; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: flex-start; cursor: pointer; font-weight: 600; width: 100%; }
.choix:disabled { cursor: default; }
.choix:focus-visible { outline: 2px solid var(--couleur-accent); outline-offset: 2px; }
.rond { flex: none; width: 0.9rem; height: 0.9rem; margin-top: 0.2rem; border: 2px solid var(--texte-secondaire); border-radius: 50%; }
.rond.plein { border-color: var(--statut-conforme); background: radial-gradient(var(--statut-conforme) 45%, transparent 50%); }
.calcule { display: block; font-size: 0.8125rem; color: var(--texte-secondaire); background: color-mix(in srgb, var(--texte-secondaire) 9%, var(--surface)); border-radius: 4px; padding: 0 0.3rem; margin-top: 0.15rem; width: fit-content; }
.ton-bien { color: var(--statut-conforme); }
.ton-mal { color: color-mix(in srgb, var(--statut-ecart) 70%, var(--texte)); }
</style>
