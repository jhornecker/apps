#!/usr/bin/env bash
# Essai d'isolation réseau entre deux clients sur un VRAI cluster (les NetworkPolicies doivent être appliquées par le CNI :
# k3d/k3s, Calico, Cilium… ; le Kubernetes de Docker Desktop les IGNORE et l'essai le signale).
#
#   ./k8s/essai-isolation.sh <code-client-A> <code-client-B>     ex. ./k8s/essai-isolation.sh acme beta
#
# Une sonde busybox est lancée dans le namespace de A avec les étiquettes de SON API (elle hérite donc des règles de l'API
# de A), puis tente de joindre : son propre rendu (doit passer), l'API et le front de B (doivent échouer), l'adresse de
# métadonnées cloud et le réseau privé (doivent échouer). La sonde est supprimée à la fin.
set -uo pipefail
[ $# -eq 2 ] || { echo "Usage : $0 <code-client-A> <code-client-B>" >&2; exit 2; }
A="cadre-$1"; B="cadre-$2"; SONDE="sonde-isolation"
for ns in "$A" "$B"; do kubectl get ns "$ns" >/dev/null 2>&1 || { echo "Namespace $ns absent : client pas déployé ?" >&2; exit 2; }; done

kubectl -n "$A" delete pod "$SONDE" --ignore-not-found --wait >/dev/null
kubectl -n "$A" run "$SONDE" --image=busybox:1.36 --restart=Never \
  --labels="app.kubernetes.io/name=cadre,app.kubernetes.io/instance=$A,app.kubernetes.io/component=api" \
  --overrides='{"spec":{"securityContext":{"runAsNonRoot":true,"runAsUser":65534,"seccompProfile":{"type":"RuntimeDefault"}},"containers":[{"name":"sonde","image":"busybox:1.36","command":["sleep","300"],"securityContext":{"allowPrivilegeEscalation":false,"readOnlyRootFilesystem":true,"capabilities":{"drop":["ALL"]}}}]}}' >/dev/null
trap 'kubectl -n "$A" delete pod "$SONDE" --ignore-not-found --wait=false >/dev/null' EXIT
kubectl -n "$A" wait --for=condition=Ready "pod/$SONDE" --timeout=90s >/dev/null || { echo "La sonde ne démarre pas." >&2; exit 2; }

echec=0
essai() {   # essai <attendu: passe|bloque> <libellé> <hôte> <port>
  local attendu="$1" libelle="$2" hote="$3" port="$4" obtenu
  if kubectl -n "$A" exec "$SONDE" -- nc -z -w 3 "$hote" "$port" >/dev/null 2>&1; then obtenu=passe; else obtenu=bloque; fi
  if [ "$obtenu" = "$attendu" ]; then echo "  OK      $libelle : $obtenu"; else echo "  ÉCHEC   $libelle : $obtenu (attendu : $attendu)"; echec=1; fi
}

echo "Depuis l'API de $A :"
essai passe  "son propre rendu (rendu.$A:8000)"        "rendu.$A.svc.cluster.local" 8000
essai bloque "l'API de l'autre client (api.$B:4000)"    "api.$B.svc.cluster.local" 4000
essai bloque "le front de l'autre client (front.$B:3000)" "front.$B.svc.cluster.local" 3000
essai bloque "métadonnées cloud (169.254.169.254:80)"   169.254.169.254 80
essai bloque "réseau privé (10.0.0.1:443)"              10.0.0.1 443

if [ $echec -ne 0 ]; then
  echo "Isolation NON conforme. Si TOUT passe, le CNI n'applique pas les NetworkPolicies (cas de Docker Desktop)." >&2
  exit 1
fi
echo "Isolation conforme."
