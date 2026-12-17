<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import NomPersonne from '~/components/socle/NomPersonne.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import Pill from '~/components/socle/Pill.vue'
import { useFormatHistorique } from '~/composables/useFormatHistorique'
import type { EntreeHistoriqueApi, NoteSourceApi } from '~/utils/historique'
import { nomAffiche, type NomsApi } from '~/utils/personnes'

/**
 * Historique d'un objet (UX-E04-F03) : une entrée par écriture, de la plus récente à la plus ancienne (l'API les range ainsi) : quand,
 * qui, les champs modifiés (avant → après), la source (use case) et le motif. Présentation seule : les changements sont calculés par
 * le serveur. `libelleCle` traduit le code d'une ligne de tableau (un portefeuille).
 */
const props = defineProps<{
  entrees: readonly EntreeHistoriqueApi[]
  /** Noms des auteurs (servis par l'API) ; absent : les identifiants. */
  noms?: NomsApi
  libelleCle?: (code: string) => string
  nomSnapshot?: (id: string) => string | undefined
}>()
const { t, d } = useI18n()
const f = useFormatHistorique()
const cle = (code: string): string => props.libelleCle?.(code) ?? code
const champ = (c: { champ: string; cle: string | null }): string => (c.cle === null ? f.champ(c.champ) : `${f.champ(c.champ)} · ${cle(c.cle)}`)
/** « Saisie de a.durand, via l'assistant » (UX-E13-F03), suivie du repère de la saisie (`PRO-2`) : l'écriture est celle de l'utilisateur, faite par le canal de l'assistant. */
const saisie = (auteur: string, repere: string | null, source: NoteSourceApi | null): string => {
  const texte = t('historique.saisie_canal', { saisie: t('historique.saisie_de', { auteur: nomAffiche(props.noms, auteur) }), canal: t('historique.canal.assistant') })
  const proposition = repere?.split('.').at(-1)
  const avecRepere = proposition === undefined || proposition === '' ? texte : `${texte} ${t('budget.symbole.point')} ${t('historique.repere', { repere: proposition })}`
  // UX-E13-L3 : la source de la saisie (genre et nom du fichier, jamais son texte), rendue en texte échappé.
  return source === null ? avecRepere : `${avecRepere} ${t('budget.symbole.point')} ${t(`historique.source.${source.genre}`, { nom: source.nom ?? '' })}`
}
/** Instant de l'écriture, date et heure selon la langue (format nommé `heure`). */
const quand = (instant: string): string => d(new Date(instant), 'heure')
</script>

<template>
  <EtatVide
    v-if="entrees.length === 0"
    :titre="t('fiche.historique.aucun_titre')"
    :texte="t('fiche.historique.aucun_texte')"
  />
  <ol
    v-else
    class="versions"
  >
    <li
      v-for="e in entrees"
      :key="e.instant"
      data-testid="entree-historique"
    >
      <div class="entete">
        <span class="quand">{{ t('fiche.historique.version', { date: quand(e.instant) }) }}</span>
        <NomPersonne
          :id="e.auteur"
          :noms="noms"
        />
        <Pill
          v-if="e.horsApplication"
          :libelle="t('fiche.historique.hors_application')"
          couleur="attente"
        />
        <span
          v-if="e.note?.canal === 'assistant'"
          class="canal"
          data-testid="canal-assistant"
        >{{ saisie(e.auteur, e.note.saisie, e.note.source) }}</span>
        <span
          v-if="e.note !== null"
          class="source"
          data-testid="source"
        >{{ f.source(e.note, nomSnapshot) }}</span>
      </div>
      <ul
        v-if="e.changements.length > 0 || e.corpsModifie"
        class="changements"
      >
        <li
          v-for="(c, i) in e.changements"
          :key="`${c.champ}-${c.cle ?? ''}-${i}`"
          data-testid="changement"
        >
          <span class="champ">{{ champ(c) }}</span>
          <span class="avant">{{ f.valeur(c.champ, c.avant, 'phrase', noms) }}</span>
          <span aria-hidden="true">{{ t('historique.fleche') }}</span>
          <span class="visuel-cache">{{ t('fiche.historique.devient') }}</span>
          <span class="apres">{{ f.valeur(c.champ, c.apres, 'phrase', noms) }}</span>
        </li>
        <li
          v-if="e.corpsModifie"
          class="champ"
          data-testid="corps-modifie"
        >
          {{ t('fiche.historique.corps_modifie') }}
        </li>
      </ul>
      <p
        v-else
        class="aucun"
      >
        {{ t('fiche.historique.sans_changement') }}
      </p>
    </li>
  </ol>
</template>

<style scoped>
.versions { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.1rem; }
@media (max-width: 56.25rem) { .versions { grid-template-columns: minmax(0, 1fr); } }
.versions > li { display: grid; gap: 0.4rem; padding: 0.75rem 0; border-bottom: 1px solid var(--bordure); }
@media (max-width: 56.25rem) { .versions > li { grid-template-columns: minmax(0, 1fr); } }
.entete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.75rem; }
.quand { font-weight: 600; }
.canal { font-size: 0.8125rem; padding: 0.1rem 0.55rem; border-radius: 999px; border: 1px solid color-mix(in srgb, var(--couleur-accent) 45%, var(--bordure)); background: var(--surface-douce); }
.source { color: var(--texte-secondaire); font-size: 0.875rem; }
.changements { list-style: none; margin: 0; padding: 0 0 0 0.5rem; display: grid; gap: 0.25rem; }
@media (max-width: 56.25rem) { .changements { grid-template-columns: minmax(0, 1fr); } }
.changements li { display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: baseline; }
.champ { color: var(--texte-secondaire); }
.avant { text-decoration: line-through; color: var(--texte-secondaire); }
.apres { font-weight: 600; }
.aucun { margin: 0; color: var(--texte-secondaire); font-size: 0.875rem; }
.visuel-cache { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
</style>
