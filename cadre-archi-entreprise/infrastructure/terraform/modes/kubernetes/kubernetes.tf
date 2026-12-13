# Ressources dans le cluster : ingress-nginx, classe de stockage gp3, hub et spawner.
# Les secrets du hub et du spawner sont des Secrets Kubernetes créés par vous (README § 7), jamais par Terraform.

provider "kubernetes" {
  host                   = aws_eks_cluster.cadre.endpoint
  cluster_ca_certificate = base64decode(aws_eks_cluster.cadre.certificate_authority[0].data)
  exec {
    api_version = "client.authentication.k8s.io/v1beta1"
    command     = "aws"
    args        = ["eks", "get-token", "--cluster-name", aws_eks_cluster.cadre.name, "--region", var.region]
  }
}

provider "helm" {
  kubernetes = {
    host                   = aws_eks_cluster.cadre.endpoint
    cluster_ca_certificate = base64decode(aws_eks_cluster.cadre.certificate_authority[0].data)
    exec = {
      api_version = "client.authentication.k8s.io/v1beta1"
      command     = "aws"
      args        = ["eks", "get-token", "--cluster-name", aws_eks_cluster.cadre.name, "--region", var.region]
    }
  }
}

resource "helm_release" "ingress_nginx" {
  name             = "ingress-nginx"
  namespace        = "ingress-nginx"
  create_namespace = true
  repository       = "https://kubernetes.github.io/ingress-nginx"
  chart            = "ingress-nginx"
  version          = "4.12.1"
  values = [yamlencode({
    controller = {
      replicaCount         = 2
      ingressClassResource = { name = "nginx", default = true }
      # TLS terminé par l'ALB : nginx reçoit du HTTP et fait confiance aux en-têtes X-Forwarded-* de l'ALB.
      config = { "use-forwarded-headers" = "true", "ssl-redirect" = "false", "proxy-body-size" = "50m" }
      service = {
        type        = "NodePort"
        nodePorts   = { http = tostring(local.port_noeud) }
        enableHttps = false
      }
      admissionWebhooks = { enabled = true }
    }
  })]
  depends_on = [aws_eks_node_group.noeuds, aws_eks_addon.vpc_cni, aws_eks_addon.coredns]
}

resource "kubernetes_storage_class_v1" "gp3" {
  metadata {
    name        = "gp3"
    annotations = { "storageclass.kubernetes.io/is-default-class" = "true" }
  }
  storage_provisioner    = "ebs.csi.aws.com"
  reclaim_policy         = "Retain"
  volume_binding_mode    = "WaitForFirstConsumer"
  allow_volume_expansion = true
  parameters             = { type = "gp3", encrypted = "true" }
  depends_on             = [aws_eks_addon.ebs]
}

resource "kubernetes_namespace_v1" "plateforme" {
  metadata { name = "cadre-plateforme" }
}

# Registre partagé hub ↔ spawner : EFS, point d'accès « registre » (uid 1000), chiffré en transit, monté avec IAM.
resource "kubernetes_persistent_volume_v1" "registre" {
  metadata { name = "cadre-registre" }
  spec {
    capacity                         = { storage = "10Gi" }
    access_modes                     = ["ReadWriteMany"]
    persistent_volume_reclaim_policy = "Retain"
    storage_class_name               = "efs-statique"
    mount_options                    = ["tls", "iam"]
    persistent_volume_source {
      csi {
        driver        = "efs.csi.aws.com"
        volume_handle = "${module.stockage.efs_id}::${module.stockage.point_acces_registre}"
      }
    }
  }
  depends_on = [aws_eks_addon.efs]
}

resource "kubernetes_persistent_volume_claim_v1" "registre" {
  metadata {
    name      = "cadre-registre"
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
  spec {
    access_modes       = ["ReadWriteMany"]
    storage_class_name = "efs-statique"
    volume_name        = kubernetes_persistent_volume_v1.registre.metadata[0].name
    resources { requests = { storage = "10Gi" } }
  }
}

# Le spawner crée des namespaces, des releases Helm, des Secrets et des NetworkPolicies : droits d'administration
# du cluster (limite connue, README § 11).
resource "kubernetes_service_account_v1" "spawner" {
  metadata {
    name      = "cadre-spawner"
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
}

resource "kubernetes_cluster_role_binding_v1" "spawner" {
  metadata { name = "cadre-spawner" }
  role_ref {
    api_group = "rbac.authorization.k8s.io"
    kind      = "ClusterRole"
    name      = "cluster-admin"
  }
  subject {
    kind      = "ServiceAccount"
    name      = kubernetes_service_account_v1.spawner.metadata[0].name
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
}

resource "kubernetes_deployment_v1" "spawner" {
  metadata {
    name      = "cadre-spawner"
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
  spec {
    replicas = 1
    strategy { type = "Recreate" }
    selector { match_labels = { app = "cadre-spawner" } }
    template {
      metadata { labels = { app = "cadre-spawner" } }
      spec {
        service_account_name = kubernetes_service_account_v1.spawner.metadata[0].name
        security_context { fs_group = 1000 }
        container {
          name  = "spawner"
          image = "${local.registre}/cadre-spawner:${var.version_images}"
          args  = ["veiller"]
          env_from {
            secret_ref {
              name     = "cadre-spawner"
              optional = true
            }
          }
          dynamic "env" {
            for_each = {
              CADRE_SPAWNER_PILOTE        = "kubernetes"
              CADRE_SPAWNER_RACINE        = "/mnt/cadre"
              CADRE_HUB_URL               = "https://${local.hote_hub}"
              CADRE_DOMAINES_OPERATEUR    = join(",", var.domaines_operateur)
              CADRE_CHARGEMENT            = var.chargement
              CADRE_K8S_CLASSE_INGRESS    = "nginx"
              CADRE_K8S_NAMESPACE_INGRESS = "ingress-nginx"
              CADRE_K8S_STORAGE_CLASS     = "gp3"
              CADRE_K8S_REGISTRE          = local.registre
              CADRE_K8S_TLS               = "amont"
            }
            content {
              name  = env.key
              value = env.value
            }
          }
          security_context {
            run_as_non_root            = true
            run_as_user                = 1000
            run_as_group               = 1000
            allow_privilege_escalation = false
            read_only_root_filesystem  = true
            capabilities { drop = ["ALL"] }
          }
          resources {
            requests = { cpu = "100m", memory = "256Mi" }
            limits   = { memory = "512Mi" }
          }
          volume_mount {
            name       = "registre"
            mount_path = "/mnt/cadre"
          }
          volume_mount {
            name       = "tmp"
            mount_path = "/tmp"
          }
        }
        volume {
          name = "registre"
          persistent_volume_claim { claim_name = kubernetes_persistent_volume_claim_v1.registre.metadata[0].name }
        }
        volume {
          name = "tmp"
          empty_dir {}
        }
      }
    }
  }
  depends_on = [helm_release.ingress_nginx]
}

resource "kubernetes_deployment_v1" "hub" {
  metadata {
    name      = "cadre-hub"
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
  spec {
    replicas = 1
    selector { match_labels = { app = "cadre-hub" } }
    template {
      metadata { labels = { app = "cadre-hub" } }
      spec {
        automount_service_account_token = false
        security_context { fs_group = 1000 }
        container {
          name  = "hub"
          image = "${local.registre}/cadre-hub:${var.version_images}"
          port { container_port = 8080 }
          env_from {
            secret_ref {
              name     = "cadre-hub"
              optional = true
            }
          }
          dynamic "env" {
            for_each = {
              NODE_ENV                 = "production"
              CADRE_SPAWNER_RACINE     = "/mnt/cadre"
              CADRE_HUB_HOTE           = "0.0.0.0"
              CADRE_HUB_PORT           = "8080"
              CADRE_HUB_URL_PUBLIQUE   = "https://${local.hote_hub}"
              CADRE_HUB_AUTH           = "oidc"
              CADRE_HUB_ANNUAIRE       = "entra-external-id"
              CADRE_HUB_VERSION_CIBLE  = var.version_images
              CADRE_DOMAINE_BASE       = var.domaine
              CADRE_DOMAINES_OPERATEUR = join(",", var.domaines_operateur)
            }
            content {
              name  = env.key
              value = env.value
            }
          }
          readiness_probe {
            http_get {
              path = "/sante"
              port = 8080
            }
          }
          security_context {
            run_as_non_root            = true
            run_as_user                = 1000
            run_as_group               = 1000
            allow_privilege_escalation = false
            read_only_root_filesystem  = true
            capabilities { drop = ["ALL"] }
          }
          resources {
            requests = { cpu = "100m", memory = "256Mi" }
            limits   = { memory = "512Mi" }
          }
          volume_mount {
            name       = "registre"
            mount_path = "/mnt/cadre"
          }
          volume_mount {
            name       = "tmp"
            mount_path = "/tmp"
          }
        }
        volume {
          name = "registre"
          persistent_volume_claim { claim_name = kubernetes_persistent_volume_claim_v1.registre.metadata[0].name }
        }
        volume {
          name = "tmp"
          empty_dir {}
        }
      }
    }
  }
}

resource "kubernetes_service_v1" "hub" {
  metadata {
    name      = "cadre-hub"
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
  spec {
    selector = { app = "cadre-hub" }
    port {
      port        = 80
      target_port = 8080
    }
  }
}

resource "kubernetes_ingress_v1" "hub" {
  metadata {
    name      = "cadre-hub"
    namespace = kubernetes_namespace_v1.plateforme.metadata[0].name
  }
  spec {
    ingress_class_name = "nginx"
    rule {
      host = local.hote_hub
      http {
        path {
          path      = "/"
          path_type = "Prefix"
          backend {
            service {
              name = kubernetes_service_v1.hub.metadata[0].name
              port { number = 80 }
            }
          }
        }
      }
    }
  }
  depends_on = [helm_release.ingress_nginx]
}
