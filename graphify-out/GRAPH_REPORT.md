# Graph Report - WS101-PROJECT  (2026-12-01)

## Corpus Check
- 23 files · ~10,412 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 125 nodes · 333 edges · 14 communities (7 shown, 7 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 21 edges (avg confidence: 0.84)
- Token cost: 104,686 input · 0 output

## Community Hubs (Navigation)
- Sign-in Page & API Client
- Admin Offices & Requirements CRUD
- Clearances API & Auth
- Admin Dashboard & DOM Helpers
- Staff & Student Workflows
- Input Validation & Users API
- Dashboard Page & Concepts

## God Nodes (most connected - your core abstractions)
1. `el()` - 34 edges
2. `api()` - 29 edges
3. `toast()` - 22 edges
4. `openFormModal()` - 16 edges
5. `emptyRow()` - 15 edges
6. `requirementsPanel()` - 14 edges
7. `usersPanel()` - 13 edges
8. `officesPanel()` - 12 edges
9. `showError()` - 11 edges
10. `json_error()` - 9 edges

## Surprising Connections (you probably didn't know these)
- `read_user_input()` --calls--> `v_enum()`  [INFERRED]
  api/users.php → includes/validate.php
- `read_user_input()` --calls--> `v_int()`  [INFERRED]
  api/users.php → includes/validate.php
- `read_user_input()` --calls--> `v_password()`  [INFERRED]
  api/users.php → includes/validate.php
- `list_requests()` --calls--> `db()`  [INFERRED]
  api/clearances.php → includes/db.php
- `read_user_input()` --calls--> `fail_if_errors()`  [INFERRED]
  api/users.php → includes/validate.php

## Import Cycles
- None detected.

## Hyperedges (group relationships)
- **Sign-in/Registration UI Flow** — public_index_auth_tabs, public_index_login_form, public_index_register_form, public_index_toasts, public_js_login [INFERRED 0.85]

## Communities (14 total, 7 thin omitted)

### Community 0 - "Sign-in Page & API Client"
Cohesion: 0.14
Nodes (21): index.html (ClearTrack Sign-in Page), Login/Register Tablist, login-form (email, password), Password Policy (8-72 chars, letter + number), register-form (full_name, email, student_no, password, confirm), Student Number Format YYYY-NNNNN, toasts container (aria-live), ApiError (+13 more)

### Community 1 - "Admin Offices & Requirements CRUD"
Cohesion: 0.27
Nodes (19): actionBtn(), confirmDelete(), officesPanel(), draw(), load(), openForm(), panelCard(), requirementsPanel() (+11 more)

### Community 2 - "Clearances API & Auth"
Cohesion: 0.19
Nodes (12): list_requests(), status_filter(), current_user(), json_error(), json_response(), read_json(), require_login(), require_method() (+4 more)

### Community 3 - "Admin Dashboard & DOM Helpers"
Cohesion: 0.31
Nodes (16): overview(), draw(), panelFor(), progressRow(), render(), select(), TABS, el() (+8 more)

### Community 4 - "Staff & Student Workflows"
Cohesion: 0.32
Nodes (12): confirmDialog(), formatDate(), pill(), toast(), approve(), reject(), row(), STATUS_OPTIONS (+4 more)

### Community 5 - "Input Validation & Users API"
Cohesion: 0.29
Nodes (9): read_user_input(), fail_if_errors(), require_query_id(), v_email(), v_enum(), v_int(), v_password(), v_string() (+1 more)

### Community 6 - "Dashboard Page & Concepts"
Cohesion: 0.21
Nodes (10): dashboard.html (ClearTrack Dashboard page), #app main container, #modal dialog, Dashboard topbar (user-name, role-badge, logout-btn), Auth Brand Section (ClearTrack feature list), Office-by-office Clearance Checklist, Roles: Student, Staff, Admin, app (+2 more)

## Knowledge Gaps
- **5 isolated node(s):** `index.html (ClearTrack Sign-in Page)`, `toasts container (aria-live)`, `Student Number Format YYYY-NNNNN`, `Password Policy (8-72 chars, letter + number)`, `Office-by-office Clearance Checklist`
  These have ≤1 connection - possible missing edges. (Counts symbols only; 28 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api()` connect `Admin Offices & Requirements CRUD` to `Sign-in Page & API Client`, `Admin Dashboard & DOM Helpers`, `Staff & Student Workflows`, `Dashboard Page & Concepts`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **What connects `index.html (ClearTrack Sign-in Page)`, `toasts container (aria-live)`, `Student Number Format YYYY-NNNNN` to the rest of the system?**
  _5 weakly-connected nodes found - possible missing edges._
- **Should `Sign-in Page & API Client` be split into smaller, more focused modules?**
  _Cohesion score 0.13768115942028986 - nodes in this community are weakly interconnected._
- **Why does `el()` connect `Admin Dashboard & DOM Helpers` to `Sign-in Page & API Client`, `Admin Offices & Requirements CRUD`, `Staff & Student Workflows`?**
  _High betweenness centrality (0.071) - this node is a cross-community bridge._
- **Why does `toast()` connect `Staff & Student Workflows` to `Sign-in Page & API Client`, `Admin Offices & Requirements CRUD`, `Admin Dashboard & DOM Helpers`, `Dashboard Page & Concepts`?**
  _High betweenness centrality (0.070) - this node is a cross-community bridge._