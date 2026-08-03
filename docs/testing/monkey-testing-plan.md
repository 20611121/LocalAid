# Monkey Testing Plan — LocalAid

> **Method:** Monkey testing — random, unstructured inputs to discover crashes, unhandled errors, and UI anomalies
> **Sessions:** 3 per major screen category
> **Defect Reporting:** Tests report defects only — never fix them

---

## Screen Categories

| Category | Screens | Sessions |
|----------|---------|----------|
| **Authentication** | Login, Register, Onboarding | 3 |
| **Citizen** | CitizenHome, NewRequest, RequestDetail, Campaigns, Notifications, Profile | 3 |
| **Volunteer** | VolunteerHome, VolunteerTasks, TaskDetail, Leaderboard, Impact, Campaigns, Notifications, Profile | 3 |
| **Admin Portal** | Dashboard, Tasks, Analytics, Campaigns, Requests, Users, Login | 3 |

---

## Category 1: Authentication Screens

### Session 1 — Rapid Input Fuzzing

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Open Login screen | Baseline state |
| 2 | Type 500+ characters into email field | Test input length handling |
| 3 | Type special characters: `<script>alert(1)</script>` | Test XSS prevention |
| 4 | Type SQL: `'; DROP TABLE users; --` | Test injection prevention |
| 5 | Rapidly tap Login button 50 times | Test double-submit / race condition |
| 6 | Submit with empty fields | Test client-side validation |
| 7 | Submit with valid credentials, immediately tap Login again | Test concurrent login |
| 8 | Switch language to Nepali mid-typing | Test i18n during input |
| 9 | Toggle theme while typing | Test theme switching during input |
| 10 | Observe: no crash, no white screen, errors are user-friendly | — |

### Session 2 — Navigation Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | On Login screen, tap "Sign Up" | Navigate to Register |
| 2 | Immediately tap "Back" 5 times | Test rapid back navigation |
| 3 | On Register Step 1, fill fields, tap Next | Proceed to Step 2 |
| 4 | Tap "Back" repeatedly during step transition | Test wizard back-navigation |
| 5 | Select role, then immediately tap "Back" | Test state preservation |
| 6 | Complete registration with network offline | Test offline handling |
| 7 | While loading spinner shown, tap screen 20 times | Test interaction during loading |
| 8 | Rotate device (if on physical device) | Test orientation changes |
| 9 | Observe: no crash, navigation state preserved | — |

### Session 3 — Edge Case Inputs

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Enter email: `a@b.c` (minimal valid) | Test minimum email |
| 2 | Enter email: 254 characters with @ | Test maximum email length |
| 3 | Enter password: exactly 6 chars | Test boundary password |
| 4 | Enter password: 5 chars | Test below-boundary password |
| 5 | Enter name with emojis: `Test 😀 User` | Test Unicode handling |
| 6 | Enter name with Nepali script: `नेपाली नाम` | Test UTF-8 handling |
| 7 | Paste 10KB of text into name field | Test large paste |
| 8 | Submit registration, kill app during request | Test interrupted request |
| 9 | Open app again — verify state recovery | Test session persistence |
| 10 | Observe: no crash, data integrity maintained | — |

---

## Category 2: Citizen Screens

### Session 1 — Request Creation Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Navigate to New Request screen | Baseline state |
| 2 | Fill Step 1 with valid data, advance to Step 2 | Step transition |
| 3 | Rapidly drag map pin 100 times | Test map interaction stress |
| 4 | Select district, then deselect | Test toggle behavior |
| 5 | Advance to Step 3, tap "Submit" 10 times rapidly | Test double-submit |
| 6 | While request is submitting, press Home button | Test backgrounding during submit |
| 7 | Return to app, check request list | Test state recovery |
| 8 | Create request with 2000-character description | Test large text handling |
| 9 | Create request with Nepali text in all fields | Test i18n in mutation |
| 10 | Observe: no crash, request created or error shown | — |

### Session 2 — List Interaction Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | On CitizenHome, pull-to-refresh 20 times rapidly | Test refresh debounce |
| 2 | Scroll request list to bottom, then back to top 10 times | Test scroll performance |
| 3 | Tap a request card, immediately tap Back | Test rapid navigation |
| 4 | Open 5 different request details in sequence | Test memory management |
| 5 | On RequestDetail, tap Cancel immediately after loading | Test action during load |
| 6 | Open Campaigns tab, scroll rapidly | Test campaign list scroll |
| 7 | Tap "Join Campaign", immediately tap Back | Test interrupted join |
| 8 | Open Notifications, mark all as read | Test bulk operation |
| 9 | Pull-to-refresh on Notifications screen 10 times | Test notification refresh |
| 10 | Observe: no crash, no blank screens, data consistent | — |

### Session 3 — Multi-Screen Navigation

| Step | Action | Purpose |
|------|--------|---------|
| 1 | From Home, tap each tab icon once in sequence | Test tab switching |
| 2 | From Home → Request → Detail → Back → Campaign → Detail → Back | Test deep navigation |
| 3 | Open Profile, toggle theme, go back to Home | Test theme change propagation |
| 4 | Open Profile, switch language, navigate to all screens | Test i18n propagation |
| 5 | Log out, log back in immediately | Test re-authentication |
| 6 | While data is loading, switch tabs 10 times | Test race conditions in data fetching |
| 7 | Open app from cold start with no network | Test offline-first behavior |
| 8 | Enable network mid-session, pull-to-refresh | Test online recovery |
| 9 | Background app for 5 minutes, return | Test stale data handling |
| 10 | Observe: no crash, correct role-based tabs, data loads | — |

---

## Category 3: Volunteer Screens

### Session 1 — Task Management Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Open VolunteerTasks, view "Available Tasks" | Baseline state |
| 2 | Tap "Accept" on a task, immediately tap another task | Test rapid accept attempts |
| 3 | Accept a task, switch to "My Tasks" tab | Test tab state after mutation |
| 4 | On a task in "in_progress", tap "Complete" 5 times rapidly | Test double-complete |
| 5 | Complete a task, verify it moves to completed section | Test status transition UI |
| 6 | Try to accept an already-accepted task | Test error handling |
| 7 | Open TaskDetail, scroll timeline, tap Back | Test detail view stress |
| 8 | Accept task, immediately navigate to Leaderboard | Test concurrent navigation |
| 9 | Open Impact screen, verify stats updated after completion | Test stats refresh |
| 10 | Observe: no crash, task states correct, no duplicate accepts | — |

### Session 2 — Campaign Interaction Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Open Campaigns tab, scroll through all campaigns | Baseline state |
| 2 | Tap "Join" on a campaign, immediately tap another | Test rapid join attempts |
| 3 | Join a campaign, navigate to "My Campaigns" | Test tab state after join |
| 4 | Open campaign detail, scroll through participants | Test participant list scroll |
| 5 | Try to join a full campaign | Test capacity error handling |
| 6 | Try to join an already-joined campaign | Test duplicate join error |
| 7 | Leave a campaign (if supported), rejoin | Test leave/rejoin flow |
| 8 | Open campaign with no participants | Test empty state |
| 9 | Switch between Discover and My Campaigns 10 times | Test tab switching stress |
| 10 | Observe: no crash, correct campaign states, participant counts correct | — |

### Session 3 — Leaderboard and Impact

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Open Leaderboard screen | Baseline state |
| 2 | Pull-to-refresh 10 times | Test refresh stress |
| 3 | Scroll leaderboard to bottom | Test long list scroll |
| 4 | Tap on own entry (if tappable) | Test self-highlighting |
| 5 | Open Impact screen | Baseline state |
| 6 | Verify category breakdown chart renders | Test chart rendering |
| 7 | Verify monthly chart renders with data | Test chart data |
| 8 | Switch to Profile, check stats match Impact screen | Test data consistency |
| 9 | Log out, log back in, verify Leaderboard/Impact still work | Test re-authentication |
| 10 | Observe: no crash, charts render, data consistent across screens | — |

---

## Category 4: Admin Portal Screens

### Session 1 — Dashboard Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Open Admin Dashboard | Baseline state |
| 2 | Refresh browser 10 times rapidly | Test page reload stress |
| 3 | Click all stat cards rapidly | Test click handling |
| 4 | Navigate to Tasks, then back to Dashboard 5 times | Test navigation stress |
| 5 | Open Analytics page, click all chart tabs | Test chart switching |
| 6 | Export CSV on Tasks page | Test export functionality |
| 7 | Export PDF on Analytics page | Test PDF generation |
| 8 | Navigate to Users page, search with 200-char query | Test search stress |
| 9 | Open user profile, navigate back | Test profile navigation |
| 10 | Observe: no crash, data loads, exports download | — |

### Session 2 — CRUD Operations Stress

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Navigate to Campaigns page | Baseline state |
| 2 | Click "Create Campaign" | Open create form |
| 3 | Fill form with valid data, submit | Test creation |
| 4 | Immediately click "Create" again | Test double-submit |
| 5 | Edit a campaign title, save | Test update |
| 6 | Delete a campaign, confirm | Test deletion |
| 7 | Navigate to Requests page | Test page switch |
| 8 | Filter by status, then clear filter | Test filter toggle |
| 9 | Search by keyword, clear search | Test search toggle |
| 10 | Observe: no crash, CRUD operations complete, lists refresh | — |

### Session 3 — Login and Session

| Step | Action | Purpose |
|------|--------|---------|
| 1 | Open Admin Portal login page | Baseline state |
| 2 | Enter wrong credentials 3 times | Test error handling |
| 3 | Enter correct credentials, login | Test successful login |
| 4 | Open browser dev tools, clear localStorage | Test session loss |
| 5 | Refresh page — should redirect to login | Test session expiry |
| 6 | Login again, open multiple tabs | Test multi-tab session |
| 7 | In one tab, log out | Test logout propagation |
| 8 | In other tab, try to access a page | Test unauthorized access |
| 9 | Login as citizen (wrong role for admin portal) | Test role-based access |
| 10 | Observe: no crash, correct redirects, role enforcement | — |

---

## Defect Reporting Format

| Field | Description |
|-------|-------------|
| **Defect ID** | MONKEY-XXX |
| **Session** | Category + Session number |
| **Step** | Step number where defect was observed |
| **Severity** | Critical / High / Medium / Low |
| **Description** | What happened vs. what was expected |
| **Reproduction** | Exact steps to reproduce |
| **Status** | Open (defects are never fixed during testing) |
