# KUROHA — Repository Inventory

**Stage:** 00 — Repository and Architecture Audit  
**Date:** 2026-12-04  
**Mode:** Read-only. No code, dependency, schema, DNS, cloud, secret, commit, or production changes were made.  
**Auditor:** OpenCode

**Classification legend:** `VERIFIED` — proven from source/config/command output; `INFERRED` — reasoned but not directly proven; `UNKNOWN` — requires owner or environment access.

---

## 1. Snapshot

| Item | Value | Class |
|---|---|---|
| Local root | `G:\Developing\kuroha` | VERIFIED |
| Host OS | Windows (`win32`) | VERIFIED |
| Shell | PowerShell 7 (`pwsh`) | VERIFIED |
| Local git repository | **No** — `git rev-parse --show-toplevel` returned `fatal: not a git repository (or any of the parent directories): .git` | VERIFIED |
| Parent git repository | None found by git discovery from the root | VERIFIED |
| Remote repository | `https://github.com/Yuta2Endo/kuroha` | VERIFIED |
| Remote default branch | `main` | VERIFIED |
| Remote HEAD | `63ebd7a8e359bdd3d2a7f6cd7b75205df1da568d` | VERIFIED |
| Remote commit count | 1 (`Initial commit`, 2026-12-03T21:29:56Z, author `Yuta2Endo`) | VERIFIED |
| Remote working tree | Clean by definition; one commit, one file | VERIFIED |
| Local file count | 21 | VERIFIED |
| Local total size | 62,865 bytes | VERIFIED |
| Local total lines | 1,532 | VERIFIED |
| Application source files | 0 | VERIFIED |

**Consequence:** the documentation set exists only as loose files on this machine. It is not versioned, not backed up by the remote, and cannot be diffed or rolled back.

---

## 2. Local directory tree

```text
G:\Developing\kuroha\
├── README.md
├── manifest.json
└── docs\
    ├── 01_PRODUCT_REQUIREMENTS.md
    ├── 02_INFORMATION_ARCHITECTURE.md
    ├── 03_SYSTEM_ARCHITECTURE.md
    ├── 04_MULTI_TENANCY_AND_DOMAINS.md
    ├── 05_DATA_MODEL.md
    ├── 06_API_CONTRACT.md
    ├── 07_SECURITY_AND_PRIVACY.md
    ├── 08_DESIGN_SYSTEM.md
    ├── 09_UI_UX_SPECIFICATION.md
    ├── 10_CONTENT_AND_EDITOR.md
    ├── 11_SEARCH_AND_DISCOVERY.md
    ├── 12_OPERATIONS_AND_DEPLOYMENT.md
    ├── 13_QA_AND_ACCEPTANCE.md
    ├── 14_ROADMAP.md
    ├── BRAND_ASSET_GUIDELINES.md
    ├── DECISIONS_AND_OPEN_QUESTIONS.md
    ├── opencode\
    │   ├── MASTER_PROMPT.md
    │   ├── STAGE_00_AUDIT.md
    │   └── STAGE_PROMPT_TEMPLATE.md
    └── reports\                  # created by this audit
        ├── STAGE_00_AUDIT_REPORT.md
        ├── REPOSITORY_INVENTORY.md
        ├── ARCHITECTURE_GAP_ANALYSIS.md
        ├── SECURITY_AND_TENANCY_AUDIT.md
        └── DEPENDENCY_AND_TOOLING_AUDIT.md
```

No other directories exist. `docs\reports\` did not exist before this audit.

---

## 3. File inventory (exact)

All paths are relative to `G:\Developing\kuroha`. Hashes are SHA-256 of the file bytes at audit time.

| Path | Bytes | Lines | SHA-256 |
|---|---:|---:|---|
| `README.md` | 2,993 | 54 | `365ABCF516C392E40A6B6A908FB967A9C4F8A17ABE10972792B6237831EAE02A` |
| `manifest.json` | 1,192 | 45 | `4EBAB58246BA40471639EAE3B6ACF8A72C44ABA14D5AA518934E2FB4700F9C6F` |
| `docs/01_PRODUCT_REQUIREMENTS.md` | 8,144 | 174 | `91BBB2FA0B2FF390AB7C8CE23B5DD70D4818C7A87F8C16BA2A5096A611A372B2` |
| `docs/02_INFORMATION_ARCHITECTURE.md` | 2,970 | 82 | `A772EB283EF2CB6BB1573C29117551B337F607AFD66A57D836C315A1BA122B56` |
| `docs/03_SYSTEM_ARCHITECTURE.md` | 4,815 | 97 | `71C656E2363852A4F04CEF9293505B2E77D19B7F9918CBC3643C418E4A2E7386` |
| `docs/04_MULTI_TENANCY_AND_DOMAINS.md` | 3,342 | 75 | `656AC989CD07F1F20FC4589780C5CC3DAFEA9180B9F83B52BD8F86A4ABA130C4` |
| `docs/05_DATA_MODEL.md` | 3,657 | 72 | `5957784B10E43DAE0DDCFA3B74228480148689B12DD6EE30A049B27B826703C9` |
| `docs/06_API_CONTRACT.md` | 2,842 | 95 | `1CED61721E9257A6D878130BE5ED8C36D5E40A6B373BB9CEA9E9D35DE18CAE83` |
| `docs/07_SECURITY_AND_PRIVACY.md` | 3,096 | 68 | `FD3909A689F07082872F8B4183C293F0AC4D867502DE48F529C15F5E21254676` |
| `docs/08_DESIGN_SYSTEM.md` | 4,228 | 108 | `3D2A97A960A26E5A57818041657304E4F62691B88F0FCF3F0D0857D7CADDE296` |
| `docs/09_UI_UX_SPECIFICATION.md` | 3,138 | 88 | `6F0978A2B0A886C564FA96202F755DB583A20184948E16DEC62D87A33BD7A614` |
| `docs/10_CONTENT_AND_EDITOR.md` | 2,173 | 66 | `AF00829E6A625320846E9CD7E44443D08EEF2C8D43085898B773DCB82B5F84B7` |
| `docs/11_SEARCH_AND_DISCOVERY.md` | 1,690 | 47 | `0BC5D980154C611AFE6245C8D553D6D950768B960712CC0F6B101A2CAEC50ED3` |
| `docs/12_OPERATIONS_AND_DEPLOYMENT.md` | 2,548 | 72 | `1A84F13A07C16E00A8217F2C0E83858A725A883F7D60F72705BB53B273861723` |
| `docs/13_QA_AND_ACCEPTANCE.md` | 2,299 | 51 | `1609628E13E23C0ECB84BE815382C8873A87FF41011F26CDB00EE67421EADFB7` |
| `docs/14_ROADMAP.md` | 3,304 | 90 | `E59A9851DA45B46095A56A3469A741D27B5F1BCBCDB081AC915B6203EE166A9B` |
| `docs/BRAND_ASSET_GUIDELINES.md` | 1,193 | 28 | `7594A3DC959CD81F131BA43611225E4B3A894746EBFCBD61551F57DE3AB60E0E` |
| `docs/DECISIONS_AND_OPEN_QUESTIONS.md` | 1,989 | 49 | `B46C532D8D787917DF7780CCB958EF1AE6FA279B078837C0E4CF44EE7D20099D` |
| `docs/opencode/MASTER_PROMPT.md` | 3,360 | 66 | `3660F97039A1C59BB368473871DBE5DD27DA12B845DE8314773135CEBDC5EBBB` |
| `docs/opencode/STAGE_00_AUDIT.md` | 2,561 | 57 | `DC23993BAF18E749FCB961F9ECFA68A905B144AE03F9B16620D385F68F68C7DF` |
| `docs/opencode/STAGE_PROMPT_TEMPLATE.md` | 1,331 | 48 | `2AD7086518475CA6E1ADA2A8FCF8340CE6465B173098960761045EC31F5A51D8` |

All 19 specification files plus `README.md` and `manifest.json` were read in full during this audit. No file was modified.

---

## 4. Absent implementation artifacts

The following were searched for recursively, including hidden files (`Get-ChildItem -Recurse -Force -File`). None exist.

| Artifact | Expected path(s) | Status | Class |
|---|---|---|---|
| Node package manifest | `package.json`, `apps/*/package.json`, `packages/*/package.json` | Absent | VERIFIED |
| Lockfile | `pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `bun.lock` | Absent | VERIFIED |
| Package-manager pin | `packageManager` field, `.nvmrc`, `.node-version` | Absent | VERIFIED |
| TypeScript config | `tsconfig.json`, `tsconfig.base.json` | Absent | VERIFIED |
| Framework config | `next.config.*`, `nest-cli.json`, `vite.config.*` | Absent | VERIFIED |
| Application source | `app/`, `src/`, `apps/`, `packages/`, `server/` | Absent | VERIFIED |
| Prisma schema | `prisma/schema.prisma` | Absent | VERIFIED |
| Migrations | `prisma/migrations/`, `migrations/`, `db/migrations/` | Absent | VERIFIED |
| Tests | `tests/`, `e2e/`, `__tests__/`, `*.test.*`, `*.spec.*` | Absent | VERIFIED |
| CI workflows | `.github/workflows/` | Absent locally and on GitHub (`total_count: 0`) | VERIFIED |
| Containers | `Dockerfile`, `Dockerfile.*`, `docker-compose*.yml`, `.dockerignore` | Absent | VERIFIED |
| Environment examples | `.env`, `.env.example`, `.env.local`, `.env.*.example` | Absent | VERIFIED |
| Secrets | Any key, token, PEM, credential file | None found | VERIFIED |
| VCS hygiene | `.gitignore`, `.gitattributes`, `.editorconfig` | Absent | VERIFIED |
| License | `LICENSE`, `COPYING`, `NOTICE` | Absent locally; GitHub license API returned `404` | VERIFIED |
| API contract file | `openapi.yaml`, `openapi.json`, `swagger.*` | Absent | VERIFIED |
| Design assets | `public/`, `assets/`, `brand/`, any `.svg`, `.png`, `.woff2` | Absent | VERIFIED |
| Infrastructure | `infrastructure/`, `terraform/`, `k8s/`, `helm/`, `ansible/` | Absent | VERIFIED |
| Observability config | `otel.*`, `sentry.*`, dashboards, alerts | Absent | VERIFIED |
| Community files | `CONTRIBUTING.md`, `SECURITY.md`, `CODE_OF_CONDUCT.md`, issue/PR templates | Absent locally; GitHub community health `14%` | VERIFIED |
| Changelog | `CHANGELOG.md` | Absent | VERIFIED |

---

## 5. GitHub repository inventory

Evidence: GitHub REST API, `https://api.github.com/repos/Yuta2Endo/kuroha` and sub-resources, queried 2026-12-04.

| Property | Value | Class |
|---|---|---|
| Full name | `Yuta2Endo/kuroha` | VERIFIED |
| Visibility | Public | VERIFIED |
| Archived | No | VERIFIED |
| Default branch | `main` | VERIFIED |
| Created | 2026-12-03T21:29:55Z | VERIFIED |
| Last push | 2026-12-03T21:29:57Z | VERIFIED |
| Repository size | 0 KB (API `size: 0`) | VERIFIED |
| Commits | 1 | VERIFIED |
| HEAD SHA | `63ebd7a8e359bdd3d2a7f6cd7b75205df1da568d` | VERIFIED |
| HEAD message | `Initial commit` | VERIFIED |
| Files in HEAD tree | 1 — `README.md` (8 bytes) | VERIFIED |
| README content | `# kuroha` (no trailing newline) | VERIFIED |
| Branches | `main` only | VERIFIED |
| `main` protected | `false` | VERIFIED |
| Branch-protection detail | API returned `401 Requires authentication` | UNKNOWN |
| Workflows | 0 (`total_count: 0`) | VERIFIED |
| Releases | 0 | VERIFIED |
| Tags | 0 | VERIFIED |
| Environments | 0 | VERIFIED |
| License | None (`404 Not Found`) | VERIFIED |
| Community health | 14% | VERIFIED |
| Open issues | 0 | VERIFIED |
| Stars / forks / watchers | 0 / 0 / 0 | VERIFIED |
| Webhooks | API returned `401 Requires authentication` | UNKNOWN |
| GitHub Pages | Not queried; no evidence of a site | UNKNOWN |
| Repository owner account security (2FA, SSO) | Not visible through public API | UNKNOWN |

**Interpretation:** the remote is an empty shell. It does not contain the specification set in this working directory. The public visibility of the eventual repository is an owner decision; pushing the current internal strategy and security documents to a public repo would disclose them.

---

## 6. External infrastructure inventory

Evidence: DNS resolution and HTTP requests from this machine on 2026-12-04. These are observations, not configuration access.

### 6.1 DNS — `kuroha.org`

| Record | Value | Class |
|---|---|---|
| NS | `carl.ns.cloudflare.com`, `phoenix.ns.cloudflare.com` | VERIFIED |
| A (apex) | `104.21.89.238`, `172.67.191.237` | VERIFIED |
| AAAA (apex) | `2606:4700:3034::ac43:bfed`, `2606:4700:3030::6815:59ee` | VERIFIED |
| A/AAAA (`www`) | Same Cloudflare addresses as apex | VERIFIED |
| Wildcard subdomain | `stage00-probe.kuroha.org` returned NXDOMAIN (SOA in authority) — **no wildcard DNS** | VERIFIED |
| MX | `route1.mx.cloudflare.net` (18), `route2.mx.cloudflare.net` (57), `route3.mx.cloudflare.net` (91) — Cloudflare Email Routing | VERIFIED |
| TXT (SPF) | `v=spf1 include:_spf.mx.cloudflare.net ~all` | VERIFIED |
| TXT (`_dmarc`) | `v=DMARC1; p=reject;` | VERIFIED |
| DKIM (`default._domainkey`) | No record returned; other selectors not enumerated | UNKNOWN |
| CAA | Could not query with available resolver tooling (`nslookup` does not support CAA) | UNKNOWN |
| DNSSEC / DS | Could not query with available resolver tooling | UNKNOWN |
| Zone ownership / Cloudflare account | Requires owner access | UNKNOWN |
| Origin server identity | Hidden by Cloudflare proxy | UNKNOWN |

### 6.2 HTTP

| URL | Result | Class |
|---|---|---|
| `https://kuroha.org` | `HTTP/1.1 521`, `Server: cloudflare`, body `error code: 521` (16 bytes), TLS handshake succeeds | VERIFIED |
| `https://www.kuroha.org` | `HTTP/1.1 521`, same Cloudflare error | VERIFIED |

Cloudflare error 521 means the edge cannot establish a connection to the configured origin. The zone is active, proxied, and has email routing configured, but no reachable web origin is serving the domain at audit time.

**Risk:** this is live production-adjacent infrastructure. No DNS, zone, certificate, or origin setting was changed during this audit. Ownership, billing, and the intended origin are unknown and must be confirmed by the owner before any Stage 04+ domain work.

---

## 7. Counts and summary

| Category | Count |
|---|---:|
| Markdown documents | 20 |
| JSON manifests | 1 |
| Application source files | 0 |
| Package manifests | 0 |
| Lockfiles | 0 |
| Database schemas / migrations | 0 |
| Test files | 0 |
| CI workflows | 0 |
| Container/deployment files | 0 |
| Environment examples | 0 |
| Brand/design assets | 0 |
| Git commits in local repo | 0 (not a repo) |
| Git commits on remote | 1 |
| Files on remote | 1 (8-byte README) |

---

## 8. Inventory findings

| ID | Finding | Severity | Class | Evidence |
|---|---|---|---|---|
| INV-001 | The specification set is not under version control; the local directory is not a git repository. | High | VERIFIED | `git rev-parse` fatal error; no `.git` directory |
| INV-002 | The remote repository contains only an 8-byte README and does not contain the specification set. | High | VERIFIED | GitHub tree API; `README.md` size 8 |
| INV-003 | There is no application, package, schema, test, CI, container, or deployment artifact. This is a greenfield repository. | Informational | VERIFIED | Recursive file listing; 21 documentation files only |
| INV-004 | The repository has no license, so default copyright applies and reuse terms are undefined. | Medium | VERIFIED | No `LICENSE`; GitHub license API `404` |
| INV-005 | `main` is unprotected; force-pushes and deletion are not prevented by branch protection. | Medium | VERIFIED | Branches API `protected: false` |
| INV-006 | Repository is public while containing no code; future strategy/security docs would be disclosed if pushed as-is. | Medium | VERIFIED | GitHub `visibility: public`; local docs include threat model and roadmap |
| INV-007 | `kuroha.org` is active on Cloudflare but returns 521 on apex and `www`; no origin is serving. | High | VERIFIED | DNS + HTTP evidence in §6 |
| INV-008 | No wildcard DNS exists for `*.kuroha.org`; tenant subdomains cannot resolve until records or a wildcard are configured. | Medium | VERIFIED | NXDOMAIN probe |
| INV-009 | Email authentication is partially configured: SPF present with `~all`, DMARC `p=reject`; DKIM selector and DNSSEC/CAA are unverified. | Low | VERIFIED / UNKNOWN | DNS TXT queries |
| INV-010 | No branch-protection details, webhook configuration, or owner-account security settings are visible without authenticated access. | Informational | UNKNOWN | GitHub API `401` |

---

## 9. Preservation rules for subsequent stages

1. Do not delete or rewrite any of the 21 existing files; they are the only product record.
2. Do not force-push, rewrite, or delete the remote `main` branch.
3. Do not modify the Cloudflare zone, DNS records, email routing, or origin configuration without explicit owner approval and a rollback plan.
4. Treat the 521 state as an existing incident/unknown, not as permission to reconfigure.
5. Preserve the approved product decisions in `manifest.json` and `docs/DECISIONS_AND_OPEN_QUESTIONS.md`.
6. Do not add a license or change repository visibility without owner approval.
