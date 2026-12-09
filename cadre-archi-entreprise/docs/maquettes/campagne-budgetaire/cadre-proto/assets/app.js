// Cadre — prototype de navigation « campagne budgétaire ».
// Version courante unique, modifiée directement en mode édition ; snapshots pour revenir en arrière.
// État conservé dans le navigateur (localStorage).
(function () {
  const STORE = "cadre-proto-campagne-v3";
  const PRIOS = ["P1", "P2", "P3", "NR"];
  const PRIO_LABEL = { P1: "P1", P2: "P2", P3: "P3", NR: "Non retenu" };
  const PRIO_RANK = { P1: 0, P2: 1, P3: 2, null: 3, NR: 4 };
  const NB_Q = 8; // horizon : 2027 T1 → 2028 T4
  const CHAMPS = { prio: "Priorité", duree: "Durée", demarrage: "Démarrage", part27: "Build 2027 (étalement)",
    "all.total": "Coût total (réduction)", "all.run": "Run", transPct: "% transverse", note: "Annotation",
    enveloppe: "Enveloppe globale", structure: "Frais de structure", runExistant: "Run existant" };

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function seedState() {
    const s = clone(window.CADRE_SEED);
    const acc = s.params.accompagnementPct / 100;
    // Alloué : un coût total de build (accompagnement inclus), = demandé par défaut ; le run à part.
    s.initiatives.forEach((i) => { i.all = { total: i.dem.int + i.dem.ext * (1 + acc), run: i.dem.run }; i.part27 = null; i.note = ""; });
    s.edition = false;
    s.historique = [];
    s.registre = [];
    s.snapshots = [];
    s.snapshots.push(photo(s, "Ouverture de l'exercice", { auto: true, officiel: true }));
    return s;
  }

  // ---------- Snapshots : enveloppes, montants et priorités (jamais la planification) ----------
  function photo(s, nom, opts) {
    opts = opts || {};
    return {
      id: "SNP-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      nom, date: new Date().toISOString(), auteur: "Utilisateur courant",
      auto: !!opts.auto, officiel: !!opts.officiel, decision: null,
      data: {
        params: { enveloppe: s.params.enveloppe, structure: s.params.structure, runExistant: s.params.runExistant },
        ptf: Object.fromEntries(s.portefeuilles.map((p) => [p.id, p.enveloppe])),
        inits: Object.fromEntries(s.initiatives.map((i) => [i.id, { prio: i.prio, total: i.all.total, run: i.all.run, part27: i.part27 }]))
      }
    };
  }

  let state;
  try { state = JSON.parse(localStorage.getItem(STORE)) || seedState(); } catch (e) { state = seedState(); }

  function save() { try { localStorage.setItem(STORE, JSON.stringify(state)); } catch (e) {} }
  function reset() { state = seedState(); save(); location.reload(); }

  // ---------- Mode édition (écriture directe) ----------
  const edition = () => !!state.edition;
  function setEdition(on) { state.edition = !!on; save(); location.reload(); }

  function journal(id, champ, avant, apres, source) {
    state.historique.unshift({ date: new Date().toISOString(), auteur: "Utilisateur courant", id, champ, avant, apres, source: source || "" });
    if (state.historique.length > 500) state.historique.length = 500;
  }

  function baseInit(id) { return state.initiatives.find((i) => i.id === id); }
  const init = baseInit;
  function inits() { return state.initiatives; }

  // opts.silent : calcul d'essai (lissage), pas de journal
  function setField(id, field, value, source, opts) {
    const i = baseInit(id);
    const avant = field.startsWith("all.") ? i.all[field.slice(4)] : i[field];
    if (JSON.stringify(avant) === JSON.stringify(value)) return;
    if (field.startsWith("all.")) i.all[field.slice(4)] = value; else i[field] = value;
    if (!(opts && opts.silent)) journal(id, field, avant, value, source);
    save();
  }
  function setNote(id, text, source) { setField(id, "note", text || "", source || "annotation"); }
  function setParam(key, value) {
    const avant = state.params[key];
    if (avant === value) return;
    state.params[key] = value; journal("Exercice", key, avant, value, "paramètres"); save();
  }
  function setPtf(id, key, value) {
    const p = ptf(id), avant = p[key];
    if (avant === value) return;
    p[key] = value; journal(id, key === "enveloppe" ? "Enveloppe " + p.nom : key + " " + p.nom, avant, value, "paramètres"); save();
  }

  function dernierSnapshot() { return state.snapshots[0]; }
  function modifsDepuis(snap) {
    snap = snap || dernierSnapshot();
    return state.historique.filter((h) => !snap || h.date > snap.date);
  }
  function modifieDepuisSnapshot(id) { return modifsDepuis().some((h) => h.id === id); }

  function prendreSnapshot(nom, opts) {
    const p = photo(state, nom, opts);
    state.snapshots.unshift(p); save(); return p;
  }
  function ecartSnapshot(snap, ref) {
    // différences entre deux photos (ou une photo et la version courante si ref absent)
    const b = ref ? ref.data : photo(state, "", {}).data, a = snap.data, out = [];
    Object.keys(a.params).forEach((k) => { if (a.params[k] !== b.params[k]) out.push({ id: "Exercice", champ: k, avant: a.params[k], apres: b.params[k] }); });
    Object.keys(a.ptf).forEach((k) => { if (a.ptf[k] !== b.ptf[k]) out.push({ id: k, champ: "enveloppe", avant: a.ptf[k], apres: b.ptf[k] }); });
    Object.keys(b.inits).forEach((id) => {
      const x = a.inits[id] || {}, y = b.inits[id];
      if (x.prio !== y.prio) out.push({ id, champ: "prio", avant: x.prio, apres: y.prio });
      if (Math.abs((x.total || 0) - y.total) > 0.5) out.push({ id, champ: "all.total", avant: x.total, apres: y.total });
      if (Math.abs((x.run || 0) - y.run) > 0.5) out.push({ id, champ: "all.run", avant: x.run, apres: y.run });
      if (JSON.stringify(x.part27) !== JSON.stringify(y.part27)) out.push({ id, champ: "part27", avant: x.part27, apres: y.part27 });
    });
    return out;
  }
  function restaurer(snapId) {
    const snap = state.snapshots.find((s) => s.id === snapId);
    if (!snap) return;
    state.snapshots.unshift(photo(state, "Auto — avant restauration de « " + snap.nom + " »", { auto: true }));
    const d = snap.data;
    Object.keys(d.params).forEach((k) => setParam(k, d.params[k]));
    Object.keys(d.ptf).forEach((k) => setPtf(k, "enveloppe", d.ptf[k]));
    state.initiatives.forEach((i) => {
      const x = d.inits[i.id];
      if (!x) return;
      const src = "restauration " + snap.nom;
      setField(i.id, "prio", x.prio, src); setField(i.id, "all.total", x.total, src);
      setField(i.id, "all.run", x.run, src); setField(i.id, "part27", x.part27, src);
    });
    save();
  }
  function acterSnapshot(snapId, instanceId, libelle) {
    const k = state.snapshots.findIndex((s) => s.id === snapId), snap = state.snapshots[k];
    const prec = state.snapshots.slice(k + 1).find((s) => s.decision || s.officiel) || state.snapshots[state.snapshots.length - 1];
    const changements = prec && prec !== snap ? ecartSnapshot(prec, snap) : [];
    const num = String(state.registre.length + 1).padStart(3, "0");
    const dec = { id: "DEC-2027-" + num, type: "Arbitrage budgétaire", instance: instanceId, libelle, date: new Date().toISOString(),
      auteur: "Utilisateur courant", snapshot: snap.nom, depuis: prec ? prec.nom : null, changements };
    state.registre.unshift(dec); snap.decision = dec.id; save(); return dec;
  }

  // ---------- Calculs ----------
  const P = () => state.params;
  const ptf = (id) => state.portefeuilles.find((p) => p.id === id);
  const tjOf = (ptfId) => (ptf(ptfId) && ptf(ptfId).tj) || P().tj;
  const jParQ = () => P().joursEtpAn / 4;
  const accPct = () => P().accompagnementPct / 100;

  function start(i) { return i.demarrage != null ? i.demarrage : i.souhaite; }
  function estDatee(i) { return i.demarrage != null; }
  function actif(i) { return i.prio !== "NR"; }

  // Coût total de build (accompagnement inclus)
  function demTotal(i) { return i.dem.int + i.dem.ext * (1 + accPct()); }
  function allTotal(i) { return i.all.total; }
  // Composition, au prorata de la répartition demandée
  function ratios(i) {
    const t = demTotal(i) || 1;
    return { int: i.dem.int / t, ext: i.dem.ext / t, acc: i.dem.ext * accPct() / t };
  }

  // Phasage du build par trimestre (index absolu ; 0 = T1 2027). Linéaire sur la durée ;
  // si la part 2027 est surchargée (étalement), le rythme baisse et le reste glisse sur 2028+.
  function phase(i, src) {
    const total = src === "dem" ? demTotal(i) : allTotal(i);
    const s = start(i), d = i.duree, r = total / d;
    const m = {};
    for (let q = s; q < s + d; q++) m[q] = r;
    if (src !== "dem" && i.part27 != null) {
      const q27 = Object.keys(m).map(Number).filter((q) => q >= 0 && q < 4);
      if (q27.length) {
        const avant = Object.keys(m).map(Number).filter((q) => q < 0).reduce((a, q) => a + m[q], 0);
        const r2 = i.part27 / q27.length;
        const out = {};
        Object.keys(m).map(Number).filter((q) => q < 0).forEach((q) => out[q] = m[q]);
        q27.forEach((q) => out[q] = r2);
        let reste = total - avant - i.part27, q = 4;
        while (reste > 0.01 && r2 > 0 && q < 40) { out[q] = Math.min(r2, reste); reste -= out[q]; q++; }
        return out;
      }
    }
    return m;
  }
  function buildQ(i, q, src) { return phase(i, src)[q] || 0; }
  function build27(i, src) { let t = 0; for (let q = 0; q < 4; q++) t += buildQ(i, q, src); return t; }
  function nominal27(i) { const j = Object.assign({}, i, { part27: null }); return build27(j); }
  function avant(i) { const ph = phase(i); return Object.keys(ph).map(Number).filter((q) => q < 0).reduce((a, q) => a + ph[q], 0); }
  function report(i) { return Math.max(0, allTotal(i) - avant(i) - build27(i)); }
  function etale(i) { return i.part27 != null && Math.abs(i.part27 - nominal27(i)) > 0.5; }
  function dur(i) { const ks = Object.keys(phase(i)).map(Number); return ks.length ? Math.max(...ks) - start(i) + 1 : i.duree; }
  function fin(i) { return start(i) + dur(i) - 1; }
  function runStart(i) { return i.runDebut === "demarrage" ? start(i) : fin(i) + 1; }

  // Montants par trimestre (K€)
  function parQ(i, q, src) {
    const b = buildQ(i, q, src), r = ratios(i);
    const run = q >= runStart(i) ? (src === "dem" ? i.dem.run : i.all.run) / 4 : 0;
    return { int: b * r.int, ext: b * r.ext, acc: b * r.acc, build: b, run, total: b + run };
  }
  function run27(i) { let t = 0; for (let q = 0; q < 4; q++) t += parQ(i, q).run; return t; }
  function budgetN(i, src) { let t = 0; for (let q = 0; q < 4; q++) t += parQ(i, q, src).total; return t; }
  function budgetNplus1(i, src) { let t = 0; for (let q = 4; q < 8; q++) t += parQ(i, q, src).total; return t; }
  function coutComplet(i, src) { return src === "dem" ? demTotal(i) : allTotal(i); }
  function compo27(i) { const r = ratios(i), b = build27(i); return { int: b * r.int, ext: b * r.ext, acc: b * r.acc }; }

  // ETP interne du portefeuille (interne + accompagnement)
  function etpQ(i, q) {
    const m = parQ(i, q);
    return ((m.int + m.acc) * 1000 / tjOf(i.ptf)) / jParQ();
  }
  function etpTransverseQ(i, q, t) {
    const m = parQ(i, q);
    const pct = (i.transPct != null ? i.transPct : t.pct) / 100;
    return (pct * (m.int + m.ext) * 1000 / P().tj) / jParQ();
  }

  // Réduction de périmètre : imputée d'abord sur le report 2028, puis sur 2027
  function reduire(id, nouveauTotal, motif) {
    const i = init(id);
    const b27 = build27(i), av = avant(i);
    let p27 = b27;
    if (nouveauTotal - av < b27) p27 = Math.max(0, nouveauTotal - av);
    const src = "réduction — " + (motif || "");
    setField(id, "all.total", nouveauTotal, src);
    const nom = nominal27(init(id));
    setField(id, "part27", Math.abs(p27 - nom) < 0.5 ? null : Math.round(p27 * 10) / 10, src);
  }

  function synthese() {
    const all = inits();
    const reliquatsN = all.filter((i) => i.reliquat && actif(i)).reduce((s, i) => s + budgetN(i), 0);
    const disponible = P().enveloppe - P().structure - P().runExistant - reliquatsN;
    const nouvelles = all.filter((i) => !i.reliquat);
    const act = nouvelles.filter(actif);
    const demande = nouvelles.reduce((s, i) => s + budgetN(i, "dem"), 0);
    const retenu = act.reduce((s, i) => s + budgetN(i), 0);
    const ferme = act.filter(estDatee).reduce((s, i) => s + budgetN(i), 0);
    const sommeEnv = state.portefeuilles.reduce((s, p) => s + (p.enveloppe || 0), 0);
    const reserve = disponible - sommeEnv;
    const parPtf = state.portefeuilles.map((p) => {
      const li = nouvelles.filter((i) => i.ptf === p.id), la = li.filter(actif);
      const retenuP = la.reduce((s, i) => s + budgetN(i), 0);
      const ref = p.enveloppe != null ? p.enveloppe : reserve;
      return {
        p, enveloppe: p.enveloppe, ref, surReserve: p.enveloppe == null,
        demande: li.reduce((s, i) => s + budgetN(i, "dem"), 0),
        retenu: retenuP,
        provisoire: la.filter((i) => !estDatee(i)).reduce((s, i) => s + budgetN(i), 0),
        report: li.concat(all.filter((i) => i.reliquat && i.ptf === p.id)).filter(actif).reduce((s, i) => s + report(i), 0),
        ecart: ref - retenuP
      };
    });
    return { reliquatsN, disponible, demande, retenu, ferme, provisoire: retenu - ferme, ecart: disponible - retenu, parPtf, reserve, sommeEnv };
  }

  function chargePtf(ptfId, avecProvisoire) {
    const out = [];
    for (let q = 0; q < NB_Q; q++) {
      out.push(inits().filter((i) => actif(i) && (!ptfId || i.ptf === ptfId) && (avecProvisoire || estDatee(i) || i.reliquat))
        .reduce((s, i) => s + etpQ(i, q), 0));
    }
    return out;
  }
  function capacite(ptfId) {
    return ptfId ? ptf(ptfId).capacite : state.portefeuilles.reduce((s, p) => s + p.capacite, 0);
  }

  function depsKo(i) {
    return (i.deps || []).filter((d) => {
      const x = init(d);
      if (!x || !estDatee(i)) return false;
      if (!estDatee(x) && !x.reliquat) return true;
      return start(i) <= fin(x);
    });
  }

  function alertesCadreContenu() {
    const out = [];
    inits().forEach((i) => {
      if (!i.lots || !i.lots.length) return;
      const sLots = i.lots.reduce((s, l) => s + l.budget, 0);
      const cadre = allTotal(i);
      if (sLots > cadre) out.push({ id: i.id, titre: i.titre, msg: `Somme des lots ${fmt(sLots)} > budget du cadre ${fmt(cadre)}` });
      const lMax = Math.max(...i.lots.map((l) => l.fin));
      if (lMax > fin(i)) out.push({ id: i.id, titre: i.titre, msg: `Lot au-delà de la nouvelle fin (${qLabel(lMax)} > ${qLabel(fin(i))})` });
      if (i.prio === "NR") out.push({ id: i.id, titre: i.titre, msg: "Lots actifs sur une initiative non retenue" });
    });
    return out;
  }

  // ---------- Formatage ----------
  function qLabel(q) {
    const y = 2027 + Math.floor(q / 4);
    const t = ((q % 4) + 4) % 4 + 1;
    return `T${t} ${y}`;
  }
  function fmt(k) {
    if (k == null || isNaN(k)) return "—";
    if (Math.abs(k) >= 1000) return (k / 1000).toLocaleString("fr-FR", { maximumFractionDigits: 2 }) + " M€";
    return Math.round(k).toLocaleString("fr-FR") + " K€";
  }
  const fmt1 = (n) => n.toLocaleString("fr-FR", { maximumFractionDigits: 1 });
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  // ---------- Navigation ----------
  const PAGES = [
    { id: "index", href: "index.html", label: "Exercice" },
    { id: "parametres", href: "parametres.html", label: "Paramètres" },
    { id: "grille", href: "grille.html", label: "Arbitrage" },
    { id: "snapshots", href: "snapshots.html", label: "Snapshots" },
    { id: "registre", href: "registre.html", label: "Registre & historique" }
  ];
  const RM_TABS = [
    { id: "simplifiee", href: "roadmap-simplifiee.html", label: "Simplifiée" },
    { id: "capacitaire", href: "roadmap-capacitaire.html", label: "Capacitaire" },
    { id: "budget", href: "roadmap-budget.html", label: "Budget" }
  ];

  // opts.vue = "grille" | "roadmap" ; opts.sub = sous-vue roadmap ; opts.bandeau = true pour le bandeau commun
  function renderShell(active, opts) {
    opts = opts || {};
    document.querySelectorAll(".shell-el").forEach((e) => e.remove());
    document.body.classList.toggle("is-edit", edition());
    const nb = modifsDepuis().length;
    const header = document.createElement("header");
    header.className = "topbar shell-el";
    header.innerHTML = `
      <div class="brand">Cadre <span class="muted">· ${esc(state.exercice.nom)}</span></div>
      <nav>${PAGES.map((p) => `<a href="${p.href}" class="${(p.id === active || (p.id === "grille" && active === "roadmap")) ? "on" : ""}">${p.label}</a>`).join("")}</nav>
      <button class="ghost small" id="btn-reset" title="Réinitialiser les données du prototype">↺ Réinitialiser</button>`;
    document.body.prepend(header);
    if (edition()) {
      const b = document.createElement("div");
      b.className = "editbar shell-el";
      b.innerHTML = `<span>✎ <b>Mode édition</b> — les modifications s'appliquent directement à la version courante · ${nb} modification(s) depuis le dernier snapshot (« ${esc(dernierSnapshot().nom)} »)</span>
        <span><button class="small" id="snap-now">📷 Prendre un snapshot</button> <button class="small ghost" id="edit-off">Quitter l'édition</button></span>`;
      header.after(b);
      b.querySelector("#edit-off").onclick = () => setEdition(false);
      b.querySelector("#snap-now").onclick = () => snapshotPrompt();
    }
    const main = document.querySelector("main");
    if (opts.vue) {
      const bar = document.createElement("div");
      bar.className = "viewbar shell-el";
      bar.innerHTML = `<div class="seg"><a href="grille.html" class="${opts.vue === "grille" ? "on" : ""}">▦ Grille</a><a href="roadmap-simplifiee.html" class="${opts.vue === "roadmap" ? "on" : ""}">▬ Roadmap</a></div>
        ${opts.vue === "roadmap" ? `<div class="seg">${RM_TABS.map((x) => `<a href="${x.href}" class="${x.id === opts.sub ? "on" : ""}">${x.label}</a>`).join("")}</div>` : ""}
        <span class="vb-right">
          ${edition() ? `<span class="pill warn">✎ Édition</span>` : `<span class="pill">Lecture</span> <button class="small" id="edit-on">✎ Passer en édition</button>`}
          <button class="small ghost" id="snap-btn">📷 Snapshot</button>
        </span>`;
      main.prepend(bar);
      const eo = bar.querySelector("#edit-on"); if (eo) eo.onclick = () => setEdition(true);
      bar.querySelector("#snap-btn").onclick = () => snapshotPrompt();
      if (opts.bandeau) {
        const bd = document.createElement("div");
        bd.className = "bandeau shell-el";
        bar.after(bd);
        bandeau(bd, opts.vue);
      }
    }
    document.getElementById("btn-reset").onclick = () => { if (confirm("Réinitialiser toutes les données du prototype ?")) reset(); };
  }
  function snapshotPrompt() {
    const nom = prompt("Nom du snapshot (ex. « Avant council du 12/01 ») :", "Snapshot du " + new Date().toLocaleString("fr-FR"));
    if (nom) { prendreSnapshot(nom); location.reload(); }
  }

  // ---------- Bandeau commun, en accordéon ----------
  function bandeauOuvert(vue) {
    try { const v = localStorage.getItem("cadre-bandeau-" + vue); if (v != null) return v === "1"; } catch (e) {}
    return vue === "grille";
  }
  function bandeau(el, vue) {
    const s = synthese(), ouvert = bandeauOuvert(vue || "grille");
    const capa = [0, 1, 2, 3].map((q) => {
      const b = chargePtf(null)[q], c = capacite(null);
      return `<span class="${b > c ? "ko" : ""}">${qLabel(q).slice(0, 2)} ${fmt1(b)}/${c}${b > c ? " ⚠" : ""}</span>`;
    }).join(" · ");
    el.innerHTML = `
      <button class="chev" title="${ouvert ? "Replier" : "Déplier"}">${ouvert ? "▾" : "▸"}</button>
      <div class="kpis">
        <div class="kpi"><label>Enveloppe globale</label><b>${fmt(P().enveloppe)}</b>${ouvert ? `<div class="jh">structure + run existant ${fmt(P().structure + P().runExistant)} · reliquats ${fmt(s.reliquatsN)}</div>` : ""}</div>
        <div class="kpi"><label>Disponible 2027</label><b>${fmt(s.disponible)}</b></div>
        <div class="kpi"><label>Total 2027 ferme</label><b>${fmt(s.ferme)}</b>${ouvert ? `<div class="jh">initiatives datées</div>` : ""}</div>
        <div class="kpi"><label><i>avec « à placer »</i></label><b><i>${fmt(s.retenu)}</i></b>${ouvert ? `<div class="jh">provisoire</div>` : ""}</div>
        <div class="kpi ${s.ecart < 0 ? "ko" : "ok"}"><label>Écart ${s.provisoire > 0.5 ? "provisoire" : ""}</label><b>${s.ecart >= 0 ? "+" : ""}${fmt(s.ecart)}</b></div>
      </div>
      ${ouvert ? `<div class="bandeau-bas">
        <table class="mini">
          <tr><th>Enveloppe</th><th>Montant</th><th>Total 2027</th><th>Écart</th><th>dont provisoire</th><th>Report 2028</th></tr>
          ${s.parPtf.map((r) => `<tr><td><i class="dot" style="background:${r.p.couleur}"></i>${esc(r.p.nom)}</td>
              <td>${r.enveloppe != null ? fmt(r.enveloppe) : '<span class="muted">réserve</span>'}</td>
              <td>${fmt(r.retenu)}</td>
              <td class="${r.ecart < 0 ? "ko" : ""}">${r.ecart >= 0 ? "+" : ""}${fmt(r.ecart)}${r.surReserve ? ' <span class="jh">vs réserve</span>' : ""}</td>
              <td class="muted">${r.provisoire > 0.5 ? fmt(r.provisoire) : "—"}</td>
              <td class="${r.report > 0.5 ? "rep" : "muted"}">${r.report > 0.5 ? fmt(r.report) : "—"}</td></tr>`).join("")}
          <tr class="muted"><td>Réserve non affectée</td><td>${fmt(s.reserve)}</td><td colspan="4"></td></tr>
        </table>
        <div class="capa-mini"><label>Capacité interne (ETP datées / dispo)</label><div>${capa}</div>
          ${s.sommeEnv > s.disponible ? `<div class="ko small">⚠ Σ enveloppes portefeuilles (${fmt(s.sommeEnv)}) > disponible</div>` : ""}</div>
      </div>` : ""}`;
    el.querySelector(".chev").onclick = () => {
      try { localStorage.setItem("cadre-bandeau-" + (vue || "grille"), ouvert ? "0" : "1"); } catch (e) {}
      bandeau(el, vue);
    };
  }

  // ---------- Fiche initiative commune (grille, Roadmap) ----------
  function ficheEls() {
    let side = document.getElementById("fiche"), voile = document.getElementById("fiche-voile");
    if (!side) {
      voile = document.createElement("div"); voile.id = "fiche-voile"; voile.className = "voile";
      side = document.createElement("div"); side.id = "fiche"; side.className = "side";
      document.body.append(voile, side);
      voile.onclick = closeFiche;
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeFiche(); });
    }
    return { side, voile };
  }
  function closeFiche() { const e = ficheEls(); e.side.classList.remove("on"); e.voile.classList.remove("on"); }

  function openFiche(id, tab, onChange) {
    const { side, voile } = ficheEls();
    const i = init(id), p = ptf(i.ptf), tj = tjOf(i.ptf), ed = edition(), dis = ed ? "" : "disabled";
    const dem = demTotal(i), all = allTotal(i), av = avant(i), b27 = build27(i), rep = report(i);
    const cp = compo27(i), ph = phase(i), qs = Object.keys(ph).map(Number).sort((a, b) => a - b);
    const trv = state.transverses.filter((t) => t.actif);
    const k = fmt;
    const refresh = () => { if (onChange) onChange(); openFiche(id, tab, onChange); };
    const T = (t, l) => `<a data-tab="${t}" class="${tab === t ? "on" : ""}">${l}</a>`;
    let corps = "";
    const lecture = ed ? "" : `<div class="callout info small">Lecture seule — <a href="#" class="go-edit">passer en mode édition</a> pour modifier.</div>`;
    if (tab === "arbitrer") {
      corps = `${lecture}
        <div class="row"><span>Priorité</span><select id="f-prio" ${dis}>${["", ...PRIOS].map((v) => `<option value="${v}" ${(i.prio || "") === v ? "selected" : ""}>${v ? PRIO_LABEL[v] : "—"}</option>`).join("")}</select></div>
        <div class="row"><span>Démarrage</span>${i.reliquat ? `<b>${qLabel(i.demarrage)}</b>` : `<select id="f-start" ${dis}><option value="">À placer…</option>${Array.from({ length: NB_Q }, (_, q) => `<option value="${q}" ${i.demarrage === q ? "selected" : ""}>${qLabel(q)}</option>`).join("")}</select>`}</div>
        <div class="row"><span>Durée de référence</span><select id="f-dur" ${dis}>${[1,2,3,4,5,6,8].map((d) => `<option value="${d}" ${i.duree === d ? "selected" : ""}>${d} T</option>`).join("")}</select></div>
        <div class="row"><span>Build 2027 (étaler)</span><span><input type="number" id="f-b27" value="${Math.round(b27)}" style="width:90px" ${dis}> K€</span></div>
        <div class="row"><span>→ Report 2028</span><b class="${rep > 0.5 ? "rep" : ""}">${rep > 0.5 ? k(rep) : "—"}</b></div>
        <div class="row"><span>→ Durée effective</span><span>${dur(i)} T${etale(i) ? " (étalé)" : ""}</span></div>
        <p class="small muted">Baisser le build 2027 étale (coût total inchangé). Changer la durée change le rythme, sans report. Réduire le coût total : onglet ✂ Réduire.</p>
        <div class="sep">Annotation d'arbitrage</div>
        <textarea id="f-note" style="width:100%;min-height:60px" ${dis}>${esc(i.note || "")}</textarea>
        ${ed ? `<button class="small" id="f-savenote" style="margin-top:6px">Enregistrer l'annotation</button>` : ""}`;
    } else if (tab === "detail") {
      corps = `
        <div class="sep">Situation</div>
        <div class="row"><span>Coût total demandé</span><b>${k(dem)}</b></div>
        <div class="row"><span>Coût total alloué</span><b>${k(all)}</b></div>
        ${av ? `<div class="row"><span>dont part 2026</span><span>${k(av)}</span></div>` : ""}
        <div class="row"><span>Build 2027</span><b>${k(b27)}</b></div>
        <div class="row"><span>Report 2028</span><b class="${rep > 0.5 ? "rep" : ""}">${rep > 0.5 ? k(rep) : "—"}</b></div>
        <div class="row"><span>Démarrage · durée</span><span>${qLabel(start(i))}${estDatee(i) || i.reliquat ? "" : " (souhaité)"} · ${dur(i)} T${etale(i) ? " (étalé)" : ""}</span></div>
        <div class="sep">Composition 2027 (au prorata de la demande)</div>
        <div class="row"><span>Interne</span><span><b>${k(cp.int)}</b> ≈ ${Math.round(cp.int * 1000 / tj)} j/h</span></div>
        <div class="row"><span>Externe</span><span><b>${k(cp.ext)}</b></span></div>
        <div class="row"><span>Accompagnement ${P().accompagnementPct} %</span><span><b>${k(cp.acc)}</b> ≈ ${Math.round(cp.acc * 1000 / tj)} j/h</span></div>
        <div class="sep">Run</div>
        <div class="row"><span>Run annuel</span><span><b>${k(i.all.run)}</b>/an · ${i.runNature}</span></div>
        <div class="row"><span>Début du run</span><span>${qLabel(runStart(i))} (${i.runDebut === "demarrage" ? "dès le démarrage" : "à la livraison"})</span></div>
        <div class="row"><span>Run 2027</span><b>${k(run27(i))}</b></div>
        <div class="sep">Phasage du build</div>
        <table class="ph"><tr><th>Trimestre</th><th>Build</th><th>ETP interne</th></tr>
          ${qs.map((q) => `<tr><td>${qLabel(q)}</td><td>${k(ph[q])}</td><td>${q >= 0 && q < NB_Q ? fmt1(etpQ(i, q)) : "—"}</td></tr>`).join("")}</table>
        <div class="sep">Charge transverse 2027 (imputée en structure)</div>
        ${trv.map((t) => { const j = [0,1,2,3].reduce((s, q) => s + etpTransverseQ(i, q, t), 0) * P().joursEtpAn / 4; return `<div class="row"><span>${esc(t.nom)} (${i.transPct ?? t.pct} %)</span><span>≈ ${Math.round(j)} j/h</span></div>`; }).join("")}
        <div class="row"><span>% transverse de l'initiative</span><span><input type="number" id="f-tp" value="${i.transPct ?? ""}" placeholder="global" style="width:70px" ${dis}> %</span></div>
        ${i.lots ? `<div class="sep">Lots (contenu)</div>${i.lots.map((l) => `<div class="row"><span>${l.id}</span><span>${k(l.budget)} · fin ${qLabel(l.fin)}</span></div>`).join("")}` : ""}
        ${alertesCadreContenu().filter((a) => a.id === id).map((a) => `<div class="callout small">⚠ ${esc(a.msg)}</div>`).join("")}`;
    } else {
      corps = `${lecture}
        <div class="sep">Situation</div>
        <div class="row"><span>Coût total demandé</span><b>${k(dem)}</b></div>
        <div class="row"><span>Coût total alloué</span><b>${k(all)}</b></div>
        <div class="row"><span>Build 2027</span><b>${k(b27)}</b></div>
        <div class="row"><span>Report 2028</span><b class="rep">${rep > 0.5 ? k(rep) : "—"}</b></div>
        <div class="box" style="margin-top:14px">
          <h3>✂ Réduire le périmètre</h3>
          <div class="small">Arbitrage sur le coût global du projet. Imputé d'abord sur le report 2028, puis sur le build 2027.</div>
          <div class="inp"><span>Nouveau coût total</span><input type="number" id="nt" value="${Math.round(all)}" ${dis}> <span>K€</span></div>
          <div id="impact"></div>
          <div class="sep">Motif (obligatoire)</div>
          <textarea id="motif" style="width:100%;min-height:52px" placeholder="Ex. reprise des historiques abandonnée" ${dis}></textarea>
          <div style="display:flex;gap:8px;margin-top:10px"><button id="acter" disabled>Acter la réduction</button><button class="ghost" id="annuler">Annuler</button></div>
          <div class="small muted" style="margin-top:8px">Appliquée directement à la version courante et tracée dans l'historique avec son motif.</div>
        </div>`;
    }
    side.innerHTML = `<div style="display:flex;justify-content:space-between"><span class="muted small">${i.id} · ${esc(p.nom)} · ${i.prio ? PRIO_LABEL[i.prio] : "non triée"}${i.reliquat ? " · reliquat" : ""}</span><a href="#" id="f-close">✕</a></div>
      <h2 style="margin:4px 0 0">${esc(i.titre)}</h2>
      <div class="tabs">${T("arbitrer", "Arbitrer")}${T("detail", "🔍 Détail")}${T("reduire", "✂ Réduire")}</div>${corps}`;
    side.classList.add("on"); voile.classList.add("on");
    side.querySelector("#f-close").onclick = (e) => { e.preventDefault(); closeFiche(); };
    side.querySelectorAll("[data-tab]").forEach((a) => a.onclick = () => openFiche(id, a.dataset.tab, onChange));
    side.querySelectorAll(".go-edit").forEach((a) => a.onclick = (e) => { e.preventDefault(); setEdition(true); });
    if (!ed) return;
    if (tab === "arbitrer") {
      side.querySelector("#f-prio").onchange = (e) => { setField(id, "prio", e.target.value || null, "fiche"); refresh(); };
      const fs = side.querySelector("#f-start");
      if (fs) fs.onchange = (e) => { setField(id, "demarrage", e.target.value === "" ? null : Number(e.target.value), "fiche"); refresh(); };
      side.querySelector("#f-dur").onchange = (e) => { setField(id, "part27", null, "fiche"); setField(id, "duree", Number(e.target.value), "fiche"); refresh(); };
      side.querySelector("#f-b27").onchange = (e) => { const nom = nominal27(i); const v = Math.min(Number(e.target.value), nom); setField(id, "part27", Math.abs(v - nom) < 0.5 ? null : v, "fiche"); refresh(); };
      side.querySelector("#f-savenote").onclick = () => { setNote(id, side.querySelector("#f-note").value.trim(), "fiche"); refresh(); };
    } else if (tab === "detail") {
      side.querySelector("#f-tp").onchange = (e) => { setField(id, "transPct", e.target.value === "" ? undefined : Number(e.target.value), "fiche"); refresh(); };
    } else {
      const nt = side.querySelector("#nt"), motif = side.querySelector("#motif"), btn = side.querySelector("#acter");
      const maj = () => {
        const n = Number(nt.value), red = all - n;
        const newRep = Math.max(0, rep - Math.max(0, red));
        const newB27 = red > rep ? Math.max(0, b27 - (red - rep)) : b27;
        side.querySelector("#impact").innerHTML = `<table class="imp"><tr><th>Impact</th><th>Avant</th><th>Après</th><th>Δ</th></tr>
          <tr><td>Coût total</td><td>${fmt1(all)}</td><td><b>${fmt1(n)}</b></td><td class="${red > 0 ? "ko" : ""}">${red > 0 ? "−" + fmt1(red) : "0"}</td></tr>
          <tr><td>Report 2028 <span class="jh">(imputé en premier)</span></td><td>${fmt1(rep)}</td><td><b>${fmt1(newRep)}</b></td><td class="${rep - newRep > 0 ? "ko" : "muted"}">${rep - newRep > 0 ? "−" + fmt1(rep - newRep) : "0"}</td></tr>
          <tr><td>Build 2027</td><td>${fmt1(b27)}</td><td><b>${fmt1(newB27)}</b></td><td class="${b27 - newB27 > 0 ? "ko" : "muted"}">${b27 - newB27 > 0 ? "−" + fmt1(b27 - newB27) : "0"}</td></tr></table>
          ${n > all ? '<div class="ko small">Une hausse du coût total n\'est pas une réduction : passez par une nouvelle demande.</div>' : ""}`;
        btn.disabled = !(n < all && n >= av && motif.value.trim());
      };
      nt.oninput = maj; motif.oninput = maj; maj();
      btn.onclick = () => { reduire(id, Number(nt.value), motif.value.trim()); closeFiche(); if (onChange) onChange(); };
      side.querySelector("#annuler").onclick = closeFiche;
    }
  }

  // Tri générique d'un tableau statique (clic sur un en-tête ; lignes .fixed exclues)
  function makeSortable(table) {
    if (!table) return;
    const ths = table.querySelectorAll("tr:first-child th");
    const num = (t) => { const x = t.replace(/\s/g, "").replace(/[^0-9,.\-]/g, "").replace(",", "."); return x === "" || x === "-" ? null : parseFloat(x); };
    ths.forEach((th, col) => {
      if (th.classList.contains("nosort")) return;
      th.onclick = () => {
        const dir = th.dataset.dir === "1" ? -1 : 1;
        ths.forEach(h => { delete h.dataset.dir; h.textContent = h.textContent.replace(/ [▲▼]$/, ""); });
        th.dataset.dir = dir === 1 ? "1" : "-1"; th.textContent += dir === 1 ? " ▲" : " ▼";
        const rows = [...table.querySelectorAll("tr")].slice(1);
        const fixed = rows.filter(r => r.classList.contains("fixed")), mov = rows.filter(r => !r.classList.contains("fixed"));
        mov.sort((a, b) => {
          const x = a.children[col] ? a.children[col].textContent.trim() : "", y = b.children[col] ? b.children[col].textContent.trim() : "";
          const nx = num(x), ny = num(y);
          if (nx != null && ny != null) return (nx - ny) * dir;
          return x.localeCompare(y, "fr") * dir;
        });
        const tb = rows.length ? rows[0].parentNode : table;
        mov.concat(fixed).forEach(r => tb.appendChild(r));
      };
    });
  }

  // ---------- Infobulles au survol (graphiques, blocs) ----------
  function tipEl() {
    let t = document.getElementById("tip");
    if (!t) { t = document.createElement("div"); t.id = "tip"; t.className = "tip"; document.body.append(t); }
    return t;
  }
  function bindTips(root) {
    (root || document).querySelectorAll("[data-tip]").forEach((el) => {
      el.addEventListener("mouseenter", () => { const t = tipEl(); t.innerHTML = el.getAttribute("data-tip"); t.style.display = "block"; });
      el.addEventListener("mousemove", (e) => {
        const t = tipEl(), w = t.offsetWidth, h = t.offsetHeight;
        let x = e.clientX + 14, y = e.clientY + 14;
        if (x + w > innerWidth - 8) x = e.clientX - w - 14;
        if (y + h > innerHeight - 8) y = e.clientY - h - 14;
        t.style.left = x + "px"; t.style.top = y + "px";
      });
      el.addEventListener("mouseleave", () => { tipEl().style.display = "none"; });
    });
  }
  // Contenu d'infobulle : titre + lignes [libellé, valeur] + liste optionnelle
  function tipHtml(titre, lignes, liste, listeTitre) {
    return esc(`<b>${titre}</b>` + lignes.map(([l, v, cls]) => `<div class="tr"><span>${l}</span><b class="${cls || ""}">${v}</b></div>`).join("") +
      (liste && liste.length ? `<div class="tl">${listeTitre || ""}</div>` + liste.map((x) => `<div class="tr"><span>${x[0]}</span><span>${x[1]}</span></div>`).join("") : ""));
  }
  function tipInitiative(i) {
    const ko = depsKo(i), rep = report(i);
    return tipHtml(`${i.id} · ${esc(i.titre)}`, [
      ["Portefeuille · priorité", `${esc(ptf(i.ptf).nom)} · ${i.prio ? PRIO_LABEL[i.prio] : "non triée"}`],
      ["Période", `${qLabel(start(i))} → ${qLabel(fin(i))} (${dur(i)} T${etale(i) ? ", étalé" : ""})${estDatee(i) || i.reliquat ? "" : " · souhaité"}`],
      ["Build 2027", fmt(build27(i))], ["Total 2027 (run compris)", fmt(budgetN(i))],
      ["Coût total", fmt(allTotal(i)) + (allTotal(i) < demTotal(i) - 0.5 ? ` (demandé ${fmt(demTotal(i))})` : "")],
      ["Report 2028", rep > 0.5 ? fmt(rep) : "—", rep > 0.5 ? "rep" : ""],
      ["Charge interne 2027", Math.round([0,1,2,3].reduce((s, q) => s + etpQ(i, q), 0) * P().joursEtpAn / 4) + " j/h"]
    ].concat(ko.length ? [["Dépendance non tenue", "⛓ " + ko.join(", "), "ko"]] : [])
     .concat(i.note ? [["Annotation", esc(i.note)]] : []));
  }

  window.Cadre = {
    state: () => state, save, reset, PRIOS, PRIO_LABEL, PRIO_RANK, NB_Q, CHAMPS,
    init, inits, baseInit, setField, setNote, setParam, setPtf, edition, setEdition,
    prendreSnapshot, restaurer, acterSnapshot, ecartSnapshot, modifsDepuis, modifieDepuisSnapshot, dernierSnapshot,
    ptf, tjOf, start, fin, dur, estDatee, runStart, actif, parQ, budgetN, budgetNplus1, coutComplet,
    demTotal, allTotal, ratios, phase, buildQ, build27, nominal27, avant, report, etale, run27, compo27, reduire,
    etpQ, etpTransverseQ, synthese, chargePtf, capacite, depsKo, alertesCadreContenu,
    qLabel, fmt, fmt1, esc, renderShell, bandeau, makeSortable, openFiche, closeFiche, bindTips, tipHtml, tipInitiative
  };
})();
