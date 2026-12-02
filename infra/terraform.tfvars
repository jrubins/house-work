# Non-secret settings for this deployment. Secrets are environment variables in CI.
project_name        = "house-work" # base name for Vercel, Neon and Sentry projects
github_owner        = "jrubins"    # GitHub user or organization
github_repository   = "house-work" # this repository's name
sentry_organization = "jonbox"     # Sentry organization slug
neon_org_id         = "org-dawn-boat-78015684"
# Vercel team that owns the projects (Hobby accounts have one too). The provider needs it to
# match the projects it reads back.
vercel_team_id   = "team_VmOKVE4X5FKT5sJdDW2iuEvL"
workos_client_id = "client_01M8V65RAZ7RESF91BJTNJQ20R"
authkit_domain   = "https://picturesque-view-85.authkit.app"
# Optional allowlist of WorkOS user IDs. Leave it empty while household members join by
# invite (anyone listed here is the only one who can use the app); restrict sign-up in
# WorkOS instead (docs/manual-setup.md, section 3).
allowed_user_ids = []
