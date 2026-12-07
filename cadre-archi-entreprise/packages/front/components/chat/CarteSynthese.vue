<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ObjetSynthese, PropositionVueApi } from '~/utils/chat'
import { estId } from '~/utils/ids'

/**
 * Synthèse d'une création proposée par l'assistant : tous les champs, les liens, ce que le système pose par défaut et les
 * avertissements, calculés par le serveur. Confirmer / Modifier / Annuler : seul le clic de l'humain exécute la création.
 * Tout texte (titres, valeurs) est interpolé, donc échappé ; aucun HTML n'est interprété.
 */
type ValeurChamp = string | number | null
const props = defineProps<{ proposition: PropositionVueApi; occupe: boolean }>()
const emit = defineEmits<{
  confirmer: []
  annuler: []
  modifier: [modifications: { cle: string; champs: Record<string, ValeurChamp> }[]]
}>()
const { t, te } = useI18n()
const edition = ref(false)
const saisies = reactive<Record<string, Record<string, string>>>({})

const enAttente = computed(() => props.proposition.statut === 'en_attente' && props.proposition.jeton !== null)
const libelleChamp = (nom: string): string => (te(`fiche.champ.${nom}`) ? t(`fiche.champ.${nom}`) : nom)
const libelleDefaut = (nom: string): string => (te(`chat.synthese.defaut.${nom}`) ? t(`chat.synthese.defaut.${nom}`) : nom)
// Collecte (UX-E11) : l'issue d'une ligne est un code, un identifiant vide sera généré par le code.
const valeurDefaut = (d: { nom: string; valeur: string }): string => {
  if (d.nom === 'issue') return t(`chat.synthese.issue.${d.valeur}`)
  return d.nom === 'identifiant' && d.valeur === '' ? t('chat.synthese.identifiant_genere') : d.valeur
}
const libelleLien = (type: string): string => (te(`chat.synthese.lien.${type}`) ? t(`chat.synthese.lien.${type}`) : type)
const avertissement = (code: string, detail?: string): string => {
  if (te(`chat.synthese.avertissement.${code}`)) return t(`chat.synthese.avertissement.${code}`, { detail: detail ?? '' })
  return code.startsWith('collecte_') ? t('chat.synthese.avertissement.collecte_autre', { detail: detail ?? '' }) : code
}
const erreurLibelle = computed(() => {
  const c = props.proposition.erreur?.code ?? ''
  return te(`chat.synthese.erreur_code.${c}`) ? t(`chat.synthese.erreur_code.${c}`) : t('chat.synthese.erreur_code.inconnue')
})

const demarrerEdition = (): void => {
  for (const o of props.proposition.synthese) saisies[o.cle] = Object.fromEntries(o.champs.filter((c) => c.genre !== 'liste').map((c) => [c.nom, c.valeur]))
  edition.value = true
}
const enregistrer = (): void => {
  const modifs: { cle: string; champs: Record<string, string | number | null> }[] = []
  for (const o of props.proposition.synthese) {
    const champs: Record<string, string | number | null> = {}
    for (const c of o.champs) {
      if (c.genre === 'liste') continue
      const v = saisies[o.cle]?.[c.nom] ?? c.valeur
      if (v === c.valeur) continue
      if (v.trim() === '') champs[c.nom] = null
      else champs[c.nom] = c.genre === 'nombre' ? Number(v) : v
    }
    if (Object.keys(champs).length > 0) modifs.push({ cle: o.cle, champs })
  }
  edition.value = false
  if (modifs.length > 0) emit('modifier', modifs)
}
const modifiable = (o: ObjetSynthese, genre: string): boolean => edition.value && genre !== 'liste' && o.cle !== ''
const idDe = (cle: string): string | undefined => props.proposition.resultat.find((r) => r.cle === cle)?.id
</script>

<template>
  <section
    class="synthese"
    :class="proposition.statut"
    :aria-label="t('chat.synthese.titre')"
  >
    <header class="tete">
      <h3>{{ t('chat.synthese.titre') }}</h3>
      <span class="etat">{{ t(`chat.synthese.etat.${proposition.statut}`) }}</span>
    </header>
    <p
      v-if="enAttente"
      class="aide"
    >
      {{ t('chat.synthese.aide') }}
    </p>
    <p
      v-if="proposition.collecte !== null"
      class="aide"
    >
      {{ t(proposition.statut === 'executee' ? 'chat.synthese.collecte.comptes_appliques' : 'chat.synthese.collecte.comptes', proposition.collecte.comptes) }}
    </p>
    <p
      v-if="proposition.fondeeSurDonnees && enAttente"
      class="alerte"
      role="note"
    >
      {{ t('chat.synthese.avertissement.fondee_sur_donnees') }}
    </p>

    <article
      v-for="o in proposition.synthese"
      :key="o.cle"
      class="objet"
    >
      <h4>
        <span class="type">{{ t(`fiche.type.${o.type}`) }}</span>
        <span class="titre-objet">{{ o.titre }}</span>
        <IdLink
          v-if="idDe(o.cle)"
          :id="idDe(o.cle) ?? ''"
        />
      </h4>
      <dl class="champs">
        <template
          v-for="c in o.champs"
          :key="c.nom"
        >
          <dt>
            {{ libelleChamp(c.nom) }}<span
              v-if="c.obligatoire"
              class="visuel-cache"
            > ({{ t('chat.synthese.obligatoire') }})</span>
          </dt>
          <dd>
            <template v-if="modifiable(o, c.genre)">
              <label
                class="visuel-cache"
                :for="`s-${o.cle}-${c.nom}`"
              >{{ t('chat.synthese.modifier_libelle', { champ: libelleChamp(c.nom) }) }}</label>
              <select
                v-if="c.genre === 'choix'"
                :id="`s-${o.cle}-${c.nom}`"
                v-model="saisies[o.cle]![c.nom]"
              >
                <option
                  v-for="v in c.choix"
                  :key="v"
                  :value="v"
                >
                  {{ v }}
                </option>
              </select>
              <textarea
                v-else-if="c.genre === 'texte_long'"
                :id="`s-${o.cle}-${c.nom}`"
                v-model="saisies[o.cle]![c.nom]"
                rows="3"
              />
              <input
                v-else
                :id="`s-${o.cle}-${c.nom}`"
                v-model="saisies[o.cle]![c.nom]"
                :type="c.genre === 'nombre' ? 'number' : 'text'"
              >
            </template>
            <template v-else>
              <span v-if="c.valeur !== ''">{{ c.valeur }}</span>
              <span
                v-else
                class="vide"
              >{{ t('chat.synthese.vide') }}</span>
            </template>
          </dd>
        </template>
      </dl>
      <div
        v-if="o.liens.length > 0"
        class="bloc"
      >
        <p class="sous-titre">
          {{ t('chat.synthese.liens') }}
        </p>
        <ul class="liens">
          <li
            v-for="(l, i) in o.liens"
            :key="i"
          >
            <span class="lien-type">{{ libelleLien(l.type) }}</span>
            <IdLink
              v-if="estId(l.cible)"
              :id="l.cible"
              :titre="l.titre ?? undefined"
            />
            <span v-else>{{ l.titre ?? l.cible }}</span>
          </li>
        </ul>
      </div>
      <div class="bloc">
        <p class="sous-titre">
          {{ t('chat.synthese.defauts') }}
        </p>
        <ul class="defauts">
          <li
            v-for="d in o.defauts"
            :key="d.nom"
          >
            <span class="lien-type">{{ libelleDefaut(d.nom) }}</span>{{ valeurDefaut(d) }}
          </li>
        </ul>
      </div>
      <ul
        v-if="o.avertissements.length > 0 && (enAttente || proposition.collecte !== null)"
        class="avertissements"
        :aria-label="t('chat.synthese.avertissements')"
      >
        <li
          v-for="(a, i) in o.avertissements.filter((x) => x.code !== 'fondee_sur_donnees')"
          :key="i"
        >
          {{ avertissement(a.code, a.detail) }}
        </li>
      </ul>
    </article>

    <div
      v-if="proposition.statut === 'echec'"
      class="echec"
      role="alert"
    >
      <strong>{{ t('chat.synthese.erreur_titre') }}</strong> {{ erreurLibelle }}
      <span v-if="proposition.resultat.length === 0">{{ t('chat.synthese.erreur_aucun') }}</span>
    </div>
    <p
      v-if="proposition.resultat.length > 0"
      class="crees"
    >
      {{ t('chat.synthese.crees') }} :
      <template
        v-for="r in proposition.resultat"
        :key="r.id"
      >
        <IdLink :id="r.id" />{{ ' ' }}
      </template>
    </p>

    <footer
      v-if="enAttente"
      class="actions"
    >
      <template v-if="!edition">
        <button
          type="button"
          class="principal"
          :disabled="occupe"
          @click="emit('confirmer')"
        >
          {{ occupe ? t('chat.synthese.en_cours') : t(proposition.collecte === null ? 'chat.synthese.confirmer' : 'chat.synthese.confirmer_collecte') }}
        </button>
        <button
          v-if="proposition.modifiable"
          type="button"
          :disabled="occupe"
          @click="demarrerEdition"
        >
          {{ t('chat.synthese.modifier') }}
        </button>
        <button
          type="button"
          :disabled="occupe"
          @click="emit('annuler')"
        >
          {{ t('chat.synthese.annuler') }}
        </button>
      </template>
      <template v-else>
        <button
          type="button"
          class="principal"
          @click="enregistrer"
        >
          {{ t('chat.synthese.enregistrer') }}
        </button>
        <button
          type="button"
          @click="edition = false"
        >
          {{ t('chat.synthese.abandonner') }}
        </button>
      </template>
    </footer>
  </section>
</template>

<style scoped>
.synthese { margin-top: 0.6rem; padding: 0.75rem 0.9rem; border-radius: var(--rayon); border: 1px solid color-mix(in srgb, var(--couleur-accent) 40%, var(--bordure)); background: var(--surface); display: grid; gap: 0.6rem; min-width: 0; }
.synthese.executee { border-color: color-mix(in srgb, var(--statut-conforme) 50%, var(--bordure)); }
.synthese.echec { border-color: color-mix(in srgb, var(--statut-ecart) 50%, var(--bordure)); }
.synthese.annulee, .synthese.remplacee, .synthese.expiree { opacity: 0.7; }
.tete { display: flex; align-items: baseline; justify-content: space-between; gap: 0.5rem; flex-wrap: wrap; }
h3 { margin: 0; font-size: 0.95rem; }
.etat { font-size: 0.75rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid var(--bordure); background: var(--surface-douce); color: var(--texte); }
.executee .etat { border-color: var(--statut-conforme); }
.echec .etat { border-color: var(--statut-ecart); }
.aide { margin: 0; font-size: 0.8125rem; color: var(--texte-secondaire); }
.alerte { margin: 0; padding: 0.4rem 0.6rem; border-radius: var(--rayon-petit); font-size: 0.8125rem; background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 50%, var(--bordure)); }
.objet { display: grid; gap: 0.4rem; padding-top: 0.5rem; border-top: 1px solid var(--bordure); min-width: 0; }
h4 { margin: 0; display: flex; flex-wrap: wrap; align-items: baseline; gap: 0.4rem; font-size: 0.9rem; }
.type { font-size: 0.6875rem; text-transform: uppercase; letter-spacing: 0.04em; color: var(--texte-secondaire); }
.titre-objet { overflow-wrap: anywhere; }
.champs { margin: 0; display: grid; grid-template-columns: minmax(6rem, 10rem) minmax(0, 1fr); gap: 0.25rem 0.75rem; font-size: 0.875rem; }
.champs dt { color: var(--texte-secondaire); }
.champs dd { margin: 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.vide { color: var(--texte-secondaire); font-style: italic; }
input, select, textarea { width: 100%; font: inherit; padding: 0.3rem 0.5rem; color: var(--texte); background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.sous-titre { margin: 0 0 0.2rem; font-size: 0.75rem; font-weight: 600; color: var(--texte-secondaire); }
.liens, .defauts, .avertissements { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.2rem; font-size: 0.8125rem; }
.lien-type { color: var(--texte-secondaire); margin-right: 0.4rem; }
.avertissements li { padding: 0.25rem 0.5rem; border-radius: var(--rayon-petit); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-attente) 45%, var(--bordure)); }
.echec-bloc, .echec { padding: 0.5rem 0.7rem; border-radius: var(--rayon-petit); font-size: 0.875rem; background: color-mix(in srgb, var(--statut-ecart) 10%, var(--surface)); border: 1px solid color-mix(in srgb, var(--statut-ecart) 45%, var(--bordure)); }
.crees { margin: 0; font-size: 0.875rem; }
.actions { display: flex; flex-wrap: wrap; gap: 0.5rem; padding-top: 0.4rem; border-top: 1px solid var(--bordure); }
.actions button { font: inherit; padding: 0.45rem 1rem; border-radius: var(--rayon-petit); border: 1px solid var(--bordure); background: var(--surface); color: var(--texte); cursor: pointer; }
.actions button.principal { background: var(--couleur-accent); border-color: var(--couleur-accent); color: var(--couleur-sur-accent); font-weight: 600; }
.actions button:disabled { opacity: 0.55; cursor: not-allowed; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 520px) { .champs { grid-template-columns: minmax(0, 1fr); } .champs dt { margin-top: 0.3rem; } }
</style>
