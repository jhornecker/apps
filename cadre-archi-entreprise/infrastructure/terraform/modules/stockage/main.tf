# Stockage partagé : EFS chiffré (registre du hub et du spawner, données des clients sous ECS), point d'accès « registre »
# (uid/gid 1000, comme les images), et bucket S3 des sessions (chiffré, privé, effacé après 30 jours).

terraform {
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 6.0" }
  }
}

variable "nom" { type = string }
variable "vpc_id" { type = string }
variable "cidr_vpc" { type = string }
variable "sous_reseaux" { type = list(string) }

resource "aws_efs_file_system" "cadre" {
  creation_token   = var.nom
  encrypted        = true
  performance_mode = "generalPurpose"
  throughput_mode  = "elastic"
  lifecycle_policy { transition_to_ia = "AFTER_30_DAYS" }
  tags = { Name = var.nom }
}

resource "aws_efs_backup_policy" "cadre" {
  file_system_id = aws_efs_file_system.cadre.id
  backup_policy { status = "ENABLED" }
}

# Isolation entre clients : par IAM (chaque rôle de tâche ne monte que SES points d'accès), pas par le réseau.
resource "aws_security_group" "efs" {
  name        = "${var.nom}-efs"
  description = "Cibles de montage EFS"
  vpc_id      = var.vpc_id
}

resource "aws_vpc_security_group_ingress_rule" "efs" {
  security_group_id = aws_security_group.efs.id
  cidr_ipv4         = var.cidr_vpc
  ip_protocol       = "tcp"
  from_port         = 2049
  to_port           = 2049
}

resource "aws_efs_mount_target" "cadre" {
  count           = length(var.sous_reseaux)
  file_system_id  = aws_efs_file_system.cadre.id
  subnet_id       = var.sous_reseaux[count.index]
  security_groups = [aws_security_group.efs.id]
}

# Refuse tout accès non chiffré en transit ou anonyme (montage sans IAM).
resource "aws_efs_file_system_policy" "cadre" {
  file_system_id = aws_efs_file_system.cadre.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid       = "TlsSeulement"
        Effect    = "Deny"
        Principal = { AWS = "*" }
        Action    = "*"
        Resource  = aws_efs_file_system.cadre.arn
        Condition = { Bool = { "aws:SecureTransport" = "false" } }
      },
      {
        Sid       = "PointAccesObligatoire"
        Effect    = "Deny"
        Principal = { AWS = "*" }
        Action    = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]
        Resource  = aws_efs_file_system.cadre.arn
        Condition = { Bool = { "elasticfilesystem:AccessedViaMountTarget" = "true" }, Null = { "elasticfilesystem:AccessPointArn" = "true" } }
      },
    ]
  })
}

resource "aws_efs_access_point" "registre" {
  file_system_id = aws_efs_file_system.cadre.id
  posix_user {
    uid = 1000
    gid = 1000
  }
  # Un point d'accès sur « / » laisse la racine du système de fichiers à root:root (0755) : l'utilisateur 1000 n'y peut
  # rien écrire (EACCES au dépôt d'une demande de client). Un sous-dossier créé pour lui règle cela.
  root_directory {
    path = "/registre"
    creation_info {
      owner_uid   = 1000
      owner_gid   = 1000
      permissions = "0750"
    }
  }
  tags = { Name = "${var.nom}-registre" }
}

resource "aws_s3_bucket" "sessions" {
  bucket_prefix = "${var.nom}-sessions-"
  force_destroy = true
}

resource "aws_s3_bucket_server_side_encryption_configuration" "sessions" {
  bucket = aws_s3_bucket.sessions.id
  rule {
    apply_server_side_encryption_by_default { sse_algorithm = "AES256" }
  }
}

resource "aws_s3_bucket_public_access_block" "sessions" {
  bucket                  = aws_s3_bucket.sessions.id
  block_public_acls       = true
  block_public_policy     = true
  ignore_public_acls      = true
  restrict_public_buckets = true
}

resource "aws_s3_bucket_lifecycle_configuration" "sessions" {
  bucket = aws_s3_bucket.sessions.id
  rule {
    id     = "expiration"
    status = "Enabled"
    filter {}
    expiration { days = 30 }
  }
}

output "efs_id" { value = aws_efs_file_system.cadre.id }
output "efs_arn" { value = aws_efs_file_system.cadre.arn }
output "sg_efs" { value = aws_security_group.efs.id }
output "point_acces_registre" { value = aws_efs_access_point.registre.id }
output "point_acces_registre_arn" { value = aws_efs_access_point.registre.arn }
output "bucket_sessions" { value = aws_s3_bucket.sessions.id }
output "cibles_montage" { value = aws_efs_mount_target.cadre[*].id }
