# Non-secret settings for this deployment. Secrets are environment variables in CI.
# Replace the remaining CHANGE-ME values once the Sentry and WorkOS accounts exist
# (docs/manual-setup.md).
project_name        = "house-work"       # base name for Vercel, Neon and Sentry projects
github_owner        = "jrubins"          # GitHub user or organization
github_repository   = "house-work"       # this repository's name
sentry_organization = "jonbox"           # Sentry organization slug
neon_org_id         = "org-dawn-boat-78015684"
workos_client_id    = "client_CHANGE-ME" # WorkOS: Developer > API Keys
authkit_domain      = "https://CHANGE-ME.authkit.app"
# Optional allowlist of WorkOS user IDs. Leave it empty while household members join by
# invite (anyone listed here is the only one who can use the app); restrict sign-up in
# WorkOS instead (docs/manual-setup.md, section 3).
allowed_user_ids = []
