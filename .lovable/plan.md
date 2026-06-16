# Phase 3 + Phase B: Attendance/Leave, Payroll, Reporting

Massive scope. Breaking into ordered milestones so each lands as a reviewable, working slice. I'll execute sequentially after approval.

## Milestone 1 — Verify & finish Staff Dashboard KPIs + Interactive Calendar

**KPI cards (exactly 7, live data):**
Attendance Rate, Present Days, Absent Days, Late Arrivals, Leave Days, Pending Tasks, Pending Requests — all for current month, using `KpiCard` (gradient, hover lift, skeleton, Lucide icon, mobile 2-col grid). Extend `getStaffDashboardStats` to return all 7 counts in one round-trip.

**Interactive AttendanceCalendar component:**
- `react-day-picker` (already in deps via shadcn calendar) with custom day modifiers
- Prev/next month, "Today" button, month + year dropdown selectors
- Day color dots: green=present, yellow=late/incomplete, red=absent, blue=approved leave, orange=sick leave, grey=no record
- Click day → side sheet/dialog with clock-in/out, status, late flag, notes, leave details
- New server fn `getStaffAttendanceMonth({ year, month })` joining `attendance_records` + approved `leave_requests`

## Milestone 2 — Refactor Attendance & Leave pages off mock data

- `src/routes/_authenticated/attendance.tsx` + `AttendancePage.tsx`: replace `mockData` with server fns `listAttendance({ filters })`, `clockIn`, `clockOut`, `markAttendance` (HR override). Real table view + same calendar component reused. RLS already in place.
- `src/routes/_authenticated/leave.tsx` + `LeavePage.tsx`: server fns `listLeaveRequests`, `createLeaveRequest`, `approveLeaveRequest`, `rejectLeaveRequest`, `cancelLeaveRequest`. Status filters, mobile cards, approval modal with reason → audit log.
- Remove now-unused exports from `src/lib/mockData.ts` (keep file only if other features still need it; otherwise delete).

## Milestone 3 — Salary Structure setup

**New tables (migration):**
- `salary_structures` (user_id unique, gross_monthly, late_penalty, half_day_rate, deduct_missing_clockout bool, tax_type enum, tax_value, payment_method enum, bank_name, bank_account_name, bank_account_number_encrypted, working_days_per_month int default 22)
- `salary_allowances` (structure_id, label, amount) — line items
- `salary_deduction_rules` (structure_id, label, per_unit_amount, applies_to enum: absent_day | late | half_day | custom)

RLS: staff can read their own; HR/Admin/Super Admin full access. Founder protection irrelevant here.

**UI:** `/payroll/salary-structures` route (HR/Admin/Super Admin only). List of all staff with status badge + "Set Up" / "Edit" button. Setup form is a multi-section dialog/page with allowance + deduction line-item editors.

## Milestone 4 — Payroll engine, preview, approval, payslips

**New tables:**
- `payroll_runs` (period_year, period_month unique-together, status enum draft|in_review|approved|paid, total_net, approved_by, approved_at)
- `payroll_line_items` (run_id, user_id, gross, allowances_total, absent_days, late_count, half_days, missing_clockouts, deductions_total, tax, net_pay, adjustments jsonb, locked bool)
- `payroll_adjustments` (line_item_id, field, old_value, new_value, reason, actor_id) — audit trail
- `payslips` (user_id, run_id unique-together, reference_no unique, pdf_storage_path, issued_at)
- `expense_reports` shell (id, requester_id, amount, category, status enum, ...) — empty state only; populated in Phase C

**Server fns:**
- `generatePayrollPreview({ year, month })` — pulls attendance + structures, computes per-staff breakdown, returns DTO (no write)
- `savePayrollDraft`, `adjustLineItem({ id, field, value, reason })`, `approvePayroll({ runId })` (locks + generates payslips), `markPayrollPaid`
- `getPayrollRun({ runId })`, `listPayrollRuns`
- `renderPayslipPdf({ payslipId })` — `pdf-lib` worker-safe, branded header (gold #C9A84C, coffee #4B2E1E), masked bank (last 4), unique ref `ES-PAY-{YYYYMM}-{6digit}`
- `emailPayslip({ payslipId })` — stubbed until email provider chosen (button disabled w/ tooltip "Email provider not configured")

**UI routes:**
- `/payroll` — Payroll Dashboard (status, total, dept breakdown, month selector, CSV/PDF export)
- `/payroll/run/$runId` — Preview/Adjust/Approve screen
- `/payroll/payslips` — staff view of own payslips; HR sees all

Formula:
```text
daily_rate    = gross / working_days_per_month
net_pay       = gross
              + sum(allowances)
              - (absent_days × daily_rate)
              - (late_count × late_penalty)
              - (half_days × 0.5 × daily_rate)
              - (missing_clockouts × deduction if enabled)
              - tax(gross or fixed)
```

## Milestone 5 — Reporting dashboard

`/reports` rebuilt with tabs: **Attendance | Payroll | Expenses**. Role-gated. All data via new aggregation server fns (`getAttendanceReport`, `getPayrollReport`, `getExpenseReport`) accepting `{ from, to, departmentId? }`. Date-range presets (this month / last month / custom). Recharts for trends. Loading + empty + error states everywhere. CSV + branded PDF export per report using shared `pdf-lib` renderer.

## Technical notes

- Bank account numbers stored encrypted via pgcrypto + service-role-only RPC; UI only ever shows last 4.
- All new public-schema tables get `GRANT` + RLS + policies in same migration (super_admin full; HR/admin per role; staff own rows only).
- Audit log entries on: salary changes, payroll approval, line-item adjustments, payslip email.
- PDF rendering uses the worker-safe `pdf-lib` engine planned in Phase 4; I'll introduce it in Milestone 4.

## Open questions before I start

1. Working days per month: default to 22, but should HR be able to override per-month (holidays) or only per-structure?
2. Tax — single flat percentage/fixed is fine, or do you need PAYE-style brackets?
3. Payslip emailing — confirm I should stub the button until you pick an email provider (Resend recommended), or hold Milestone 4 until provider is wired.
4. Bank account number — store encrypted as proposed (visible only as last-4), or plain text since this is internal-only?
