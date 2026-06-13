
# Eden Shelters Staff Portal — Production Refactor Plan

Big scope, so I'll split into 5 phases and ship them in order. Each phase ends in a usable app; nothing is left half-wired.

## Phase 1 — Branding, Founder Flag, Greeting, Mobile Nav

**Branding**
- Rename `EdenCore` / `Eden Core` → `Eden Shelters Staff Portal` everywhere (route `head()` titles, sidebar, AppLayout, auth page, change-password, reports placeholder, toasts).
- Add brand logo asset (uploaded via `lovable-assets`) and use it in: login page, top nav, sidebar header, mobile nav header, generated PDFs.
- Add `<EdenLogo />` component for consistent placement (wordmark + mark variants).

**Founder account (replaces hardcoded email check)**
- Migration: add `profiles.is_founder boolean not null default false`.
- Backfill: set `is_founder = true` for `moekingsworth@gmail.com`.
- DB trigger `protect_founder_account`: blocks UPDATE/DELETE on the founder's `user_roles` row that would remove `super_admin`, and blocks `profiles.employment_status` change away from `active` for the founder. Only `service_role` bypasses (no app code path exposes service_role, so it's effectively immutable from the app).
- Add `is_founder()` SQL helper and guards in `adminSetRole`/`adminSetStatus`/`adminSetPermissions` server fns to throw early with a clear message.
- UI: hide demote/suspend/permission-strip buttons on the founder row.

**Greeting**
- New `useGreeting(fullName)` hook → `Good {Morning|Afternoon|Evening}, {firstName} 👋` using local `Date().getHours()`. First name = first token of `full_name`.
- Wire into StaffDashboard, ExecHRDashboard, SuperAdminDashboard.

**Mobile nav active state bug**
- Inspect `AppLayout` mobile nav: replace string-prefix `isActive` with exact match for `/my-dashboard` and `/profile` so only one item is active at a time. Use TanStack `useRouterState` pathname.

## Phase 2 — Remove dummy data, Real KPIs, Dashboard redesign

**Schema additions (one migration)**
- `attendance_records(user_id, work_date, clock_in, clock_out, status enum[present|late|absent|leave|sick_leave], notes, leave_request_id null)` — unique (user_id, work_date).
- `leave_requests(user_id, leave_type enum[annual|sick|unpaid|other], start_date, end_date, reason, status enum[pending|approved|rejected], reviewed_by, reviewed_at)`.
- All tables: GRANTs, RLS (self read/write own; HR/admin read all; approvers update status).

**Replace `src/lib/mockData.ts` consumers**
- Dashboards/Attendance/Tasks/Finance/Payroll/Reports stop importing mock data.
- Each KPI tile renders: skeleton while loading → empty state ("No records yet") → real number from server fn.

**Dashboard redesign**
- New `KpiCard` with subtle gradient, hover lift (Tailwind), lucide icon, loading skeleton, mobile-first 2-col grid (`grid-cols-2 lg:grid-cols-4`).
- Tiles: Attendance Rate, Present, Absent, Late, Leave Days, Pending Tasks, Pending Requests — values from new server fns aggregating `attendance_records`, `leave_requests`, `tasks`, `expense_requests` (Phase 3).

## Phase 3 — Attendance Calendar + Finance Workflow

**Calendar**
- New `<AttendanceCalendar>` (react-day-picker, already installed) with prev/next month, month + year `<Select>`, "Today" button.
- Day cell colored by status (Green/Yellow/Red/Blue/Orange/Grey).
- Click day → side sheet showing clock-in/out, status, notes, linked leave request.

**Finance workflow**
- Schema: `expense_requests(submitter_id, title, amount_cents, currency, description, status enum[draft|submitted|finance_review|finance_approved|finance_rejected|ceo_approved|payment_confirmed|receipt_uploaded|completed|cancelled], finance_reviewer_id, ceo_id, receipt_url, ...)` plus `expense_request_events(request_id, actor_id, from_status, to_status, note)` for audit.
- Server fns gated by permissions: `finance.submit`, `finance.approve`, `finance.reject`, `finance.release_funds`, `finance.upload_receipt`.
- UI: stage-aware action buttons; timeline of events; everything mirrored into `audit_logs`.

## Phase 4 — Document Engine (PDFs)

Single PDF engine using **pdf-lib** (Worker-safe; pure JS).
- `src/lib/pdf/` with `renderPayslip`, `renderInvoice`, `renderInvoiceReceipt`, `renderSalesReceipt`, `renderPurchaseForm`. Each accepts a typed DTO and returns `Uint8Array`.
- Shared `brandedHeader()` (logo + company block) and `brandedFooter()` matching the four uploaded templates (I'll parse them with `document--parse_document` and mirror the layout/fields).
- Editable forms in-app → preview → download. Generated PDFs written to `/mnt/documents` for ad-hoc admin generation, or streamed from a server route for end-user downloads.

## Phase 5 — Purchase Forms, Revenue, Receipts, Reporting

**Schema**
- `purchase_forms(client_name, client_contact, items jsonb, total_cents, status enum[pending_payment|payment_confirmed|receipted|cancelled], created_by, confirmed_by, confirmed_at)`.
- `receipts(receipt_number unique, kind enum[sales|invoice|walk_in], purchase_form_id null, customer_name, customer_contact, amount_cents, payment_method enum[cash|bank_transfer|pos|cheque|other], issued_by, issued_at, pdf_url null, notes)`.
- `revenue_entries(receipt_id unique, customer_name, product, amount_cents, recorded_at, staff_id, payment_method)` — populated by trigger when a receipt is created (or by server fn for walk-ins).

**Workflows**
- Purchase form → Confirm Payment → auto-generate receipt → revenue row created in same transaction → "Download PDF" / "Reprint" / "Email" actions.
- Walk-in receipt: standalone form → save → generate PDF → revenue row.
- Receipt numbering: `ES-{YYYY}-{6-digit sequence}` from a Postgres sequence.

**Reporting page**
- Revenue (daily/weekly/monthly/annual), Expenses by status, Payroll month view, Attendance stats — server-fn aggregations, mobile-friendly cards + table at `md+`.

---

## Technical notes

- All new tables follow the public-schema GRANT + RLS rules; service_role granted; anon never granted.
- Founder protection lives in DB triggers — no application-level allowlist of the email.
- PDFs use `pdf-lib` (no native deps, runs on Cloudflare Workers).
- Calendar uses the existing `react-day-picker` (already a dep via shadcn calendar).
- Mobile-first: every new page stacks to cards on `<md`, table/grid on `md+`.
- No new edge functions — all server logic via `createServerFn` + admin client per house rules.

## Open questions before I start

1. Should the founder protection also block other super_admins from editing the founder's profile fields (full_name, email, phone), or only role/status/permissions?
2. Email-receipt action in Phase 5 — do you want it wired now (needs a transactional email provider like Resend; I'd add it as a connector) or stub the button until you pick a provider?
3. Currency for invoices/receipts/payroll — NGN (₦) only, or multi-currency?
