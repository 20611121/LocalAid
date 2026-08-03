# Testing Plan — LocalAid

> **Project:** LocalAid — Community Help & Volunteer Coordination Platform
> **Version:** 1.0.0
> **Author:** Bhusan Lamichhane
> **Last Updated:** 2026-07-22

---

## 1. Testing Strategy Overview

LocalAid uses a **multi-layered testing strategy** covering unit tests, integration tests, API smoke tests, black box tests, UI/database verification tests, and monkey testing.

| Layer | Scope | Framework | Count | Status |
|-------|-------|-----------|-------|--------|
| **Unit Tests (Backend)** | Route handlers, middleware, validation | Vitest | 4 files | Implemented |
| **Unit Tests (Frontend)** | Components, API client, translations | Jest + React Testing Library | 4 files | Implemented |
| **API Smoke Tests** | Critical auth + request flows | Node.js (raw HTTP) | 9 scenarios | Implemented |
| **Integration Tests** | Multi-step workflows | Node.js (raw HTTP) | 24 scenarios | Implemented |
| **Black Box Tests** | API endpoints with EP + BVA | Manual/API | 20 test cases | Specified |
| **UI/DB Verification** | All screens by role, DB-verified | Node.js scripts + manual | 79 test cases | Implemented |
| **Monkey Testing** | Random input stress testing | Manual | 12 sessions (3×4 categories) | Specified |
| **Maestro Flows** | Mobile UI automation | Maestro YAML | 8 flows | Created (blocked — no emulator) |

---

## 2. Test Environment

| Component | Value |
|-----------|-------|
| **API Server** | `http://localhost:4000/api` |
| **Admin Portal** | `http://localhost:5173` |
| **Mobile (Expo Go)** | Port 8082 |
| **Database** | MongoDB Atlas (`local-aid` database) |
| **Test Frameworks** | Vitest 4.x (backend), Jest 30.x (mobile), Node.js (smoke/integration) |
| **CI Pipeline** | Not configured |

---

## 3. Test Accounts

| Role | Email | Password | Source |
|------|-------|----------|--------|
| Superadmin | `super_admin@localaid.np` | `demo123` | Seeded on startup |
| Admin | `admin@localaid.np` | `demo123` | Seeded on startup |
| Citizen | `citizen@localaid.com` | `demo123` | Seeded on startup |
| Volunteer | `volunteer@localaid.com` | `demo123` | Seeded on startup |

---

## 4. Unit Tests — Backend (Vitest)

**Location:** `artifacts/api-server/tests/routes/`
**Config:** `artifacts/api-server/vitest.config.ts`

| File | Test Cases | What It Tests |
|------|-----------|---------------|
| `auth.test.ts` | Login, register, logout, validation | Auth endpoints with valid/invalid inputs |
| `requests.test.ts` | CRUD, role-based filtering, status transitions | Request endpoints |
| `campaigns.test.ts` | CRUD, join/leave, capacity checks | Campaign endpoints |
| `users.test.ts` | Profile CRUD, password change, avatar | User endpoints |

**Running:**
```bash
cd artifacts/api-server && npx vitest run
```

---

## 5. Unit Tests — Frontend (Jest)

**Location:** `artifacts/mobile/tests/`
**Config:** `artifacts/mobile/jest.config.js`

| File | Test Cases | What It Tests |
|------|-----------|---------------|
| `api.test.ts` | API client functions | Base URL detection, retry logic, timeout |
| `UI.test.tsx` | Badge component | Render with different variants, sizes |
| `Leaderboard.test.tsx` | Leaderboard screen | Render, data display, ranking |
| `translations.test.ts` | Translation system | EN/NP key coverage, missing keys |

**Running:**
```bash
cd artifacts/mobile && npx jest
```

---

## 6. API Smoke Tests

**Location:** `artifacts/api-server/tests/auth-smoke.mjs`
**Runner:** `node tests/auth-smoke.mjs`

Tests 9 critical scenarios:

1. `GET /health` returns 200
2. `POST /auth/login` with valid citizen credentials
3. `POST /auth/login` with wrong password rejects
4. `POST /auth/login` with username works
5. `GET /requests` requires auth (401 without token)
6. `GET /requests` with token succeeds
7. `POST /auth/register` creates new user
8. `POST /auth/register` with duplicate email rejects
9. `POST /auth/logout` succeeds

---

## 7. Integration Tests

**Location:** `artifacts/api-server/tests/integration.mjs`
**Runner:** `node tests/integration.mjs`

Tests 24 multi-step scenarios covering:
- Full registration → login → create request → accept → complete flow
- Campaign creation → join → participant listing
- Role-based access control (citizen, volunteer, admin, superadmin)
- Error scenarios (401, 403, 404, 409)

---

## 8. Black Box Testing

**Location:** `docs/testing/black-box-tests.md`

20 test cases using **Equivalence Partitioning** and **Boundary Value Analysis** covering:
- User Registration (4 cases)
- User Login (5 cases)
- Help Request Creation (7 cases)
- Campaign Join (4 cases)

**Key boundaries tested:** Password length (0, 5, 6 chars), Urgency values (0, 1, 5, 6)

---

## 9. Monkey Testing

**Location:** `docs/testing/monkey-testing-plan.md`

12 sessions across 4 screen categories (3 sessions each):
- **Authentication:** Rapid input fuzzing, navigation stress, edge case inputs
- **Citizen:** Request creation stress, list interaction, multi-screen navigation
- **Volunteer:** Task management stress, campaign interaction, leaderboard/impact
- **Admin Portal:** Dashboard stress, CRUD operations, login/session

**Focus areas:** Crashes, white screens, unhandled errors, race conditions, input validation gaps

---

## 10. UI/DB Verification Tests

**Location:** README.md Section "UI and Database Verification Testing by Role"

79 API-level test cases with MongoDB verification, organized by role:
- Citizen: 13 tests (11 pass, 2 fail)
- Volunteer: 10 tests (9 pass, 1 fail)
- NGO: 3 tests (3 pass)
- Admin: 25 tests (24 pass, 1 fail)
- Superadmin: 7 tests (7 pass)
- Access Control: 9 tests (9 pass)
- Fallback Storage: 4 tests (4 pass)

**Pass rate:** 97.5% (78/80 non-blocked tests passed)

---

## 11. Known Defects

| ID | Severity | Description | Status |
|----|----------|-------------|--------|
| DEF-01 | High | `GET /requests/:id` returns 500 for individual request lookup | Open |
| DEF-02 | Critical | Race condition: second volunteer can overwrite first volunteer's assignment | Open |
| DEF-03 | High | `GET /admin/users/:id/profile` returns 500 | Open |
| DEF-04 | High | `POST /users/change-password` returns 500 | Open |
| DEF-05 | Low | Chat messages stored in-memory only, lost on restart | Open |
| DEF-06 | Low | Push token registration has no auth middleware | Open |
| DEF-07 | Medium | No NGO-specific mobile screens | Open |

---

## 12. Coverage Gaps

| Gap | Priority | Impact |
|-----|----------|--------|
| No CI/CD pipeline | High | Tests must be run manually |
| No load/performance testing | Medium | Cannot validate scalability claims |
| No E2E mobile tests (Maestro blocked) | Medium | Mobile UI untested on device |
| No API contract tests | Medium | OpenAPI spec may drift from implementation |
| No security scanning (SAST/DAST) | Medium | Vulnerabilities may go undetected |
| No mutation testing | Low | Test quality not measured |

---

## 13. Test Execution Commands

```bash
# Backend unit tests (Vitest)
cd artifacts/api-server && npx vitest run

# Frontend unit tests (Jest)
cd artifacts/mobile && npx jest

# API smoke tests
cd artifacts/api-server && node tests/auth-smoke.mjs

# Integration tests
cd artifacts/api-server && node tests/integration.mjs

# All tests (from root)
pnpm run test
```
