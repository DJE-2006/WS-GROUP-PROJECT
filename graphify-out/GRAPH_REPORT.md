# Graph Report - WS101-PROJECT  (2026-11-30)

## Corpus Check
- Corpus is ~11,198 words - fits in a single context window. You may not need a graph.

## Summary
- 123 nodes · 330 edges · 15 communities (8 shown, 7 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.83)
- Token cost: 94,605 input · 0 output

## Community Hubs (Navigation)
- Admin Offices & Requirements CRUD
- HTML Pages & Auth Concepts
- Admin Dashboard & DOM Helpers
- API Client & Login Forms
- Staff & Student Workflows
- Input Validation & Users API
- Auth & JSON Responses
- Clearances API & Database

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
- **Sign-in/registration auth flow** — public_index, public_index_login_form, public_index_register_form, public_js_login, public_index_password_policy [INFERRED 0.85]

## Communities (15 total, 7 thin omitted)

### Community 0 - "Admin Offices & Requirements CRUD"
Cohesion: 0.27
Nodes (19): actionBtn(), confirmDelete(), officesPanel(), draw(), load(), openForm(), panelCard(), requirementsPanel() (+11 more)

### Community 1 - "HTML Pages & Auth Concepts"
Cohesion: 0.15
Nodes (13): css/style.css, dashboard.html (ClearTrack Dashboard page), #app main container, #modal dialog, Dashboard topbar (user-name, role-badge, logout-btn), index.html (ClearTrack Sign in page), ClearTrack feature summary (auth-brand), ClearTrack student clearance tracking system (+5 more)

### Community 2 - "Admin Dashboard & DOM Helpers"
Cohesion: 0.31
Nodes (16): overview(), draw(), panelFor(), progressRow(), render(), select(), TABS, el() (+8 more)

### Community 3 - "API Client & Login Forms"
Cohesion: 0.21
Nodes (14): ApiError, buildInput(), clearFieldErrors(), openFormModal(), readValues(), showFieldErrors(), showFormAlert(), STATUS_LABEL (+6 more)

### Community 4 - "Staff & Student Workflows"
Cohesion: 0.32
Nodes (12): confirmDialog(), formatDate(), pill(), toast(), approve(), reject(), row(), STATUS_OPTIONS (+4 more)

### Community 5 - "Input Validation & Users API"
Cohesion: 0.29
Nodes (9): read_user_input(), fail_if_errors(), require_query_id(), v_email(), v_enum(), v_int(), v_password(), v_string() (+1 more)

### Community 6 - "Auth & JSON Responses"
Cohesion: 0.33
Nodes (8): current_user(), json_error(), json_response(), read_json(), require_login(), require_method(), require_role(), server_error()

### Community 7 - "Clearances API & Database"
Cohesion: 0.38
Nodes (4): list_requests(), status_filter(), config(), db()

## Knowledge Gaps
- **1 isolated node(s):** `ClearTrack student clearance tracking system`
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 26 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **7 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `api()` connect `Admin Offices & Requirements CRUD` to `HTML Pages & Auth Concepts`, `Admin Dashboard & DOM Helpers`, `API Client & Login Forms`, `Staff & Student Workflows`?**
  _High betweenness centrality (0.112) - this node is a cross-community bridge._
- **What connects `ClearTrack student clearance tracking system` to the rest of the system?**
  _1 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `HTML Pages & Auth Concepts` be split into smaller, more focused modules?**
  _Cohesion score 0.14705882352941177 - nodes in this community are weakly interconnected._
- **Why does `el()` connect `Admin Dashboard & DOM Helpers` to `Admin Offices & Requirements CRUD`, `API Client & Login Forms`, `Staff & Student Workflows`?**
  _High betweenness centrality (0.073) - this node is a cross-community bridge._
- **Why does `toast()` connect `Staff & Student Workflows` to `Admin Offices & Requirements CRUD`, `HTML Pages & Auth Concepts`, `Admin Dashboard & DOM Helpers`, `API Client & Login Forms`?**
  _High betweenness centrality (0.066) - this node is a cross-community bridge._