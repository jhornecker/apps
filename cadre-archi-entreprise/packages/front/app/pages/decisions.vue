<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { GroupeDecisionsEnAttenteApi } from '~/api/instances.types'
import { useApiInstances } from '~/api/instances'
import { useI18n } from 'vue-i18n'
import { useApiObjets } from '~/api/objets'
import { classerDecision, COLONNES_DECISIONS } from '~/utils/decisions-colonnes'
import BoutonExportSlide from '~/components/socle/BoutonExportSlide.vue'
import FenetreNouvelleDecision from '~/components/decision/FenetreNouvelleDecision.vue'

/** Décisions : la liste générique du registre (sept types), plus l'attente en jours des décisions soumises (`GET /decisions-en-attente`). */
const { t, te } = useI18n()
const api = useApiInstances()
const objets = useApiObjets()
const { etat: session } = useSession()
const nouvelle = ref(false)
const peutProposer = computed(() => session.value.roles.includes('architecte'))
const groupes = ref<readonly GroupeDecisionsEnAttenteApi[]>([])
/** SIMULÉ (maquette) : date de la séance de chaque décision soumise, lue séance par séance sur les fiches ; le serveur la donnera avec la liste. */
const datesSeance = ref<Readonly<Record<string, string>>>({})
onMounted(async () => {
  try {
    groupes.value = await api.lireDecisionsEnAttente({ groupe: 'enjeu' })
  } catch {
    groupes.value = []
  }
  const dates: Record<string, string> = {}
  for (const id of new Set(groupes.value.flatMap((g) => g.adrs.map((a) => a.adr)))) {
    try {
      const liens = (await objets.lireFiche({ id })).objet['liens']
      const seance = (Array.isArray(liens) ? (liens as { type?: string; cible?: string }[]) : []).find((l) => l.type === 'inscrit_a')?.cible
      if (seance === undefined) continue
      const date = (await objets.lireFiche({ id: seance })).objet['date']
      if (typeof date === 'string') dates[id] = date
    } catch { /* sans date : la décision attend sous « À venir » */ }
  }
  datesSeance.value = dates
})
/** Trois colonnes, fenêtre -15 j / +30 j ; le reste sous « Archivées » et « À venir ». */
const classement = computed(() => ({
  colonnes: COLONNES_DECISIONS.map((cle) => ({ cle, libelle: t(`liste.decisions.colonne.${cle}`) })),
  replis: [{ cle: 'archivee', libelle: t('liste.decisions.repli.archivees') }, { cle: 'a_venir', libelle: t('liste.decisions.repli.a_venir') }],
  classer: (l: { id: string; typeDecision: string; statut: string; dateDecision: string | null }) => classerDecision(l, datesSeance.value[l.id] ?? null, new Date()),
}))
/** « Requis avant » : une valeur fixe ou un type d'instance se lit en clair, un identifiant ou une date reste tel quel. */
const libelleRequis = (v: string | null): string => {
  if (v === null) return ''
  for (const cle of [`reference.fixe.${v}`, `choix.type_instance.${v}`]) if (te(cle)) return t(cle)
  return v
}
const supplements = computed(() => ({
  colonnes: [{ cle: 'attente', libelle: t('liste.attente') }, { cle: 'requisAvant', libelle: t('fiche.champ.requisAvant') }],
  valeurs: Object.fromEntries(
    groupes.value.flatMap((g) => g.adrs.map((a) => [a.adr, { attente: t('flash.jours', { n: a.attenteJours }), requisAvant: libelleRequis(a.requisAvant) }] as const)),
  ),
}))
</script>

<template>
  <ListeObjets
    rubrique="decisions"
    :supplements="supplements"
    :classement="classement"
  >
    <template #outils>
      <button
        v-if="peutProposer"
        type="button"
        class="bouton ambre"
        data-testid="nouvelle-decision"
        @click="nouvelle = true"
      >
        {{ t('geste_decision.creer.bouton') }}
      </button>
      <BoutonExportSlide
        commande="exporterSlideDecisions"
        :libelle="t('export.slide_decisions')"
        testid="exporter-slide-decisions"
      />
    </template>
  </ListeObjets>
  <FenetreNouvelleDecision
    v-if="nouvelle"
    @ferme="nouvelle = false"
  />
</template>

<style scoped>
.ambre { border-color: var(--statut-attente); background: color-mix(in srgb, var(--statut-attente) 12%, var(--surface)); }
</style>
