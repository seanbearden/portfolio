terraform {
  required_version = ">= 1.5"

  required_providers {
    google = {
      source  = "hashicorp/google"
      version = "~> 7.30"
    }
  }
}

provider "google" {
  project = var.project_id
  region  = var.region
}

# -----------------------------------------------------------
# Enable required APIs
# -----------------------------------------------------------
locals {
  apis = [
    "run.googleapis.com",
    "artifactregistry.googleapis.com",
    "storage.googleapis.com",
    "iam.googleapis.com",
    "iamcredentials.googleapis.com",
    "cloudresourcemanager.googleapis.com",
    "sqladmin.googleapis.com",
    "aiplatform.googleapis.com",
  ]
}

resource "google_project_service" "apis" {
  for_each = toset(local.apis)
  service  = each.value

  disable_dependent_services = false
  disable_on_destroy         = false
}

# -----------------------------------------------------------
# Artifact Registry
# -----------------------------------------------------------
resource "google_artifact_registry_repository" "portfolio" {
  repository_id = "portfolio"
  location      = var.region
  format        = "DOCKER"
  description   = "Container images for seanbearden.com"

  cleanup_policies {
    id     = "keep-recent"
    action = "KEEP"
    most_recent_versions {
      keep_count = 5
    }
  }

  depends_on = [google_project_service.apis["artifactregistry.googleapis.com"]]
}

# -----------------------------------------------------------
# Cloud Storage — public assets (images, PDFs)
# -----------------------------------------------------------
resource "google_storage_bucket" "assets" {
  name     = var.assets_bucket_name
  location = var.region

  uniform_bucket_level_access = true
  public_access_prevention    = "inherited"

  cors {
    origin          = ["https://${var.domain}", "https://www.${var.domain}", "http://localhost:5173", "http://localhost:4173"]
    method          = ["GET", "HEAD"]
    response_header = ["Content-Type", "Cache-Control"]
    max_age_seconds = 3600
  }

  depends_on = [google_project_service.apis["storage.googleapis.com"]]
}

resource "google_storage_bucket_iam_member" "public_read" {
  bucket = google_storage_bucket.assets.name
  role   = "roles/storage.objectViewer"
  member = "allUsers"
}

# -----------------------------------------------------------
# Deploy service account (used by GitHub Actions + Cloud Run)
# -----------------------------------------------------------
resource "google_service_account" "deploy" {
  account_id   = "portfolio-deploy"
  display_name = "Portfolio Deploy"
  description  = "CI/CD deployment for seanbearden.com"
}

locals {
  deploy_roles = [
    "roles/run.admin",
    "roles/artifactregistry.writer",
    "roles/iam.serviceAccountUser",
    "roles/storage.admin",
    "roles/cloudsql.client",
    "roles/cloudsql.instanceUser",
    "roles/aiplatform.user",
  ]
}

resource "google_project_iam_member" "deploy_roles" {
  for_each = toset(local.deploy_roles)

  project = var.project_id
  role    = each.value
  member  = "serviceAccount:${google_service_account.deploy.email}"
}

# -----------------------------------------------------------
# Guide runtime service account (Phase 2)
# The Guide service (guide/) runs as this account, not as the deploy account:
# a public endpoint should hold only the one permission it uses, calling
# Claude on Vertex AI.
# -----------------------------------------------------------
resource "google_service_account" "guide" {
  account_id   = "portfolio-guide"
  display_name = "Portfolio Guide runtime"
  description  = "Runtime identity of the Guide service; may call Vertex AI and nothing else"
}

resource "google_project_iam_member" "guide_vertex" {
  project = var.project_id
  role    = "roles/aiplatform.user"
  member  = "serviceAccount:${google_service_account.guide.email}"
}

# -----------------------------------------------------------
# Agent guestbook storage (guide/guide_service/guestbook, docs/guestbook.md)
# Its own Firestore database, so nothing else in the project shares it.
# Entries wait in guestbook_entries until approved; rejected ones and the
# rate-limit counters carry expire_at and are deleted by the TTL policies.
# -----------------------------------------------------------
resource "google_project_service" "firestore" {
  service            = "firestore.googleapis.com"
  disable_on_destroy = false
}

resource "google_firestore_database" "guestbook" {
  project     = var.project_id
  name        = "guestbook"
  location_id = var.region
  type        = "FIRESTORE_NATIVE"

  depends_on = [google_project_service.firestore]
}

resource "google_firestore_field" "guestbook_entries_ttl" {
  project    = var.project_id
  database   = google_firestore_database.guestbook.name
  collection = "guestbook_entries"
  field      = "expire_at"

  ttl_config {}
}

resource "google_firestore_field" "guestbook_counters_ttl" {
  project    = var.project_id
  database   = google_firestore_database.guestbook.name
  collection = "guestbook_counters"
  field      = "expire_at"

  ttl_config {}
}

# Project-wide by role, but the guestbook database is the only Firestore
# database the service is ever pointed at (GUESTBOOK_DATABASE).
resource "google_project_iam_member" "guide_firestore" {
  project = var.project_id
  role    = "roles/datastore.user"
  member  = "serviceAccount:${google_service_account.guide.email}"
}

# -----------------------------------------------------------
# Workload Identity Federation (GitHub Actions OIDC)
# -----------------------------------------------------------
resource "google_iam_workload_identity_pool" "github" {
  workload_identity_pool_id = "github-pool"
  display_name              = "GitHub Actions"

  depends_on = [google_project_service.apis["iam.googleapis.com"]]
}

resource "google_iam_workload_identity_pool_provider" "github_oidc" {
  workload_identity_pool_id          = google_iam_workload_identity_pool.github.workload_identity_pool_id
  workload_identity_pool_provider_id = "github-oidc"
  display_name                       = "GitHub OIDC"

  oidc {
    issuer_uri = "https://token.actions.githubusercontent.com"
  }

  attribute_mapping = {
    "google.subject"       = "assertion.sub"
    "attribute.repository" = "assertion.repository"
  }

  attribute_condition = "assertion.repository == '${var.github_repo}'"
}

resource "google_service_account_iam_member" "wif_binding" {
  service_account_id = google_service_account.deploy.name
  role               = "roles/iam.workloadIdentityUser"
  member             = "principalSet://iam.googleapis.com/${google_iam_workload_identity_pool.github.name}/attribute.repository/${var.github_repo}"
}

# -----------------------------------------------------------
# Cloud Run public access (allUsers as invoker)
# Service itself is created by GitHub Actions deploy, but
# binding the invoker role here keeps it idempotent.
# -----------------------------------------------------------
resource "google_cloud_run_v2_service_iam_member" "public_invoker" {
  project  = var.project_id
  location = var.region
  name     = var.cloud_run_service_name
  role     = "roles/run.invoker"
  member   = "allUsers"

  depends_on = [google_project_service.apis["run.googleapis.com"]]
}

resource "google_cloud_run_v2_service_iam_member" "agent_public_invoker" {
  project  = var.project_id
  location = var.region
  name     = var.agent_service_name
  role     = "roles/run.invoker"
  member   = "allUsers"

  depends_on = [google_project_service.apis["run.googleapis.com"]]
}

# -----------------------------------------------------------
# Cloud SQL (PostgreSQL with pgvector)
# -----------------------------------------------------------
resource "google_sql_database_instance" "portfolio" {
  name             = "portfolio-db"
  database_version = "POSTGRES_15"
  region           = var.region

  settings {
    tier = "db-f1-micro"
    database_flags {
      name  = "cloudsql.iam_authentication"
      value = "on"
    }
  }

  # deletion_protection = true is safer for production; flip to false only when
  # intentionally tearing down (e.g., during initial DB schema iteration). The
  # site is in active development so we keep this true and override via
  # `terraform apply -var deletion_protection=false` if needed.
  deletion_protection = true

  depends_on = [google_project_service.apis["sqladmin.googleapis.com"]]
}

resource "google_sql_database" "vector" {
  name     = "portfolio_vector"
  instance = google_sql_database_instance.portfolio.name
}

resource "google_sql_user" "deploy" {
  name     = trimsuffix(google_service_account.deploy.email, ".gserviceaccount.com")
  instance = google_sql_database_instance.portfolio.name
  type     = "CLOUD_IAM_SERVICE_ACCOUNT"
}
