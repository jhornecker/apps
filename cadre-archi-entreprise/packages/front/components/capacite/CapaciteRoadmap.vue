<script setup lang="ts">
import { computed, useId } from 'vue'
import { useI18n } from 'vue-i18n'
import BandeTransverseCompacte from '~/components/capacite/BandeTransverseCompacte.vue'
import GrilleTemps from '~/components/planification/GrilleTemps.vue'
import LectureCapacitaire from '~/components/capacite/LectureCapacitaire.vue'
import Pill from '~/components/socle/Pill.vue'
import { barreEngagement, classeVerdict, echelleBande, segmentsTrimestre, texteInsightCapacite, type BandeCapaciteApi, type VueCapacitaireRoadmapApi } from '~/utils/capacitaire'
import { couleurStatutScenario } from '~/utils/scenarios'
import { teintePortefeuille } from '~/utils/roadmap'
import { pct } from '~/utils/pourcentage'

/**
 * Vue capacitaire de la roadmap (L4-E09-F03, extension Capacité) : **une bande par portefeuille** avec la courbe du besoin en dev, la capacité
 * nominale utilisée, l'extension, la capacité engagée mais inoccupée, la part hors capacité et le plafond ; sous la courbe, une barre par squad
 * (engagement minimum, puis période libérable ; « proposée » tant que le portefeuille n'est pas arbitré, RG-CAP-04). Bandeau des règles de
 * dimensionnement, résumé, lecture calculée et bande « Ressources transverses ». Lecture seule : tout vient de `GET /capacitaire/roadmap`.
 */
const props = defineProps<{ vue: VueCapacitaireRoadmapApi; libelleTrimestre: (t: string) => string; libellePortefeuille: (code: string) => string }>()
const { t, te, n } = useI18n()
const base = useId()

const HAUTEUR_COURBE = 3
const bandes = computed(() => props.vue.bandes)
const portefeuilles = computed(() => props.vue.bandes.map((b) => b.portefeuille))
const trimestres = computed(() => props.vue.fenetre.trimestres)
const parametres = computed(() => props.vue.bandes[0]?.vue.parametres ?? null)

/** Rangées d'une bande : la courbe, puis une rangée par squad (engagée, du scénario ou proposée par le calcul), au moins une. */
type Barre = { cle: string; libelle: string; titre: string; x: number; minimum: number; libre: number; proposee: boolean }
const barresDe = (b: BandeCapaciteApi): readonly Barre[] => {
  const annee = props.vue.fenetre.annee
  const engagement = b.vue.parametres.engagementMinMois
  const scenario = b.vue.squads.flatMap((s) => {
    const g = barreEngagement(annee, { code: s.code, debut: s.debut, finEffective: s.finEffective, etat: s.etat }, engagement)
    return g === null ? [] : [{ cle: s.code, libelle: t(`capacite.roadmap.squad_${s.etat}`, { code: s.code }), titre: t('capacite.roadmap.squad_titre', { code: s.code, debut: s.debut, fin: s.finEffective }) + (s.liberable === null ? '' : ` · ${t('capacite.roadmap.squad_liberable', { trimestre: props.libelleTrimestre(s.liberable) })}`), x: g.x, minimum: g.minimum, libre: g.libre, proposee: s.etat === 'proposee' }]
  })
  let k = 0
  const nouvelles = b.vue.nouvellesSquads.flatMap((s) => Array.from({ length: s.nombre }, () => {
    k += 1
    const g = barreEngagement(annee, { code: `X${String(k)}`, debut: s.debutMois, finEffective: s.finMois, etat: 'proposee' }, engagement)
    return g === null ? [] : [{ cle: `X${String(k)}`, libelle: t('capacite.roadmap.squad_nouvelle', { n: k }), titre: t('capacite.roadmap.squad_titre', { code: `X${String(k)}`, debut: s.debutMois, fin: s.finMois }), x: g.x, minimum: g.minimum, libre: g.libre, proposee: true }]
  }).flat())
  return [...scenario, ...nouvelles]
}
const rangs = computed(() => {
  let debut = 1
  return bandes.value.map((b) => {
    const barres = barresDe(b)
    const e = { debut, nb: HAUTEUR_COURBE + Math.max(1, barres.length), barres }
    debut += e.nb
    return e
  })
})
const nbLignes = computed(() => rangs.value.reduce((s, r) => s + r.nb, 0))

const teinte = (code: string): number => teintePortefeuille(portefeuilles.value, code)
const geo = (b: BandeCapaciteApi) => {
  const e = echelleBande(b.vue.trimestres)
  return { e, segments: b.vue.trimestres.map((q) => ({ q, s: segmentsTrimestre(q, e) })) }
}
const H = 96
const y = (f: number): number => Math.round((H - f * H) * 100) / 100
/** Courbe en escalier du besoin : un palier par trimestre (100 unités de large chacun). */
const cheminBesoin = (segments: ReturnType<typeof geo>['segments']): string => segments.map((x, i) => `${i === 0 ? 'M' : 'L'} ${String(i * 100)} ${String(y(x.s.besoin))} H ${String((i + 1) * 100)}`).join(' ')
const idMotif = (code: string): string => `${base}-${code}`
const tr = computed(() => ({ t: (c: string, p?: Record<string, unknown>) => t(c, p ?? {}), te, trimestre: props.libelleTrimestre, portefeuille: props.libellePortefeuille, nombre: (v: number) => n(v, 'decimal'), montant: (v: number) => n(v, 'montant') }))
const phrases = computed(() => props.vue.bandes.flatMap((b) => b.insights.map((i) => ({ code: `capa-${b.portefeuille}-${i.code}`, ton: i.ton, texte: texteInsightCapacite(i, 'capacite.roadmap.insight', tr.value) }))))
const resume = computed(() => t('capacite.roadmap.resume', { squads: n(props.vue.resume.squads), squadsAn: n(props.vue.resume.squadsAn, 'decimal'), cout: n(props.vue.resume.coutTotal, 'montant') }))
const sousTitre = (b: BandeCapaciteApi): string => (b.source.type === 'scenario' ? t('capacite.roadmap.source_scenario', { titre: b.source.titre }) : b.source.type === 'initiatives' ? t('capacite.roadmap.source_initiatives') : t('capacite.roadmap.source_souhaite'))
const alternative = (b: BandeCapaciteApi): string => b.vue.trimestres.map((q) => t('capacite.roadmap.besoin_trimestre', { trimestre: props.libelleTrimestre(q.trimestre), besoin: n(q.besoin, 'decimal'), nominal: n(q.capaciteNominale, 'decimal'), etendue: n(q.capaciteEtendue, 'decimal'), excedent: n(q.excedent, 'decimal') })).join(' ; ')
</script>

<template>
  <div class="capacitaire-roadmap">
    <Carte>
      <section
        v-if="parametres"
        class="regles"
        :aria-label="t('capacite.roadmap.regles')"
      >
        <strong>{{ t('capacite.roadmap.regles') }}</strong>
        <span class="regle">{{ t('capacite.roadmap.nominal', { n: parametres.devNominal }) }}</span>
        <span class="regle">{{ t('capacite.roadmap.extension', { n: parametres.devMax }) }}</span>
        <span class="regle">{{ t('capacite.roadmap.au_dela') }}</span>
        <span class="regle">{{ t('capacite.roadmap.engagement', { n: parametres.engagementMinMois }) }}</span>
        <NuxtLink
          class="lien"
          to="/capacite?onglet=parametrage"
        >
          {{ t('capacite.roadmap.parametrage') }}
        </NuxtLink>
      </section>
      <p class="resume">
        {{ resume }}
      </p>
      <ul
        class="legende"
        :aria-label="t('capacite.roadmap.legende')"
      >
        <li><span class="p besoin" />{{ t('capacite.roadmap.legende_besoin') }}</li>
        <li><span class="p inoccupe" />{{ t('capacite.roadmap.legende_inoccupe') }}</li>
        <li><span class="p extension" />{{ t('capacite.roadmap.legende_extension') }}</li>
        <li><span class="p hors" />{{ t('capacite.roadmap.legende_hors_capacite') }}</li>
        <li><span class="p plafond" />{{ t('capacite.roadmap.legende_plafond') }}</li>
        <li><span class="p engagement" />{{ t('capacite.roadmap.legende_engagement') }}</li>
        <li><span class="p libre" />{{ t('capacite.roadmap.legende_libre') }}</li>
      </ul>
      <p class="unite">
        {{ t('capacite.roadmap.unite') }}
      </p>
      <div class="defile">
        <GrilleTemps
          :annee="vue.fenetre.annee"
          :trimestres="trimestres"
          :lignes="Math.max(nbLignes, 4)"
          etiquettes
        >
          <template #etiquettes>
            <div
              v-for="(b, i) in bandes"
              :key="b.portefeuille"
              class="etiquette-bande"
              role="group"
              :aria-label="t('capacite.roadmap.courbe', { portefeuille: libellePortefeuille(b.portefeuille) })"
              :style="{ gridRow: `${String(rangs[i]?.debut ?? 1)} / span ${String(rangs[i]?.nb ?? 1)}` }"
            >
              <strong>{{ libellePortefeuille(b.portefeuille) }}</strong>
              <Pill
                v-if="b.source.type === 'scenario'"
                :couleur="couleurStatutScenario(b.source.statut)"
                :libelle="sousTitre(b)"
              />
              <Pill
                v-else
                couleur="attente"
                :libelle="sousTitre(b)"
              />
              <span class="note">{{ b.vue.enveloppe === null ? t('capacite.roadmap.enveloppe_inconnue') : t('capacite.roadmap.enveloppe', { n: b.vue.enveloppe }) }}</span>
              <Pill
                :libelle="t(`capacite.verdict.etat.${b.vue.verdict}`)"
                :couleur="classeVerdict(b.vue.verdict)"
              />
            </div>
          </template>
          <p
            v-if="bandes.length === 0"
            class="vide"
          >
            {{ t('capacite.roadmap.vide_texte') }}
          </p>
          <template
            v-for="(b, i) in bandes"
            :key="`courbe-${b.portefeuille}`"
          >
            <div
              class="courbe"
              :class="`portefeuille--${teinte(b.portefeuille)}`"
              :style="{ gridRow: `${String(rangs[i]?.debut ?? 1)} / span ${String(HAUTEUR_COURBE)}`, gridColumn: '1 / -1' }"
            >
              <svg
                class="graphe"
                viewBox="0 0 800 100"
                preserveAspectRatio="none"
                role="img"
                :aria-label="`${t('capacite.roadmap.courbe', { portefeuille: libellePortefeuille(b.portefeuille) })}. ${alternative(b)}`"
              >
                <defs>
                  <pattern
                    :id="idMotif(b.portefeuille)"
                    width="6"
                    height="6"
                    patternUnits="userSpaceOnUse"
                    patternTransform="rotate(45)"
                  >
                    <line
                      class="hachure"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="6"
                    />
                  </pattern>
                </defs>
                <template
                  v-for="(x, k) in geo(b).segments"
                  :key="x.q.trimestre"
                >
                  <rect
                    class="seg nominal"
                    :x="k * 100 + 12"
                    :y="y(x.s.utilise)"
                    width="76"
                    :height="Math.max(0, H - y(x.s.utilise))"
                  />
                  <rect
                    class="seg inoccupe"
                    :x="k * 100 + 12"
                    :y="y(x.s.utilise + x.s.inoccupe)"
                    width="76"
                    :height="Math.max(0, y(x.s.utilise) - y(x.s.utilise + x.s.inoccupe))"
                  />
                  <rect
                    class="seg extension"
                    :x="k * 100 + 12"
                    :y="y(x.s.utilise + x.s.extension)"
                    width="76"
                    :height="Math.max(0, y(x.s.utilise) - y(x.s.utilise + x.s.extension))"
                    :fill="`url(#${idMotif(b.portefeuille)})`"
                  />
                  <rect
                    class="seg hors"
                    :x="k * 100 + 12"
                    :y="y(x.s.plafond + x.s.horsCapacite)"
                    width="76"
                    :height="Math.max(0, y(x.s.plafond) - y(x.s.plafond + x.s.horsCapacite))"
                  />
                  <line
                    v-if="x.s.plafond > 0"
                    class="plafond"
                    :x1="k * 100"
                    :x2="(k + 1) * 100"
                    :y1="y(x.s.plafond)"
                    :y2="y(x.s.plafond)"
                  />
                </template>
                <path
                  class="besoin"
                  :d="cheminBesoin(geo(b).segments)"
                />
              </svg>
              <span class="echelle">{{ n(geo(b).e, 'decimal') }}</span>
            </div>
            <template
              v-for="(g, k) in (rangs[i]?.barres ?? [])"
              :key="`barre-${b.portefeuille}-${g.cle}`"
            >
              <div
                class="rangee-squad"
                :class="`portefeuille--${teinte(b.portefeuille)}`"
                :style="{ gridRow: String((rangs[i]?.debut ?? 1) + HAUTEUR_COURBE + k), gridColumn: '1 / -1' }"
              >
                <span
                  class="barre-engagement"
                  :class="{ proposee: g.proposee }"
                  role="img"
                  :aria-label="`${g.libelle} · ${g.titre}`"
                  :title="g.titre"
                  :style="{ left: pct(g.x), width: pct(g.minimum) }"
                ><span class="code">{{ g.libelle }}</span></span>
                <span
                  v-if="g.libre > 0"
                  class="barre-libre"
                  :class="{ proposee: g.proposee }"
                  aria-hidden="true"
                  :style="{ left: pct(g.x + g.minimum), width: pct(g.libre) }"
                />
              </div>
            </template>
          </template>
        </GrilleTemps>
      </div>
    </Carte>
    <LectureCapacitaire
      :phrases="phrases"
      :titre="t('capacite.roadmap.lecture')"
    />
    <Carte>
      <BandeTransverseCompacte
        :vue="vue.transverse"
        :trimestres="trimestres"
        :libelle-trimestre="libelleTrimestre"
      />
    </Carte>
  </div>
</template>

<style scoped>
.capacitaire-roadmap { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0.75rem; }
.regles { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.75rem; padding: 0.6rem 0.9rem; border: 1px solid var(--bordure); border-radius: var(--rayon); background: var(--surface-douce); font-size: 0.875rem; }
.regle { padding: 0.15rem 0.6rem; border: 1px solid var(--bordure); border-radius: var(--rayon-petit); background: var(--surface); }
.lien { margin-left: auto; color: var(--couleur-accent); }
.resume { margin: 0; font-weight: 600; }
.unite { margin: 0; color: var(--texte-secondaire); font-size: 0.8125rem; }
.legende { display: flex; flex-wrap: wrap; gap: 0.3rem 1.1rem; margin: 0; padding: 0; list-style: none; font-size: 0.8125rem; }
.legende li { display: inline-flex; align-items: center; gap: 0.4rem; }
.p { display: inline-block; width: 1.4rem; height: 0.7rem; border: 1px solid var(--couleur-accent); background: color-mix(in srgb, var(--couleur-accent) 22%, var(--surface)); }
.p.besoin { border-color: var(--texte); background: transparent; border-width: 0 0 2px; height: 0.35rem; }
.p.inoccupe { border-color: var(--texte-secondaire); background: color-mix(in srgb, var(--texte-secondaire) 18%, var(--surface)); }
.p.extension { border-color: var(--statut-attente); background: repeating-linear-gradient(135deg, color-mix(in srgb, var(--statut-attente) 50%, var(--surface)) 0, color-mix(in srgb, var(--statut-attente) 50%, var(--surface)) 2px, var(--surface) 2px, var(--surface) 4px); }
.p.hors { border-color: var(--statut-ecart); background: var(--statut-ecart); }
.p.plafond { border: 0; border-top: 2px dashed var(--couleur-accent); background: transparent; height: 0; }
.p.engagement { border-radius: 999px; background: var(--couleur-accent); }
.p.libre { border-radius: 999px; background: transparent; }
.defile { overflow-x: auto; }
.etiquette-bande { display: grid; align-content: start; justify-items: start; gap: 0.25rem; padding: 0.5rem 0.5rem 0.25rem 0; font-size: 0.875rem; border-top: 1px solid var(--bordure); }
.note { color: var(--texte-secondaire); font-size: 0.8125rem; }
.vide { grid-column: 1 / -1; margin: 1rem; color: var(--texte-secondaire); }
.courbe { --c: var(--portefeuille-0, var(--couleur-accent)); position: relative; z-index: 1; margin: 0.25rem 0; border-top: 1px solid var(--bordure); }
.portefeuille--1 { --c: var(--portefeuille-1); }
.portefeuille--2 { --c: var(--portefeuille-2); }
.portefeuille--3 { --c: var(--portefeuille-3); }
.portefeuille--4 { --c: var(--portefeuille-4); }
.portefeuille--5 { --c: var(--portefeuille-5); }
.portefeuille--6 { --c: var(--portefeuille-6); }
.graphe { width: 100%; height: 100%; display: block; }
.seg.nominal { fill: color-mix(in srgb, var(--c) 28%, var(--surface)); stroke: var(--c); stroke-width: 1; vector-effect: non-scaling-stroke; }
.seg.inoccupe { fill: color-mix(in srgb, var(--texte-secondaire) 18%, var(--surface)); stroke: var(--texte-secondaire); stroke-width: 1; stroke-dasharray: 3 2; vector-effect: non-scaling-stroke; }
.seg.extension { stroke: var(--statut-attente); stroke-width: 1; vector-effect: non-scaling-stroke; }
.seg.hors { fill: var(--statut-ecart); }
.hachure { stroke: var(--statut-attente); stroke-width: 2; }
.plafond { stroke: var(--c); stroke-width: 1.5; stroke-dasharray: 5 4; vector-effect: non-scaling-stroke; }
.besoin { fill: none; stroke: var(--texte); stroke-width: 2; vector-effect: non-scaling-stroke; }
.echelle { position: absolute; top: 0.1rem; left: 0.25rem; padding: 0 0.3rem; font-size: 0.6875rem; color: var(--texte-secondaire); background: var(--surface); border-radius: var(--rayon-petit); }
.rangee-squad { --c: var(--portefeuille-0, var(--couleur-accent)); position: relative; z-index: 1; align-self: center; height: 1.1rem; }
.barre-engagement, .barre-libre { position: absolute; top: 0; height: 100%; border: 1.5px solid var(--c); box-sizing: border-box; }
.barre-engagement { display: flex; align-items: center; padding: 0 0.5rem; border-radius: 999px 0 0 999px; background: var(--c); color: var(--surface); font-size: 0.6875rem; font-weight: 700; overflow: hidden; white-space: nowrap; }
.barre-engagement.proposee { background: color-mix(in srgb, var(--c) 30%, var(--surface)); color: var(--texte); border-style: dashed; }
.barre-libre { border-radius: 0 999px 999px 0; border-left: 0; background: transparent; }
.barre-libre.proposee { border-style: dashed; }
.code { overflow: hidden; text-overflow: ellipsis; }
</style>
