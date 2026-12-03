<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import HistogrammeCapacite from '~/components/capacite/HistogrammeCapacite.vue'
import Carte from '~/components/socle/Carte.vue'
import Chargement from '~/components/socle/Chargement.vue'
import Erreur from '~/components/socle/Erreur.vue'
import EtatVide from '~/components/socle/EtatVide.vue'
import { ecartAvecSigne, tonVerdict, type VueCapacitaireTrimestreApi } from '~/utils/capacite-trimestre'

/**
 * Vue capacitaire de la roadmap, au trimestre (UX-E03-F04, maquette 24) : bandeau récapitulatif sombre, une tuile de verdict par
 * portefeuille, puis un histogramme par portefeuille et la règle de lecture. Jamais d'agrégat de besoin entre portefeuilles : chaque
 * chiffre est celui d'un portefeuille. Aide à la décision seulement : rien ne se modifie ici, l'arbitrage se fait dans la roadmap.
 * Tout vient de `GET /capacite/vue-trimestre` ; les états de chargement, d'erreur et vide sont gérés ici.
 */
const props = defineProps<{
  etat: 'chargement' | 'erreur' | 'pret'
  vue?: VueCapacitaireTrimestreApi | undefined
  libelleTrimestre: (t: string) => string
  libellePortefeuille: (code: string) => string
}>()
const emit = defineEmits<{ reessayer: [] }>()
const { t, n } = useI18n()

const nombre = (v: number): string => n(v, 'decimal')
const exercice = computed(() => t('capacite.trimestre.exercice', { exercice: props.vue?.exercice ?? '' }))
const lignes = computed(() => props.vue?.bandeau.portefeuilles ?? [])
const nom = (code: string): string => props.libellePortefeuille(code)

/** « 2,5 M€ », « 420 k€ » : une décimale au-delà du million, des milliers sinon. */
const montant = (v: number): string => {
  if (v >= 1_000_000) return t('capacite.trimestre.recap.montant_m', { valeur: n(Math.round(v / 100_000) / 10, 'decimal') })
  if (v >= 1000) return t('capacite.trimestre.recap.montant_k', { valeur: n(Math.round(v / 100) / 10, 'decimal') })
  return t('capacite.trimestre.recap.montant_e', { valeur: n(v, 'decimal') })
}

const tailles = computed(() => (props.vue?.portefeuilles ?? []).flatMap((p) => p.enveloppe.composition))
const detailSquads = computed(() => t('capacite.trimestre.recap.squads_detail', { dev: nombre(props.vue?.bandeau.developpeurs ?? 0), min: tailles.value.length === 0 ? 0 : Math.min(...tailles.value), max: tailles.value.length === 0 ? 0 : Math.max(...tailles.value) }))
/** Le plus gros besoin soutenu et le plus gros manque sont ceux d'un portefeuille, jamais une somme de besoins. */
const plusGrosBesoin = computed(() => lignes.value.reduce<(typeof lignes.value)[number] | null>((m, l) => (m === null || l.besoinSoutenu > m.besoinSoutenu ? l : m), null))
const pireEcart = computed(() => lignes.value.reduce<(typeof lignes.value)[number] | null>((m, l) => (m === null || l.ecartSoutenu < m.ecartSoutenu ? l : m), null))
const totalAuDessus = computed(() => lignes.value.reduce((s, l) => s + l.trimestresAuDessus, 0))
const listeBesoin = computed(() => lignes.value.map((l) => t('capacite.trimestre.recap.ligne', { portefeuille: nom(l.portefeuille), valeur: nombre(l.besoinSoutenu) })).join(' · '))
const listeEcart = computed(() => lignes.value.filter((l) => l !== pireEcart.value).map((l) => t('capacite.trimestre.recap.ligne', { portefeuille: nom(l.portefeuille), valeur: ecartAvecSigne(l.ecartSoutenu, nombre) })).join(' · '))
const listeAuDessus = computed(() => lignes.value.map((l) => t('capacite.trimestre.recap.ligne_nombre', { nombre: l.trimestresAuDessus, portefeuille: nom(l.portefeuille) })).join(' · '))

/** Dépassement en développeurs converti en budget : « 4 dev · 520 k€ » (un portefeuille, jamais un besoin additionné). */
const coutBandeau = computed(() => props.vue?.bandeau.coutDepassement ?? null)
const lignesDepassement = computed(() => lignes.value.filter((l) => (l.pic ?? 0) > 0))
const texteDepassement = (pic: number, cout: number | null): string =>
  cout === null ? t('capacite.trimestre.depassement.dev', { dev: nombre(pic) }) : t('capacite.trimestre.depassement.dev_cout', { dev: nombre(pic), cout: montant(cout) })
const listeDepassement = computed(() => lignesDepassement.value.map((l) => t('capacite.trimestre.recap.ligne', { portefeuille: nom(l.portefeuille), valeur: texteDepassement(l.pic ?? 0, l.coutDepassement ?? null) })).join(' · '))

const detailTuile = (l: { trimestresAuDessus: number; portefeuille: string }): string => {
  const p = props.vue?.portefeuilles.find((x) => x.portefeuille === l.portefeuille)
  return l.trimestresAuDessus === 0 ? t('capacite.trimestre.tuile.aucun') : t('capacite.trimestre.tuile.detail', { n: l.trimestresAuDessus, pic: nombre(p?.pic ?? 0) }, l.trimestresAuDessus)
}
</script>

<template>
  <Chargement v-if="etat === 'chargement'" />
  <Erreur
    v-else-if="etat === 'erreur'"
    :titre="t('capacite.trimestre.erreur_titre')"
    :texte="t('capacite.trimestre.erreur_texte')"
    @reessayer="emit('reessayer')"
  />
  <EtatVide
    v-else-if="!vue || vue.portefeuilles.length === 0"
    :titre="t('capacite.trimestre.vide_titre')"
    :texte="t('capacite.trimestre.vide_texte')"
  />
  <div
    v-else
    class="vue-trimestre"
  >
    <section
      class="recap"
      :aria-label="t('capacite.trimestre.recap.aria')"
    >
      <div class="cellule">
        <small>{{ t('capacite.trimestre.recap.squads') }}</small>
        <b>{{ vue.bandeau.squads }}</b>
        <em>{{ detailSquads }}</em>
      </div>
      <div class="cellule">
        <small>{{ t('capacite.trimestre.recap.besoin', { exercice }) }}</small>
        <b>{{ t('capacite.trimestre.recap.besoin_valeur', { n: nombre(plusGrosBesoin?.besoinSoutenu ?? 0) }) }}</b>
        <em>{{ listeBesoin }} · {{ t('capacite.trimestre.recap.besoin_detail') }}</em>
      </div>
      <div class="cellule">
        <small>{{ t('capacite.trimestre.recap.ecart') }}</small>
        <b :class="{ alerte: (pireEcart?.ecartSoutenu ?? 0) < 0 }">{{ pireEcart ? t('capacite.trimestre.recap.ligne', { portefeuille: nom(pireEcart.portefeuille), valeur: ecartAvecSigne(pireEcart.ecartSoutenu, nombre) }) : '' }}</b>
        <em>{{ listeEcart }}</em>
      </div>
      <div class="cellule">
        <small>{{ t('capacite.trimestre.recap.au_dessus') }}</small>
        <b>{{ totalAuDessus }}</b>
        <em>{{ listeAuDessus }}</em>
      </div>
      <div
        v-if="coutBandeau !== null"
        class="cellule"
        data-test="depassement-bandeau"
      >
        <small>{{ t('capacite.trimestre.depassement.titre') }}</small>
        <b :class="{ alerte: (coutBandeau ?? 0) > 0 }">{{ montant(coutBandeau ?? 0) }}</b>
        <em>{{ lignesDepassement.length === 0 ? t('capacite.trimestre.depassement.aucun') : listeDepassement }}</em>
      </div>
      <div class="cellule">
        <small>{{ t('capacite.trimestre.recap.cout', { exercice }) }}</small>
        <b>{{ vue.bandeau.coutSquads === null ? t('capacite.trimestre.recap.cout_inconnu') : montant(vue.bandeau.coutSquads) }}</b>
        <em>{{ t('capacite.trimestre.recap.cout_detail') }}</em>
      </div>
    </section>

    <ul
      class="tuiles"
      :aria-label="t('capacite.trimestre.verdicts.aria')"
    >
      <li
        v-for="l in lignes"
        :key="l.portefeuille"
        class="tuile"
        :class="`ton-${tonVerdict(l.verdict)}`"
        :data-verdict="l.verdict"
      >
        <small>{{ nom(l.portefeuille) }}</small>
        <b>{{ t(`capacite.trimestre.verdict.${l.verdict}`) }}</b>
        <em>{{ detailTuile(l) }}</em>
      </li>
    </ul>

    <Carte
      v-for="p in vue.portefeuilles"
      :key="p.portefeuille"
    >
      <div
        class="tete"
        :data-portefeuille="p.portefeuille"
      >
        <h3>{{ t('capacite.trimestre.portefeuille.titre', { portefeuille: nom(p.portefeuille) }) }}</h3>
        <span class="pastille">{{ p.enveloppe.squads === 0 ? t('capacite.trimestre.portefeuille.sans_squad') : t('capacite.trimestre.portefeuille.squads', { n: p.enveloppe.squads, composition: p.enveloppe.composition.join(' + '), dev: nombre(p.enveloppe.developpeurs) }, p.enveloppe.squads) }}</span>
        <span
          class="pastille verdict"
          :class="`ton-${tonVerdict(p.verdict)}`"
        >{{ t(`capacite.trimestre.verdict.${p.verdict}`) }}</span>
        <span
          v-if="p.pic > 0 && (p.coutDepassement ?? null) !== null"
          class="pastille depassement"
          data-test="depassement-portefeuille"
        >{{ t('capacite.trimestre.depassement.libelle', { valeur: texteDepassement(p.pic, p.coutDepassement ?? null) }) }}</span>
        <span class="espace" />
        <span class="note">{{ p.trimestresAuDessus === 0 ? t('capacite.trimestre.portefeuille.aucun_au_dessus') : t('capacite.trimestre.portefeuille.au_dessus', { n: p.trimestresAuDessus }, p.trimestresAuDessus) }}</span>
      </div>
      <HistogrammeCapacite
        :portefeuille="p"
        :libelle-trimestre="libelleTrimestre"
        :libelle-portefeuille="libellePortefeuille"
      />
    </Carte>

    <Carte>
      <p class="regle">
        <strong>{{ t('capacite.trimestre.regle.titre') }}</strong> · {{ t('capacite.trimestre.regle.intro') }}
      </p>
      <ul class="regle-liste">
        <li>{{ t('capacite.trimestre.regle.allonger', { n: vue.seuils.seuilAllongerTrimestres }) }}</li>
        <li>{{ t('capacite.trimestre.regle.staffer', { n: vue.seuils.seuilStafferTrimestres }) }}</li>
        <li>{{ t('capacite.trimestre.regle.entre') }}</li>
      </ul>
    </Carte>
  </div>
</template>

<style scoped>
.vue-trimestre { display: grid; gap: 1rem; }
/* Bandeau sombre : texte et surface du thème inversés, il reste lisible dans tous les thèmes (aucune couleur en dur). */
.recap { display: flex; flex-wrap: wrap; border-radius: var(--rayon); overflow: hidden; color: var(--surface); background: color-mix(in srgb, var(--texte) 90%, var(--couleur-accent)); }
.cellule { display: grid; gap: 0.1rem; align-content: start; padding: 0.7rem 1.2rem; flex: 1 1 11rem; border-right: 1px solid color-mix(in srgb, var(--surface) 20%, transparent); }
.cellule:last-child { border-right: 0; }
.recap small, .tuile small { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.06em; }
.recap small { color: color-mix(in srgb, var(--surface) 70%, transparent); }
.recap b { font-size: 1.5rem; font-weight: 700; letter-spacing: -0.01em; }
.recap b.alerte { color: color-mix(in srgb, var(--statut-ecart) 45%, var(--surface)); }
.recap em { font-style: normal; font-size: 0.78rem; color: color-mix(in srgb, var(--surface) 70%, transparent); }
.tuiles { display: flex; flex-wrap: wrap; list-style: none; margin: 0; padding: 0; overflow: hidden; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface); }
.tuile { display: grid; gap: 0.1rem; padding: 0.7rem 1.2rem; border-right: 1px solid var(--bordure-forte); color: var(--texte); }
.tuile b { font-size: 1.5rem; font-weight: 700; }
.tuile em { font-style: normal; font-size: 0.78rem; }
.ton-ecart { background: color-mix(in srgb, var(--statut-ecart) 16%, var(--surface)); }
.ton-attente { background: color-mix(in srgb, var(--statut-attente) 20%, var(--surface)); }
.ton-info { background: color-mix(in srgb, var(--couleur-accent) 14%, var(--surface)); }
.ton-conforme { background: color-mix(in srgb, var(--statut-conforme) 16%, var(--surface)); }
.tete { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.7rem; margin-bottom: 0.4rem; }
.tete h3 { margin: 0; font-size: 1.05rem; }
.pastille { padding: 0.15rem 0.7rem; border-radius: 999px; font-size: 0.78rem; font-weight: 600; }
.pastille:not(.verdict) { background: var(--surface-douce); color: var(--couleur-accent); }
.pastille.verdict { color: var(--texte); }
.pastille.depassement { background: color-mix(in srgb, var(--statut-ecart) 15%, var(--surface)); color: var(--statut-ecart); }
.espace { flex: 1 1 auto; }
.note { color: var(--texte-secondaire); font-size: 0.8125rem; }
.regle { margin: 0; }
.regle-liste { margin: 0.5rem 0 0; padding-left: 1.2rem; }
</style>
