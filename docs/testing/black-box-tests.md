# Black Box Test Cases — LocalAid API

> **Method:** Equivalence Partitioning (EP) + Boundary Value Analysis (BVA)
> **Scope:** API-level black box tests against `http://localhost:4000/api`
> **Defect Reporting:** Tests report defects only — never fix them

---

## 1. User Registration — POST /api/auth/register

### TC-REG-01: Valid registration (citizen)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REG-01 |
| **Input** | `{ name: "Test Citizen", email: "testcitizen@test.com", password: "Pass123!", role: "citizen" }` |
| **Expected** | 201 Created, `{ token, user }` returned, `user.role === "citizen"` |
| **Partition** | Valid — all required fields present, valid email format, password ≥ 6 chars |

### TC-REG-02: Duplicate email rejection

| Field | Value |
|-------|-------|
| **Test ID** | TC-REG-02 |
| **Input** | `{ name: "Dup User", email: "citizen@localaid.com", password: "Pass123!", role: "citizen" }` |
| **Expected** | 409 Conflict, `{ error: "User already exists" }` |
| **Partition** | Invalid — email already in database |

### TC-REG-03: Missing required field (name)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REG-03 |
| **Input** | `{ email: "noname@test.com", password: "Pass123!", role: "citizen" }` (no `name`) |
| **Expected** | 400 Bad Request, validation error mentioning `name` |
| **Partition** | Invalid — missing required field |

### TC-REG-04: Password too short (boundary)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REG-04 |
| **Input** | `{ name: "Short Pass", email: "short@test.com", password: "Ab1!", role: "citizen" }` |
| **Expected** | 400 Bad Request, validation error about password length |
| **Boundary** | BVA — password length < 6 (minimum) |

---

## 2. User Login — POST /api/auth/login

### TC-LOG-01: Valid login with email

| Field | Value |
|-------|-------|
| **Test ID** | TC-LOG-01 |
| **Input** | `{ email: "citizen@localaid.com", password: "demo123" }` |
| **Expected** | 200 OK, `{ token, user }` returned, token is valid JWT |
| **Partition** | Valid — correct email + password |

### TC-LOG-02: Valid login with username

| Field | Value |
|-------|-------|
| **Test ID** | TC-LOG-02 |
| **Input** | `{ username: "citizen_username", password: "demo123" }` |
| **Expected** | 200 OK, `{ token, user }` returned |
| **Partition** | Valid — correct username + password |

### TC-LOG-03: Wrong password

| Field | Value |
|-------|-------|
| **Test ID** | TC-LOG-03 |
| **Input** | `{ email: "citizen@localaid.com", password: "wrongpassword" }` |
| **Expected** | 401 Unauthorized, `{ error: "Invalid credentials" }` |
| **Partition** | Invalid — correct email, wrong password |

### TC-LOG-04: Non-existent email

| Field | Value |
|-------|-------|
| **Test ID** | TC-LOG-04 |
| **Input** | `{ email: "nobody@test.com", password: "demo123" }` |
| **Expected** | 401 Unauthorized, `{ error: "Invalid credentials" }` |
| **Partition** | Invalid — email not in database |

### TC-LOG-05: Empty password (boundary)

| Field | Value |
|-------|-------|
| **Test ID** | TC-LOG-05 |
| **Input** | `{ email: "citizen@localaid.com", password: "" }` |
| **Expected** | 400 Bad Request, validation error |
| **Boundary** | BVA — password length = 0 (below minimum) |

---

## 3. Create Help Request — POST /api/requests

### TC-REQ-01: Valid request creation

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-01 |
| **Input** | `{ title: "Need food", description: "Family of 4 needs food", category: "food", urgency: 3, location: { district: "Kathmandu", lat: 27.7, lng: 85.3 } }` |
| **Expected** | 201 Created, `{ id: "req-...", status: "submitted", timeline[0].status: "submitted" }` |
| **Partition** | Valid — all required fields present, urgency in range [1-5] |

### TC-REQ-02: Urgency at lower boundary (1)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-02 |
| **Input** | `{ title: "Low urgency", description: "Minor issue", category: "other", urgency: 1 }` |
| **Expected** | 201 Created, request created with `urgency: 1` |
| **Boundary** | BVA — urgency = 1 (minimum valid) |

### TC-REQ-03: Urgency at upper boundary (5)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-03 |
| **Input** | `{ title: "Critical", description: "Emergency medical", category: "medical", urgency: 5 }` |
| **Expected** | 201 Created, request created with `urgency: 5` |
| **Boundary** | BVA — urgency = 5 (maximum valid) |

### TC-REQ-04: Urgency below boundary (0)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-04 |
| **Input** | `{ title: "Invalid", description: "Test", category: "other", urgency: 0 }` |
| **Expected** | 400 Bad Request, validation error about urgency range |
| **Boundary** | BVA — urgency = 0 (below minimum) |

### TC-REQ-05: Urgency above boundary (6)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-05 |
| **Input** | `{ title: "Invalid", description: "Test", category: "other", urgency: 6 }` |
| **Expected** | 400 Bad Request, validation error about urgency range |
| **Boundary** | BVA — urgency = 6 (above maximum) |

### TC-REQ-06: Missing required field (title)

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-06 |
| **Input** | `{ description: "No title request", category: "food" }` (no `title`) |
| **Expected** | 400 Bad Request, validation error mentioning `title` |
| **Partition** | Invalid — missing required field |

### TC-REQ-07: Unauthenticated request creation

| Field | Value |
|-------|-------|
| **Test ID** | TC-REQ-07 |
| **Input** | No `Authorization` header, valid body |
| **Expected** | 401 Unauthorized |
| **Partition** | Invalid — missing authentication token |

---

## 4. Campaign Join — POST /api/campaigns/:id/join

### TC-CAM-01: Valid campaign join

| Field | Value |
|-------|-------|
| **Test ID** | TC-CAM-01 |
| **Input** | Valid campaign ID, citizen/volunteer token |
| **Expected** | 200 OK, `participants` array contains user, `registeredCount` incremented |
| **Partition** | Valid — campaign exists, status is published/ongoing, not duplicate, under capacity |

### TC-CAM-02: Join already-joined campaign

| Field | Value |
|-------|-------|
| **Test ID** | TC-CAM-02 |
| **Input** | Same campaign ID + same user token as TC-CAM-01 |
| **Expected** | 409 Conflict, `{ error: "Already joined" }` |
| **Partition** | Invalid — duplicate join attempt |

### TC-CAM-03: Join non-existent campaign

| Field | Value |
|-------|-------|
| **Test ID** | TC-CAM-03 |
| **Input** | Campaign ID `"cmp-nonexistent"`, valid token |
| **Expected** | 404 Not Found |
| **Partition** | Invalid — resource does not exist |

### TC-CAM-04: NGO trying to join campaign

| Field | Value |
|-------|-------|
| **Test ID** | TC-CAM-04 |
| **Input** | Valid campaign ID, NGO/admin token |
| **Expected** | 403 Forbidden |
| **Partition** | Invalid — wrong role for this action |

---

## 5. Volunteer Task Assignment — PUT /api/requests/:id

### TC-VOL-01: Volunteer accepts submitted request

| Field | Value |
|-------|-------|
| **Test ID** | TC-VOL-01 |
| **Input** | `{ status: "accepted", assignedVolunteerId: myId }` on a submitted, unassigned request |
| **Expected** | 200 OK, `assignedVolunteerId` set, `status` = "accepted" or "assigned" |
| **Partition** | Valid — request is submitted, unassigned, volunteer is in same district |

### TC-VOL-02: Race condition — second volunteer accepts same request

| Field | Value |
|-------|-------|
| **Test ID** | TC-VOL-02 |
| **Input** | Volunteer B tries to accept same request already accepted by Volunteer A |
| **Expected** | 409 Conflict (currently returns 200 — **known defect DEF-02**) |
| **Partition** | Invalid — request already assigned |

### TC-VOL-03: Status transition: in_progress → completed

| Field | Value |
|-------|-------|
| **Test ID** | TC-VOL-03 |
| **Input** | `{ status: "completed" }` on an in_progress request owned by volunteer |
| **Expected** | 200 OK, `status` = "completed", `completedAt` set, timeline appended |
| **Partition** | Valid — authorized status transition |

---

## Summary

| # | Test ID | Endpoint | Technique | Partition/Boundary |
|---|---------|----------|-----------|-------------------|
| 1 | TC-REG-01 | POST /auth/register | EP | Valid — all fields present |
| 2 | TC-REG-02 | POST /auth/register | EP | Invalid — duplicate email |
| 3 | TC-REG-03 | POST /auth/register | EP | Invalid — missing name |
| 4 | TC-REG-04 | POST /auth/register | BVA | Password < 6 chars |
| 5 | TC-LOG-01 | POST /auth/login | EP | Valid — email login |
| 6 | TC-LOG-02 | POST /auth/login | EP | Valid — username login |
| 7 | TC-LOG-03 | POST /auth/login | EP | Invalid — wrong password |
| 8 | TC-LOG-04 | POST /auth/login | EP | Invalid — non-existent email |
| 9 | TC-LOG-05 | POST /auth/login | BVA | Empty password (length=0) |
| 10 | TC-REQ-01 | POST /requests | EP | Valid — all fields present |
| 11 | TC-REQ-02 | POST /requests | BVA | Urgency = 1 (min boundary) |
| 12 | TC-REQ-03 | POST /requests | BVA | Urgency = 5 (max boundary) |
| 13 | TC-REQ-04 | POST /requests | BVA | Urgency = 0 (below min) |
| 14 | TC-REQ-05 | POST /requests | BVA | Urgency = 6 (above max) |
| 15 | TC-REQ-06 | POST /requests | EP | Invalid — missing title |
| 16 | TC-REQ-07 | POST /requests | EP | Invalid — no auth token |
| 17 | TC-CAM-01 | POST /campaigns/:id/join | EP | Valid — join campaign |
| 18 | TC-CAM-02 | POST /campaigns/:id/join | EP | Invalid — already joined |
| 19 | TC-CAM-03 | POST /campaigns/:id/join | EP | Invalid — campaign not found |
| 20 | TC-CAM-04 | POST /campaigns/:id/join | EP | Invalid — wrong role |

**Total: 20 test cases** (8 Equivalence Partitions, 6 Boundary Value Analyses)
