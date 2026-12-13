# Rôles IAM du mode lambda-ecs. Principe : le spawner ne peut agir que sur des ressources étiquetées cadre-client ou
# nommées cadre-* / cadre/clients/*, et ne peut créer de rôle que sous /cadre-clients/ avec la limite de permissions
# « limite_clients » (un rôle de tâche ne peut jamais dépasser le montage EFS). Le hub ne fait qu'écrire sur l'EFS et
# réveiller le spawner.

data "aws_iam_policy_document" "confiance_lambda" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

data "aws_iam_policy_document" "confiance_tache" {
  statement {
    actions = ["sts:AssumeRole"]
    principals {
      type        = "Service"
      identifiers = ["ecs-tasks.amazonaws.com"]
    }
    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [local.compte]
    }
  }
}

locals {
  arn_iam      = "arn:${data.aws_partition.p.partition}:iam::${local.compte}"
  arn_region   = "${data.aws_partition.p.partition}:%s:${var.region}:${local.compte}"
  roles_client = "${local.arn_iam}:role/cadre-clients/*"
  # Les actions IAM qui ne reçoivent que le NOM du rôle (GetRole, PutRolePolicy, DeleteRole…) sont autorisées sur un ARN
  # SANS chemin : `role/cadre-<code>-tache`. Le motif avec chemin seul ne les couvrirait donc jamais.
  roles_client_par_nom = ["${local.arn_iam}:role/cadre-clients/*", "${local.arn_iam}:role/cadre-*-tache"]
}

# --- Exécution des tâches (commun) : tirer les images, lire le secret du client, écrire les journaux -----------------

resource "aws_iam_role" "execution" {
  name               = "${var.nom}-execution-taches"
  assume_role_policy = data.aws_iam_policy_document.confiance_tache.json
}

resource "aws_iam_role_policy_attachment" "execution" {
  role       = aws_iam_role.execution.name
  policy_arn = "arn:${data.aws_partition.p.partition}:iam::aws:policy/service-role/AmazonECSTaskExecutionRolePolicy"
}

resource "aws_iam_role_policy" "execution_secrets" {
  name = "secrets-clients"
  role = aws_iam_role.execution.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = "secretsmanager:GetSecretValue"
      Resource = "arn:${format(local.arn_region, "secretsmanager")}:secret:cadre/clients/*"
    }]
  })
}

# --- Limite de permissions des rôles de tâche créés par le spawner --------------------------------------------------

resource "aws_iam_policy" "limite_clients" {
  name        = "${var.nom}-limite-roles-clients"
  description = "Plafond des roles de tache des clients : montage EFS par point d'acces, rien d'autre."
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [{
      Effect   = "Allow"
      Action   = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]
      Resource = module.stockage.efs_arn
    }]
  })
}

# --- Spawner ---------------------------------------------------------------------------------------------------------

resource "aws_iam_role" "spawner" {
  name               = "${var.nom}-spawner"
  assume_role_policy = data.aws_iam_policy_document.confiance_lambda.json
}

resource "aws_iam_role_policy_attachment" "spawner_vpc" {
  role       = aws_iam_role.spawner.name
  policy_arn = "arn:${data.aws_partition.p.partition}:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_iam_role_policy" "spawner" {
  name = "piloter-les-clients"
  role = aws_iam_role.spawner.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      {
        Sid      = "Registre"
        Effect   = "Allow"
        Action   = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"]
        Resource = module.stockage.efs_arn
      },
      {
        Sid      = "SecretDuSpawner"
        Effect   = "Allow"
        Action   = "secretsmanager:GetSecretValue"
        Resource = aws_secretsmanager_secret.spawner.arn
      },
      {
        Sid    = "SecretsDesClients"
        Effect = "Allow"
        Action = [
          "secretsmanager:CreateSecret", "secretsmanager:PutSecretValue", "secretsmanager:DescribeSecret",
          "secretsmanager:DeleteSecret", "secretsmanager:RestoreSecret", "secretsmanager:TagResource",
        ]
        Resource = "arn:${format(local.arn_region, "secretsmanager")}:secret:cadre/clients/*"
      },
      {
        Sid    = "PointsAccesEfs"
        Effect = "Allow"
        Action = [
          "elasticfilesystem:CreateAccessPoint", "elasticfilesystem:DeleteAccessPoint",
          "elasticfilesystem:DescribeAccessPoints", "elasticfilesystem:TagResource",
        ]
        Resource = [module.stockage.efs_arn, "arn:${format(local.arn_region, "elasticfilesystem")}:access-point/*"]
      },
      {
        Sid       = "RolesDeTacheDesClients"
        Effect    = "Allow"
        Action    = ["iam:CreateRole", "iam:PutRolePolicy"]
        Resource  = local.roles_client_par_nom
        Condition = { StringEquals = { "iam:PermissionsBoundary" = aws_iam_policy.limite_clients.arn } }
      },
      {
        Sid      = "RolesDeTacheLecture"
        Effect   = "Allow"
        Action   = ["iam:GetRole", "iam:DeleteRole", "iam:DeleteRolePolicy", "iam:TagRole", "iam:GetRolePolicy", "iam:ListRolePolicies"]
        Resource = local.roles_client_par_nom
      },
      {
        Sid       = "PasserLesRoles"
        Effect    = "Allow"
        Action    = "iam:PassRole"
        Resource  = [aws_iam_role.execution.arn, local.roles_client]
        Condition = { StringEquals = { "iam:PassedToService" = "ecs-tasks.amazonaws.com" } }
      },
      {
        Sid    = "Ecs"
        Effect = "Allow"
        Action = [
          "ecs:RegisterTaskDefinition", "ecs:DeregisterTaskDefinition", "ecs:DescribeTaskDefinition",
          "ecs:ListTaskDefinitions", "ecs:DeleteTaskDefinitions",
          "ecs:CreateService", "ecs:UpdateService", "ecs:DeleteService", "ecs:DescribeServices",
          "ecs:ListServices", "ecs:TagResource", "ecs:ListTasks", "ecs:DescribeTasks",
        ]
        Resource  = "*"
        Condition = { StringEqualsIfExists = { "ecs:cluster" = aws_ecs_cluster.cadre.arn } }
      },
      {
        Sid    = "GroupesDeSecurite"
        Effect = "Allow"
        Action = [
          "ec2:CreateSecurityGroup", "ec2:CreateTags", "ec2:DescribeSecurityGroups", "ec2:DescribeSecurityGroupRules",
        ]
        Resource = "*"
      },
      {
        Sid    = "GroupesDesClientsSeulement"
        Effect = "Allow"
        Action = [
          "ec2:AuthorizeSecurityGroupIngress", "ec2:AuthorizeSecurityGroupEgress",
          "ec2:RevokeSecurityGroupIngress", "ec2:RevokeSecurityGroupEgress", "ec2:DeleteSecurityGroup",
        ]
        Resource  = "*"
        Condition = { Null = { "aws:ResourceTag/cadre-client" = "false" } }
      },
      {
        Sid    = "Alb"
        Effect = "Allow"
        Action = [
          "elasticloadbalancing:CreateTargetGroup", "elasticloadbalancing:DeleteTargetGroup",
          "elasticloadbalancing:DescribeTargetGroups", "elasticloadbalancing:CreateRule",
          "elasticloadbalancing:ModifyRule", "elasticloadbalancing:DeleteRule", "elasticloadbalancing:DescribeRules",
          "elasticloadbalancing:DescribeTags", "elasticloadbalancing:AddTags", "elasticloadbalancing:DescribeTargetHealth",
        ]
        Resource = "*"
      },
      {
        Sid    = "ServiceConnect"
        Effect = "Allow"
        Action = [
          "servicediscovery:CreateHttpNamespace", "servicediscovery:DeleteNamespace", "servicediscovery:ListNamespaces",
          "servicediscovery:GetOperation", "servicediscovery:GetNamespace", "servicediscovery:TagResource",
          "servicediscovery:CreateService", "servicediscovery:DeleteService", "servicediscovery:GetService"
        ]
        Resource = "*"
      },
    ]
  })
}

# --- Hub ------------------------------------------------------------------------------------------------------------

resource "aws_iam_role" "hub" {
  name               = "${var.nom}-hub"
  assume_role_policy = data.aws_iam_policy_document.confiance_lambda.json
}

resource "aws_iam_role_policy_attachment" "hub_vpc" {
  role       = aws_iam_role.hub.name
  policy_arn = "arn:${data.aws_partition.p.partition}:iam::aws:policy/service-role/AWSLambdaVPCAccessExecutionRole"
}

resource "aws_iam_role_policy" "hub" {
  name = "hub"
  role = aws_iam_role.hub.id
  policy = jsonencode({
    Version = "2012-10-17"
    Statement = [
      { Effect = "Allow", Action = ["elasticfilesystem:ClientMount", "elasticfilesystem:ClientWrite"], Resource = module.stockage.efs_arn },
      { Effect = "Allow", Action = "secretsmanager:GetSecretValue", Resource = aws_secretsmanager_secret.hub.arn },
      { Effect = "Allow", Action = "lambda:InvokeFunction", Resource = aws_lambda_function.spawner.arn },
    ]
  })
}
