# Mode « kubernetes » : tout sur EKS. Hub et spawner dans le cluster (namespace cadre-plateforme, registre sur EFS),
# stacks des clients en releases Helm (pilote kubernetes du spawner : namespace cadre-<code>, NetworkPolicies, volumes
# EBS gp3). Entrée : CloudFront + WAF → ALB interne (TLS) → ingress-nginx (NodePort 30080) → Ingress de chaque client.
# Les NetworkPolicies du chart sont appliquées par le VPC CNI d'EKS (enableNetworkPolicy).

terraform {
  required_version = ">= 1.10"
  required_providers {
    aws        = { source = "hashicorp/aws", version = "~> 6.0" }
    helm       = { source = "hashicorp/helm", version = "~> 3.0" }
    kubernetes = { source = "hashicorp/kubernetes", version = "~> 3.0" }
  }
  backend "s3" {
    key          = "cadre/kubernetes.tfstate"
    use_lockfile = true
    encrypt      = true
  }
}

provider "aws" {
  region = var.region
  default_tags { tags = { projet = "cadre", gere-par = "terraform", mode = "kubernetes" } }
}

provider "aws" {
  alias  = "us_east_1"
  region = "us-east-1"
  default_tags { tags = { projet = "cadre", gere-par = "terraform", mode = "kubernetes" } }
}

data "aws_caller_identity" "moi" {}
data "aws_partition" "p" {}

locals {
  compte     = data.aws_caller_identity.moi.account_id
  partition  = data.aws_partition.p.partition
  registre   = "${local.compte}.dkr.ecr.${var.region}.amazonaws.com/cadre"
  hote_hub   = "hub.${var.domaine}"
  port_noeud = 30080
}

module "reseau" {
  source              = "../../modules/reseau"
  nom                 = var.nom
  haute_disponibilite = var.haute_disponibilite
}

module "stockage" {
  source       = "../../modules/stockage"
  nom          = var.nom
  vpc_id       = module.reseau.vpc_id
  cidr_vpc     = module.reseau.cidr
  sous_reseaux = module.reseau.sous_reseaux_prives
}

module "entree" {
  source          = "../../modules/entree"
  nom             = var.nom
  domaine         = var.domaine
  zone_route53_id = var.zone_route53_id
  vpc_id          = module.reseau.vpc_id
  cidr_vpc        = module.reseau.cidr
  sous_reseaux    = module.reseau.sous_reseaux_prives
}

module "bordure" {
  source          = "../../modules/bordure"
  providers       = { aws = aws, aws.us_east_1 = aws.us_east_1 }
  nom             = var.nom
  domaine         = var.domaine
  zone_route53_id = var.zone_route53_id
  alb_arn         = module.entree.alb_arn
  alb_dns         = module.entree.alb_dns
  entete_origine  = var.entete_origine
  hote_hub        = local.hote_hub
  ip_operateurs   = var.ip_operateurs
  limite_hub      = var.limite_waf_hub
  limite_par_ip   = var.limite_waf_par_ip
}

# --- Cluster EKS -----------------------------------------------------------------------------------------------------

resource "aws_iam_role" "cluster" {
  name = "${var.nom}-eks-cluster"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "eks.amazonaws.com" }, Action = ["sts:AssumeRole", "sts:TagSession"] }]
  })
}

resource "aws_iam_role_policy_attachment" "cluster" {
  role       = aws_iam_role.cluster.name
  policy_arn = "arn:${local.partition}:iam::aws:policy/AmazonEKSClusterPolicy"
}

resource "aws_eks_cluster" "cadre" {
  name     = var.nom
  version  = var.version_kubernetes
  role_arn = aws_iam_role.cluster.arn
  access_config {
    authentication_mode                         = "API"
    bootstrap_cluster_creator_admin_permissions = true
  }
  vpc_config {
    subnet_ids              = module.reseau.sous_reseaux_prives
    endpoint_private_access = true
    endpoint_public_access  = true
  }
  encryption_config {
    resources = ["secrets"]
    provider { key_arn = aws_kms_key.eks.arn }
  }
  depends_on = [aws_iam_role_policy_attachment.cluster]
}

resource "aws_kms_key" "eks" {
  description             = "Chiffrement des Secrets Kubernetes du cluster ${var.nom}"
  deletion_window_in_days = 7
  enable_key_rotation     = true
}

resource "aws_eks_access_entry" "admin" {
  for_each      = toset(var.administrateurs)
  cluster_name  = aws_eks_cluster.cadre.name
  principal_arn = each.key
}

resource "aws_eks_access_policy_association" "admin" {
  for_each      = toset(var.administrateurs)
  cluster_name  = aws_eks_cluster.cadre.name
  principal_arn = each.key
  policy_arn    = "arn:${local.partition}:eks::aws:cluster-access-policy/AmazonEKSClusterAdminPolicy"
  access_scope { type = "cluster" }
  depends_on = [aws_eks_access_entry.admin]
}

resource "aws_iam_role" "noeuds" {
  name = "${var.nom}-eks-noeuds"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "ec2.amazonaws.com" }, Action = "sts:AssumeRole" }]
  })
}

resource "aws_iam_role_policy_attachment" "noeuds" {
  for_each = toset([
    "AmazonEKSWorkerNodePolicy", "AmazonEKS_CNI_Policy", "AmazonEC2ContainerRegistryReadOnly", "AmazonSSMManagedInstanceCore",
  ])
  role       = aws_iam_role.noeuds.name
  policy_arn = "arn:${local.partition}:iam::aws:policy/${each.key}"
}

# Montage EFS avec l'option iam (registre de la plateforme).
resource "aws_iam_role_policy" "noeuds_efs" {
  name = "montage-efs"
  role = aws_iam_role.noeuds.id
  policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Action = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"], Resource = module.stockage.efs_arn }]
  })
}

resource "aws_eks_node_group" "noeuds" {
  cluster_name    = aws_eks_cluster.cadre.name
  node_group_name = "${var.nom}-noeuds"
  node_role_arn   = aws_iam_role.noeuds.arn
  subnet_ids      = module.reseau.sous_reseaux_prives
  instance_types  = [var.type_noeuds]
  capacity_type   = var.noeuds_spot ? "SPOT" : "ON_DEMAND"
  disk_size       = 30
  scaling_config {
    desired_size = var.noeuds.voulu
    min_size     = var.noeuds.min
    max_size     = var.noeuds.max
  }
  update_config { max_unavailable = 1 }
  lifecycle { ignore_changes = [scaling_config[0].desired_size] }
  depends_on = [aws_iam_role_policy_attachment.noeuds]
}

# --- Modules complémentaires (CNI avec NetworkPolicies, pilotes EBS et EFS) ------------------------------------------

resource "aws_eks_addon" "pod_identity" {
  cluster_name = aws_eks_cluster.cadre.name
  addon_name   = "eks-pod-identity-agent"
}

resource "aws_eks_addon" "vpc_cni" {
  cluster_name         = aws_eks_cluster.cadre.name
  addon_name           = "vpc-cni"
  configuration_values = jsonencode({ enableNetworkPolicy = "true" })
}

resource "aws_eks_addon" "coredns" {
  cluster_name = aws_eks_cluster.cadre.name
  addon_name   = "coredns"
  depends_on   = [aws_eks_node_group.noeuds]
}

resource "aws_eks_addon" "kube_proxy" {
  cluster_name = aws_eks_cluster.cadre.name
  addon_name   = "kube-proxy"
}

resource "aws_iam_role" "csi" {
  for_each = toset(["ebs", "efs"])
  name     = "${var.nom}-eks-csi-${each.key}"
  assume_role_policy = jsonencode({
    Version   = "2012-10-17"
    Statement = [{ Effect = "Allow", Principal = { Service = "pods.eks.amazonaws.com" }, Action = ["sts:AssumeRole", "sts:TagSession"] }]
  })
}

resource "aws_iam_role_policy_attachment" "csi" {
  for_each   = { ebs = "AmazonEBSCSIDriverPolicy", efs = "AmazonEFSCSIDriverPolicy" }
  role       = aws_iam_role.csi[each.key].name
  policy_arn = "arn:${local.partition}:iam::aws:policy/service-role/${each.value}"
}

resource "aws_eks_addon" "ebs" {
  cluster_name = aws_eks_cluster.cadre.name
  addon_name   = "aws-ebs-csi-driver"
  pod_identity_association {
    role_arn        = aws_iam_role.csi["ebs"].arn
    service_account = "ebs-csi-controller-sa"
  }
  depends_on = [aws_eks_addon.pod_identity, aws_eks_node_group.noeuds]
}

resource "aws_eks_addon" "efs" {
  cluster_name = aws_eks_cluster.cadre.name
  addon_name   = "aws-efs-csi-driver"
  pod_identity_association {
    role_arn        = aws_iam_role.csi["efs"].arn
    service_account = "efs-csi-controller-sa"
  }
  depends_on = [aws_eks_addon.pod_identity, aws_eks_node_group.noeuds]
}

# --- Entrée : ALB interne → nœuds (NodePort d'ingress-nginx) ---------------------------------------------------------

resource "aws_vpc_security_group_ingress_rule" "noeuds_alb" {
  security_group_id            = aws_eks_cluster.cadre.vpc_config[0].cluster_security_group_id
  referenced_security_group_id = module.entree.sg_alb
  ip_protocol                  = "tcp"
  from_port                    = local.port_noeud
  to_port                      = local.port_noeud
}

resource "aws_lb_target_group" "ingress" {
  name        = "${var.nom}-ingress"
  vpc_id      = module.reseau.vpc_id
  target_type = "instance"
  protocol    = "HTTP"
  port        = local.port_noeud
  health_check {
    path    = "/healthz"
    matcher = "200"
  }
}

resource "aws_autoscaling_attachment" "ingress" {
  autoscaling_group_name = aws_eks_node_group.noeuds.resources[0].autoscaling_groups[0].name
  lb_target_group_arn    = aws_lb_target_group.ingress.arn
}

# Toute requête qui porte l'en-tête secret de CloudFront va à ingress-nginx, qui route par hôte.
resource "aws_lb_listener_rule" "ingress" {
  listener_arn = module.entree.ecouteur_arn
  priority     = 100
  condition {
    host_header { values = ["*.${var.domaine}"] }
  }
  condition {
    http_header {
      http_header_name = "X-Cadre-Origine"
      values           = [var.entete_origine]
    }
  }
  action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.ingress.arn
  }
}
