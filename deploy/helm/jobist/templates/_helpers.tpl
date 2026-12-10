{{/* Name of the release's resources: "jobist" for a release named jobist, else <release>-jobist. */}}
{{- define "jobist.fullname" -}}
{{- if contains .Chart.Name .Release.Name -}}
{{- .Release.Name | trunc 63 | trimSuffix "-" -}}
{{- else -}}
{{- printf "%s-%s" .Release.Name .Chart.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}
{{- end -}}

{{- define "jobist.labels" -}}
helm.sh/chart: {{ printf "%s-%s" .Chart.Name .Chart.Version | replace "+" "_" }}
app.kubernetes.io/part-of: jobist
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
app.kubernetes.io/managed-by: {{ .Release.Service }}
{{- end -}}

{{/* Labels selecting one component: include with (dict "ctx" . "component" "api"). */}}
{{- define "jobist.selectorLabels" -}}
app.kubernetes.io/name: jobist
app.kubernetes.io/instance: {{ .ctx.Release.Name }}
app.kubernetes.io/component: {{ .component }}
{{- end -}}

{{- define "jobist.image" -}}
{{- printf "%s/jobist-%s:%s" .ctx.Values.image.registry .name (.ctx.Values.image.tag | default .ctx.Chart.AppVersion) -}}
{{- end -}}

{{- define "jobist.secretName" -}}
{{- .Values.secrets.existingSecret | default (printf "%s-secrets" (include "jobist.fullname" .)) -}}
{{- end -}}

{{- define "jobist.postgresHost" -}}
{{- printf "%s-postgresql" (include "jobist.fullname" .) -}}
{{- end -}}

{{/*
A secret value: the one given in values, else the one already in the release's Secret (kept on upgrades), else a new
random one. include with (dict "ctx" . "key" "PRELOGIN_SECRET" "value" .Values.secrets.preloginSecret).
*/}}
{{- define "jobist.secretValue" -}}
{{- $existing := lookup "v1" "Secret" .ctx.Release.Namespace (printf "%s-secrets" (include "jobist.fullname" .ctx)) -}}
{{- if .value -}}
{{- .value -}}
{{- else if and $existing (index $existing.data .key) -}}
{{- index $existing.data .key | b64dec -}}
{{- else -}}
{{- randAlphaNum 48 -}}
{{- end -}}
{{- end -}}

{{/* Restricted security context of every container: no root, no privileges, read-only root filesystem. */}}
{{- define "jobist.containerSecurityContext" -}}
allowPrivilegeEscalation: false
readOnlyRootFilesystem: true
capabilities:
  drop: ["ALL"]
{{- end -}}
