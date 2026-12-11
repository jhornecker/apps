/**
 * Feuille de style du hub, servie à `/hub.css` (CSP `default-src 'self'` : aucun style ni script en ligne).
 * Reprend le CSS des maquettes validées (`s.css`), avec en classes ce que les maquettes posaient en `style=""`.
 */
export const CSS = `
:root{--fond:#f7f8fa;--surface:#fff;--douce:#eef1fb;--texte:#1d2433;--sec:#5b6475;--acc:#2f5bea;--bord:#e3e6ec;--bordc:#7d8798;--ok:#1f9d55;--att:#e08a00;--ko:#c93c3c;--gris:#8a93a3;--ent:#eef1f7;--zebre:#fafbfd;--marine:#10233f;--police:'Inter',system-ui,-apple-system,'Segoe UI',sans-serif;--mono:ui-monospace,'SF Mono',Consolas,monospace}
*{box-sizing:border-box}
html,body{margin:0;min-height:100vh;background:var(--fond);color:var(--texte);font-family:var(--police);font-size:14px;line-height:1.4}
body{position:relative}
a{color:var(--acc)}
.maq{background:#fdebc8;color:#6b4a00;padding:8px 24px;font-size:13px;height:34px;border-bottom:1px solid #f3d792}
.top{height:52px;background:var(--marine);color:#fff;display:flex;align-items:center;padding:0 24px;gap:14px}
.top b{font-size:17px}.top .sep{opacity:.4}.top a{color:#fff;text-decoration:none}.top .op{margin-left:auto;font-size:13px;opacity:.9}
.top form{margin:0}.top .quitter{background:none;border:1px solid rgb(255 255 255/35%);color:#fff;border-radius:6px;padding:4px 10px;font:600 12px var(--police);cursor:pointer}
.page{padding:20px 40px;position:relative}
.page.dense{padding:12px 40px 80px}
h1{font-size:24px;margin:0 0 4px}h2{font-size:15px;margin:0}.sec{color:var(--sec)}.mono{font-family:var(--mono);font-size:12.5px}
.petit{font-size:12px}
.btn{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--bordc);background:#fff;border-radius:6px;padding:8px 14px;font:600 13.5px var(--police);color:var(--texte);cursor:pointer;text-decoration:none}
.btn.p{background:var(--acc);border-color:var(--acc);color:#fff}.btn.d{border-color:var(--ko);color:var(--ko)}.btn.dp{background:var(--ko);border-color:var(--ko);color:#fff}
.btn.off{background:#eceef2;border-color:#d3d7df;color:#9099a8}
.btn.petit-btn{padding:4px 10px;font-size:12px}
.card{background:#fff;border:1px solid var(--bord);border-radius:10px;box-shadow:0 1px 2px rgb(16 24 40/6%)}
.card.rogne{overflow:hidden}
.card.p{padding:16px 18px}
.pill{display:inline-flex;align-items:center;gap:6px;border-radius:99px;padding:2px 10px;font-size:12.5px;font-weight:600;text-decoration:none}
.pill.ok{background:#dcf3e6;color:#126b39}.pill.ko{background:#f8dddd;color:#9a2525}.pill.ar{background:#e9ebf0;color:#4b5465}.pill.att{background:#fdebc8;color:#7a4b00}
.pill.filtre{border:1px solid #cfd3db}.pill.sel{background:var(--acc);color:#fff;border:0}
.dot{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--ok)}.dot.ko{background:var(--ko)}.dot.ar{background:var(--gris)}.dot.att{background:var(--att)}
table{border-collapse:collapse;width:100%}th{background:var(--ent);text-align:left;font-size:11.5px;letter-spacing:.04em;text-transform:uppercase;color:var(--sec);padding:10px 12px;border-bottom:2px solid #c5ccd9}
td{padding:11px 12px;border-bottom:1px solid var(--bord);vertical-align:middle}tr:nth-child(even) td{background:var(--zebre)}
a.nom{color:inherit;text-decoration:none}a.nom:hover{text-decoration:underline}
.in{border:1px solid var(--bordc);border-radius:6px;padding:7px 10px;background:#fff;min-height:34px;display:flex;align-items:center;width:100%;font:inherit;color:inherit}
input.in,select.in{display:block}
label,.lib{display:block;font-size:12.5px;font-weight:600;margin:0 0 4px}.hint{font-size:12px;color:var(--sec);margin-top:3px}
.chip{display:inline-flex;gap:6px;align-items:center;background:var(--douce);border:1px solid #cfd7f5;border-radius:99px;padding:2px 10px;font:inherit;font-size:12.5px;margin-right:6px;color:inherit}
button.chip{cursor:pointer}
.chip.ko{background:#f8dddd;border-color:#e3a3a3}
.tabs{display:flex;gap:4px;border-bottom:1px solid var(--bord);margin:14px 0 16px}.tab{padding:9px 16px;font-weight:600;color:var(--sec);border-bottom:3px solid transparent;text-decoration:none}.tab.a{color:var(--acc);border-color:var(--acc)}
/* liste */
.entete{display:flex;align-items:center;justify-content:space-between}
.filtres{display:flex;gap:10px;align-items:center;margin:18px 0 12px}
.bandeau-erreur{margin-top:16px;padding:12px 16px;border-color:#f0b4b4;background:#fdf1f1}.bandeau-erreur b{color:#9a2525}
.bandeau-info{margin-top:0;margin-bottom:14px;padding:10px 16px;border-color:#cfd7f5;background:var(--douce)}
.legende{margin-top:14px;font-size:12.5px;color:var(--sec)}
/* fiche */
.fil{font-size:13px;margin-bottom:6px;color:var(--sec)}.fil a{color:inherit;text-decoration:none}
.fiche-tete{display:flex;align-items:center;gap:14px}.fiche-tete h1{margin:0}.fiche-url{font-family:var(--mono);font-size:12.5px;color:var(--acc);margin-left:auto;text-decoration:none}
.grille-fiche{display:grid;grid-template-columns:1.25fr 1fr;gap:16px}
.pile{display:grid;gap:16px;align-content:start}
.pile h2{margin-bottom:10px}.pile .carte-version h2,.pile .carte-actions h2{margin-bottom:8px}
.kv{display:grid;grid-template-columns:1fr 1fr;gap:10px 20px}
.carte-version .sec{margin:4px 0 12px}.carte-actions .sec{margin-bottom:12px}
.rangee{display:flex;gap:10px;align-items:center}.rangee form{margin:0}
.danger{margin-top:14px;border-color:#efb3b3}.danger h2{margin-bottom:6px;color:#9a2525}.danger .sec{margin-bottom:10px}
.vers{display:flex;gap:8px;align-items:center}.vers .in{width:200px;min-height:34px}
.journal-intro{margin-bottom:10px}
.col-quand{width:170px}.col-qui{width:230px}.col-action{width:230px}
.pied-journal{display:flex;justify-content:space-between;margin-top:14px;color:var(--sec)}
.vide{padding:24px;text-align:center;color:var(--sec)}
.formulaire-inline{display:flex;gap:10px;align-items:flex-end;margin:12px 0}.formulaire-inline>div{flex:1;max-width:420px}
.formulaire-inline.stretch>div{max-width:none}
.formulaire-inline form{margin:0}
/* formulaire de création */
.g{display:grid;grid-template-columns:1fr 1fr;gap:10px 16px}
.g .col{display:grid;gap:10px;align-content:start}
.c{padding:10px 14px}.c h2{margin-bottom:7px}
.r{display:grid;gap:8px}.r2{grid-template-columns:1fr 1fr}
.g .in{min-height:30px;padding:4px 10px;font-size:13px}.g label,.g .lib{margin-bottom:2px;font-size:12px}.g .hint{font-size:11.5px;margin-top:2px}
.titre-form{display:flex;justify-content:space-between;align-items:baseline}.titre-form h1{font-size:21px}
.opt{position:relative;border:1px solid var(--bordc);border-radius:6px;padding:5px 10px;font-size:12.5px;font-weight:400;display:inline-flex;gap:6px;align-items:center;margin:0 6px 0 0;cursor:pointer}
.opt input{position:absolute;opacity:0;pointer-events:none}
.opt:has(input:checked){border-color:var(--acc);background:var(--douce);font-weight:600}
.opt.coche:has(input:checked)::before{content:'\\2713'}
.opt:has(input:focus-visible){outline:2px solid var(--acc);outline-offset:1px}
.chips form{display:inline;margin:0}
.chips{flex-wrap:wrap;gap:4px}.chips.erreur{border-color:var(--ko)}.chips .ajout{border:0;outline:0;flex:1;min-width:70px;font:inherit;background:transparent;padding:2px}
.chips .btn{margin-left:auto;padding:2px 8px}
.err{color:#a02828;font-size:12px;font-weight:600;margin-top:3px}
.in.erreur{border-color:var(--ko)}
.avert{background:#fff4dc;border:1px solid #e8c577;border-radius:6px;padding:6px 10px;font-size:12px;margin-top:6px;color:#6b4a00}
.n{display:inline-block;width:20px;height:20px;border-radius:50%;background:var(--marine);color:#fff;font-size:11.5px;text-align:center;line-height:20px;margin-right:6px}
.bloc-existante{display:none}#creation:has(input[name=appli][value=existante]:checked) .bloc-auto{display:none}#creation:has(input[name=appli][value=existante]:checked) .bloc-existante{display:block}.choix-appli{margin-bottom:8px}
.carte-entra .kv{margin-bottom:12px}.carte-entra .rangee{margin-top:4px}.carte-entra .hint{margin-top:8px}.btn.off{pointer-events:none}
.info-carte{background:var(--douce)}.info-carte .sec{font-size:12.5px}
.barre{position:fixed;left:0;right:0;bottom:0;height:56px;background:#fff;border-top:1px solid var(--bord);display:flex;align-items:center;justify-content:flex-end;gap:10px;padding:0 40px;z-index:5}
.barre .etat{margin-right:auto;font-size:12.5px;color:var(--sec)}
.barre .cache,.cache{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0;padding:0}
/* suppression */
.voile{position:fixed;inset:0;background:rgba(16,35,63,.55);z-index:10}
.modale{position:fixed;left:50%;margin-left:-280px;top:230px;width:560px;padding:26px 28px;box-shadow:0 8px 24px rgb(16 24 40/30%);z-index:11}
.modale h2{font-size:19px;color:#9a2525;margin-bottom:12px}
.modale .quoi{margin-bottom:10px}
.modale .sauvegarde{background:var(--douce);border-radius:8px;padding:10px 14px;margin-bottom:16px;font-size:13px}.modale .sauvegarde .mono{margin-top:4px}.modale .sauvegarde .sec{font-size:12px;margin-top:2px}
.modale label{font-size:13px}
.modale .in{border-color:var(--acc);min-height:34px;font-size:14px}.modale .in:focus{outline:none}
.modale .actions{display:flex;justify-content:flex-end;gap:10px;margin-top:22px}
.modale form:invalid .btn.dp{background:#eceef2;border-color:#d3d7df;color:#9099a8;pointer-events:none}
.modale .erreur-form{color:#a02828;font-weight:600;margin-bottom:8px}
/* erreurs */
.boite{max-width:560px;margin:80px auto;padding:28px}
.btn.en-cours{position:relative;color:transparent!important}.btn.en-cours::after{content:'';position:absolute;inset:0;margin:auto;width:14px;height:14px;border:2px solid currentColor;border-color:#fff #fff transparent transparent;border-radius:50%;animation:tourne .8s linear infinite}.btn:not(.p).en-cours::after{border-color:var(--acc) var(--acc) transparent transparent}button:disabled{cursor:progress;opacity:.75}@keyframes tourne{to{transform:rotate(360deg)}}
`
