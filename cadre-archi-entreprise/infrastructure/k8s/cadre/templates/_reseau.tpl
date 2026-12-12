{{/* Fragments de règles NetworkPolicy (listes d'éléments `egress` / `ingress`). */}}

{{/* Sortie DNS. */}}
{{- define "cadre.regleDns" -}}
- to:
    - namespaceSelector:
        {{- toYaml .Values.reseau.dns.namespaceSelector | nindent 8 }}
      {{- with .Values.reseau.dns.podSelector }}
      podSelector:
        {{- toYaml . | nindent 8 }}
      {{- end }}
  ports:
    - { protocol: UDP, port: {{ .Values.reseau.dns.port }} }
    - { protocol: TCP, port: {{ .Values.reseau.dns.port }} }
{{- end }}

{{/* Sortie HTTPS 443 vers l'extérieur du cluster (réseaux privés exclus par défaut). */}}
{{- define "cadre.regleHttps" -}}
- to:
    {{- if .Values.reseau.https.destinations }}
    {{- range .Values.reseau.https.destinations }}
    - ipBlock:
        cidr: {{ . }}
    {{- end }}
    {{- else }}
    - ipBlock:
        cidr: {{ .Values.reseau.https.cidr }}
        {{- with .Values.reseau.https.except }}
        except:
          {{- toYaml . | nindent 10 }}
        {{- end }}
    {{- end }}
  ports:
    - { protocol: TCP, port: 443 }
{{- end }}

{{/* Sortie SMTP de l'API. */}}
{{- define "cadre.regleSmtp" -}}
- to:
    - ipBlock:
        cidr: 0.0.0.0/0
        {{- with .Values.reseau.https.except }}
        except:
          {{- toYaml . | nindent 10 }}
        {{- end }}
  ports:
    - { protocol: TCP, port: {{ .Values.reseau.smtp.port }} }
{{- end }}

{{/* Sortie vers un composant du chart. Entrée : dict "ctx" "composant" "port". */}}
{{- define "cadre.versPod" -}}
- to:
    - podSelector:
        matchLabels:
          app.kubernetes.io/name: cadre
          app.kubernetes.io/instance: {{ .ctx.Release.Name }}
          app.kubernetes.io/component: {{ .composant }}
  ports:
    - { protocol: TCP, port: {{ .port }} }
{{- end }}

{{/* Entrée depuis des composants du chart. Entrée : dict "ctx" "composants" "port". */}}
{{- define "cadre.depuisPod" -}}
- from:
    {{- range .composants }}
    - podSelector:
        matchLabels:
          app.kubernetes.io/name: cadre
          app.kubernetes.io/instance: {{ $.ctx.Release.Name }}
          app.kubernetes.io/component: {{ . }}
    {{- end }}
  ports:
    - { protocol: TCP, port: {{ .port }} }
{{- end }}

{{/* Entrée depuis le contrôleur d'ingress. Entrée : dict "ctx" "ports" (liste). */}}
{{- define "cadre.depuisControleur" -}}
{{- $c := .ctx.Values.reseau.controleurIngress -}}
- from:
    - namespaceSelector:
        {{- toYaml $c.namespaceSelector | nindent 8 }}
      {{- with $c.podSelector }}
      podSelector:
        {{- toYaml . | nindent 8 }}
      {{- end }}
  ports:
    {{- range .ports }}
    - { protocol: TCP, port: {{ . }} }
    {{- end }}
{{- end }}

{{/* Sorties communes d'un pod qui appelle l'extérieur. */}}
{{- define "cadre.sortiesApi" -}}
{{- if .Values.reseau.smtp.actif }}
{{ include "cadre.regleSmtp" . }}
{{- end }}
{{- with .Values.reseau.sortiesApiSupplementaires }}
{{ toYaml . }}
{{- end }}
{{- end }}
