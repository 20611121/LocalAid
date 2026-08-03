# Backlog — LocalAid

> **Project:** LocalAid v1.0.0
> **Last Updated:** 2026-07-22

---

## In Progress

| ID | Task | Priority | Status |
|----|------|----------|--------|
| BL-001 | Fix `GET /requests/:id` returning 500 (DEF-01) | High | Open |
| BL-002 | Fix race condition in volunteer assignment (DEF-02) | Critical | Open |
| BL-003 | Fix `GET /admin/users/:id/profile` returning 500 (DEF-03) | High | Open |
| BL-004 | Fix `POST /users/change-password` returning 500 (DEF-04) | High | Open |

---

## To Do — High Priority

| ID | Task | Category | Effort |
|----|------|----------|--------|
| BL-005 | Add `authenticate` middleware to push token registration (DEF-06) | Security | S |
| BL-006 | Persist chat messages to MongoDB instead of in-memory only (DEF-05) | Data | M |
| BL-007 | Add real-time messaging (WebSocket) between citizens and volunteers | Feature | L |
| BL-008 | Integrate Expo Push API for push notifications | Feature | M |
| BL-009 | Set up CI/CD pipeline (GitHub Actions) | DevOps | M |
| BL-010 | Add API contract tests (OpenAPI spec vs implementation) | Testing | M |

---

## To Do — Medium Priority

| ID | Task | Category | Effort |
|----|------|----------|--------|
| BL-011 | Build NGO-specific mobile screens | Feature | L |
| BL-012 | Add photo upload for help requests | Feature | M |
| BL-013 | Add volunteer rating UI after task completion | Feature | M |
| BL-014 | Configure EAS Build for production mobile builds | DevOps | M |
| BL-015 | Add load/performance testing (k6 or Artillery) | Testing | M |
| BL-016 | Implement SMS notifications via gateway integration | Feature | L |
| BL-017 | Add NGO verification workflow for volunteers | Feature | M |
| BL-018 | Add dark mode support for admin portal | UI | S |

---

## To Do — Low Priority

| ID | Task | Category | Effort |
|----|------|----------|--------|
| BL-019 | AI-based request prioritization (ML urgency scoring) | Feature | XL |
| BL-020 | In-app payment/donation system (eSewa, Khalti) | Feature | XL |
| BL-021 | Add SAST/DAST security scanning to CI | Security | M |
| BL-022 | Add mutation testing for test quality measurement | Testing | S |
| BL-023 | Implement offline notification scheduling | Feature | M |
| BL-024 | Add request photo gallery in detail view | UI | S |

---

## Done

| ID | Task | Completed |
|----|------|-----------|
| BL-025 | Resolve tech-stack contradiction (PWA+Python → actual stack) | 2026-07-22 |
| BL-026 | Generate Black Box test cases (20 cases, EP + BVA) | 2026-07-22 |
| BL-027 | Generate Monkey testing plan (12 sessions) | 2026-07-22 |
| BL-028 | Export OpenAPI YAML from existing spec | 2026-07-22 |
| BL-029 | Write formal Testing Plan document | 2026-07-22 |
| BL-030 | Fix stale ER diagram `.mmd` (ObjectId → custom string IDs) | 2026-07-22 |
| BL-031 | Single-command startup (`start.bat`) | 2026-07-22 |
| BL-032 | Dead code removal (12 unused files, 72 esbuild externals → 4) | 2026-07-22 |
| BL-033 | Database cleanup (dropped dead collections, removed ghost fields) | 2026-07-22 |
| BL-034 | Test speed improvements (Jest transformIgnorePatterns, Vitest parallel) | 2026-07-22 |
| BL-035 | Dependency cleanup (removed unused packages) | 2026-07-22 |

---

## Effort Scale

| Size | Description |
|------|-------------|
| **S** | Small — < 1 day |
| **M** | Medium — 1-3 days |
| **L** | Large — 3-7 days |
| **XL** | Extra Large — 1-2 weeks |
