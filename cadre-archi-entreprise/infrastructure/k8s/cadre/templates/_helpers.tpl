{{/* Briques déployées (JSON) : front, api, rendu, + mcp si actif. */}}
{{- define "cadre.briques" -}}
{{- $b := list "front" "api" "rendu" -}}
{{- if .Values.mcp.actif }}{{ $b = append $b "mcp" }}{{ end -}}
{{- toJson $b -}}
{{- end -}}

{{/* Étiquettes communes à tous les objets. */}}
{{- define "cadre.etiquettes" -}}
app.kubernetes.io/name: cadre
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | quote }}
{{- with .Values.version }}
app.kubernetes.io/version: {{ . | quote }}
{{- end }}
{{- with .Values.client.code }}
cadre.fr/client: {{ . | quote }}
{{- end }}
{{- end -}}

{{/* Composant d'un pod : la brique en `separee`, « cadre » en `groupee`. Entrée : dict "ctx" "brique". */}}
{{- define "cadre.composant" -}}
{{- if eq .ctx.Values.topologie "groupee" }}cadre{{ else }}{{ .brique }}{{ end -}}
{{- end -}}

{{/* Sélecteur d'un pod. Entrée : dict "ctx" "brique". */}}
{{- define "cadre.selecteur" -}}
app.kubernetes.io/name: cadre
app.kubernetes.io/instance: {{ .ctx.Release.Name }}
app.kubernetes.io/component: {{ include "cadre.composant" . }}
{{- end -}}

{{/* Nom du Deployment hébergeant une brique. */}}
{{- define "cadre.deployment" -}}
{{- if eq .ctx.Values.topologie "groupee" }}cadre{{ else }}{{ .brique }}{{ end -}}
{{- end -}}

{{/* Adresses internes selon la topologie (localhost dans un même pod). */}}
{{- define "cadre.urlApi" -}}
{{- if eq .Values.topologie "groupee" }}http://localhost:4000{{ else }}http://api:4000{{ end -}}
{{- end -}}
{{- define "cadre.urlRendu" -}}
{{- if eq .Values.topologie "groupee" }}http://localhost:8000{{ else }}http://rendu:8000{{ end -}}
{{- end -}}

{{- define "cadre.nomSecret" -}}
{{- .Values.secretExistant | default "cadre-secrets" -}}
{{- end -}}

{{- define "cadre.image" -}}
{{- printf "%s/cadre-%s:%s" .ctx.Values.registre .brique (required "values.version (tag des images) est obligatoire" .ctx.Values.version) -}}
{{- end -}}

{{/* Réplicas : 0 si le client est arrêté. Entrée : dict "ctx" "n". */}}
{{- define "cadre.replicas" -}}
{{- if .ctx.Values.arrete }}0{{ else }}{{ .n }}{{ end -}}
{{- end -}}

{{/* Données propres à chaque brique : port, utilisateur, sonde. */}}
{{- define "cadre.port" -}}
{{- get (dict "front" 3000 "api" 4000 "rendu" 8000 "mcp" 4100) .brique -}}
{{- end -}}
{{- define "cadre.sonde" -}}
{{- if eq .brique "front" }}/{{ else }}/sante{{ end -}}
{{- end -}}

{{/* Conteneur d'une brique. Entrée : dict "ctx" "brique". */}}
{{- define "cadre.conteneur" -}}
{{- $b := .brique -}}
{{- $v := .ctx.Values -}}
{{- $port := include "cadre.port" . | int -}}
{{- $chemin := include "cadre.sonde" . -}}
- name: {{ $b }}
  image: {{ include "cadre.image" . | quote }}
  imagePullPolicy: {{ $v.imagePullPolicy }}
  ports:
    - name: {{ $b }}
      containerPort: {{ $port }}
  envFrom:
    - configMapRef:
        name: {{ $b }}-config
  {{- with (get $v.secretsEnv $b) }}
  env:
    {{- range . }}
    - name: {{ . }}
      valueFrom:
        secretKeyRef:
          name: {{ include "cadre.nomSecret" $.ctx }}
          key: {{ . }}
    {{- end }}
  {{- end }}
  resources:
    {{- toYaml (get $v $b).resources | nindent 4 }}
  securityContext:
    runAsNonRoot: true
    runAsUser: {{ if eq $b "rendu" }}{{ $v.securite.uidRendu }}{{ else }}{{ $v.securite.uidNode }}{{ end }}
    readOnlyRootFilesystem: true
    allowPrivilegeEscalation: false
    capabilities:
      drop: ["ALL"]
    seccompProfile:
      type: RuntimeDefault
  volumeMounts:
    - { name: tmp, mountPath: /tmp }
    {{- if eq $b "api" }}
    - { name: referentiel, mountPath: /data/referentiel }
    - { name: preparation, mountPath: /data/preparation }
    - { name: traces, mountPath: /data/traces }
    - { name: conversations, mountPath: /data/conversations }
    {{- else if eq $b "mcp" }}
    - { name: referentiel, mountPath: /data/referentiel, readOnly: true }
    {{- else if and (eq $b "rendu") $v.gabarits.actif }}
    - { name: gabarits, mountPath: /gabarits, readOnly: true }
    {{- end }}
  readinessProbe:
    httpGet: { path: {{ $chemin }}, port: {{ $b }} }
    periodSeconds: 10
    timeoutSeconds: 3
    failureThreshold: 3
  livenessProbe:
    httpGet: { path: {{ $chemin }}, port: {{ $b }} }
    periodSeconds: 30
    timeoutSeconds: 3
    failureThreshold: 3
  startupProbe:
    httpGet: { path: {{ $chemin }}, port: {{ $b }} }
    periodSeconds: 5
    timeoutSeconds: 3
    failureThreshold: 36
{{- end -}}

{{/* Spécification d'un pod hébergeant les briques de `briques` (liste). Entrée : dict "ctx" "briques". */}}
{{- define "cadre.podSpec" -}}
{{- $ctx := .ctx -}}
{{- $v := $ctx.Values -}}
{{- $api := has "api" .briques -}}
{{- $mcp := has "mcp" .briques -}}
{{- $rendu := has "rendu" .briques -}}
automountServiceAccountToken: false
enableServiceLinks: false
securityContext:
  runAsNonRoot: true
  fsGroup: {{ $v.securite.fsGroup }}
  seccompProfile:
    type: RuntimeDefault
{{- with $v.imagePullSecrets }}
imagePullSecrets:
  {{- toYaml . | nindent 2 }}
{{- end }}
{{- if and $mcp (not $api) }}
{{/* MCP seul : même nœud que l'API (le PVC du référentiel est ReadWriteOnce). */}}
affinity:
  podAffinity:
    requiredDuringSchedulingIgnoredDuringExecution:
      - topologyKey: kubernetes.io/hostname
        labelSelector:
          matchLabels:
            app.kubernetes.io/name: cadre
            app.kubernetes.io/instance: {{ $ctx.Release.Name }}
            app.kubernetes.io/component: api
{{- end }}
{{- if and $api $v.seeds.actif }}
initContainers:
  - name: seeds
    image: {{ include "cadre.image" (dict "ctx" $ctx "brique" "api") | quote }}
    imagePullPolicy: {{ $v.imagePullPolicy }}
    command: ["sh", "/seeds/appliquer.sh", "/seeds/referentiel", "/data/referentiel"]
    env:
      - { name: CADRE_SEEDS, value: "1" }
    resources:
      requests: { cpu: 50m, memory: 64Mi }
      limits: { cpu: 250m, memory: 128Mi }
    securityContext:
      runAsNonRoot: true
      runAsUser: {{ $v.securite.uidNode }}
      readOnlyRootFilesystem: true
      allowPrivilegeEscalation: false
      capabilities:
        drop: ["ALL"]
      seccompProfile:
        type: RuntimeDefault
    volumeMounts:
      - { name: seeds, mountPath: /seeds, readOnly: true }
      - { name: referentiel, mountPath: /data/referentiel }
{{- end }}
containers:
  {{- range .briques }}
  {{- include "cadre.conteneur" (dict "ctx" $ctx "brique" .) | nindent 2 }}
  {{- end }}
volumes:
  - name: tmp
    emptyDir: {}
  {{- if or $api $mcp }}
  - name: referentiel
    persistentVolumeClaim: { claimName: referentiel }
  {{- end }}
  {{- if $api }}
  {{- range list "preparation" "traces" "conversations" }}
  - name: {{ . }}
    persistentVolumeClaim: { claimName: {{ . }} }
  {{- end }}
  {{- if $v.seeds.actif }}
  - name: seeds
    persistentVolumeClaim:
      claimName: {{ required "seeds.claimExistant est obligatoire quand seeds.actif" $v.seeds.claimExistant }}
      readOnly: true
  {{- end }}
  {{- end }}
  {{- if and $rendu $v.gabarits.actif }}
  - name: gabarits
    persistentVolumeClaim:
      claimName: {{ required "gabarits.claimExistant est obligatoire quand gabarits.actif" $v.gabarits.claimExistant }}
      readOnly: true
  {{- end }}
{{- end -}}

{{/* Contenu à hacher pour relancer les pods quand leur ConfigMap change. Entrée : dict "ctx" "brique" (ou "toutes"). */}}
{{- define "cadre.configAHash" -}}
{{- if eq .brique "toutes" -}}
{{- toJson .ctx.Values.config -}}
{{- else -}}
{{- toJson (get .ctx.Values.config .brique) -}}
{{- end -}}
{{- end -}}
