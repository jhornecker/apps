<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useApiInstances } from '~/api/instances'
import { useApiObjets } from '~/api/objets'
import IdLink from '~/components/socle/IdLink.vue'
import { lienFiche } from '~/utils/ids'
import { nomLisible } from '~/utils/geste-decision'
import { libellePersonne } from '~/utils/personnes'

/**
 * Le geste de décision dans le Flash (UX-E27-F04, PNG `proposition` § 3) : « Mes décisions à rendre » (vue du décideur) ou « À faire trancher » (vue de l'architecte), en tête, en ambre.
 * Les décisions en attente viennent de `GET /decisions-en-attente` (existant) ; le titre, qui tranche et la séance de la fiche. Rien n'est calculé ici. Le bloc est omis pour les autres profils.
 */
type Ligne = { id: string; type: string; titre: string; qui: string; seance: string | undefined; jours: number }
const MAX = 5
const { t } = useI18n()
const instances = useApiInstances()
const objets = useApiObjets()
const { etat: session } = useSession()
const lignes = ref<Ligne[]>([])
const erreur = ref(false)
const vue = computed<'decideur' | 'architecte' | null>(() => (session.value.roles.includes('decideur') ? 'decideur' : session.value.roles.includes('architecte') ? 'architecte' : null))
onMounted(async () => {
  if (vue.value === null) return
  try {
    const groupes = await instances.lireDecisionsEnAttente({ groupe: 'enjeu' })
    const toutes = groupes.flatMap((g) => g.adrs)
    const attente = toutes.filter((a, i) => toutes.findIndex((b) => b.adr === a.adr) === i).sort((a, b) => b.attenteJours - a.attenteJours).slice(0, MAX)
    const lus: Ligne[] = []
    for (const a of attente) {
      const o = (await objets.lireFiche({ id: a.adr })).objet
      const liens = Array.isArray(o['liens']) ? (o['liens'] as { type?: string; cible?: string }[]) : []
      const d = o['decideur']
      lus.push({
        id: a.adr, type: String(o['typeDecision'] ?? ''), titre: String(o['titre'] ?? a.adr), jours: a.attenteJours, seance: liens.find((l) => l.type === 'inscrit_a')?.cible,
        qui: libellePersonne(d, undefined) || (typeof d === 'object' && d !== null ? nomLisible(String((d as { annuaire?: string }).annuaire ?? '')) : ''),
      })
    }
    lignes.value = lus
  } catch {
    erreur.value = true
  }
})
</script>

<template>
  <section
    v-if="vue !== null"
    class="decisions"
    data-testid="decisions-a-rendre"
  >
    <header>
      <h2>{{ vue === 'decideur' ? t('geste_decision.flash.titre_rendre') : t('geste_decision.flash.titre_trancher') }}</h2>
      <span class="compte">{{ lignes.length }}</span>
      <span class="aide">{{ vue === 'decideur' ? t('geste_decision.flash.vue_decideur') : t('geste_decision.flash.vue_architecte') }}</span>
    </header>
    <p
      v-if="erreur"
      class="aide"
    >
      {{ t('geste_decision.flash.erreur') }}
    </p>
    <p
      v-else-if="lignes.length === 0"
      class="aide"
    >
      {{ t('geste_decision.flash.vide') }}
    </p>
    <ul v-else>
      <li
        v-for="l in lignes"
        :key="l.id"
      >
        <div class="texte">
          <b>{{ l.titre }}</b> <IdLink :id="l.id" />
          <span class="aide">
            <template v-if="l.type">{{ t(`code.type_decision.${l.type}`) }} · </template><template v-if="vue === 'architecte' && l.qui">{{ t('geste_decision.flash.tranche', { qui: l.qui }) }} · </template>{{ l.seance ? l.seance : t('geste_decision.flash.sans_seance') }} · {{ t('geste_decision.flash.attente', { n: l.jours }, l.jours) }}
          </span>
        </div>
        <NuxtLink
          :to="lienFiche(l.id)"
          class="bouton"
          :class="{ ambre: vue === 'decideur' && l.seance }"
        >
          {{ vue === 'decideur' ? (l.seance ? t('geste_decision.flash.rendre') : t('geste_decision.flash.inscrire')) : (l.seance ? t('geste_decision.flash.ouvrir') : t('geste_decision.flash.inscrire')) }}
        </NuxtLink>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.decisions { padding: 0.8rem 1rem; border: 1px solid var(--statut-attente); border-radius: var(--rayon); background: color-mix(in srgb, var(--statut-attente) 7%, var(--surface)); }
header { display: flex; gap: 0.7rem; align-items: baseline; margin-bottom: 0.5rem; }
h2 { margin: 0; font-size: 1rem; }
.compte { background: var(--statut-attente); color: var(--couleur-sur-statut); border-radius: 999px; padding: 0 0.55rem; font-size: 0.8125rem; font-weight: 700; }
.aide { color: var(--texte-secondaire); font-size: 0.875rem; }
ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.4rem; }
li { display: flex; justify-content: space-between; gap: 1rem; align-items: center; padding: 0.45rem 0.7rem; background: var(--surface); border: 1px solid var(--bordure); border-radius: var(--rayon-petit); }
.texte { display: block; }
.texte .aide { display: block; }
.bouton { padding: 0.25rem 0.8rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); text-decoration: none; color: var(--texte); white-space: nowrap; }
.bouton.ambre { background: var(--statut-attente); border-color: var(--statut-attente); color: var(--couleur-sur-statut); font-weight: 600; }
</style>
