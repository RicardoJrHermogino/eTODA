# eTODA — Development Phases
### Ordered Build Plan from Infrastructure to AI-Powered Features
Prepared for LGU Proposal | Digital TODA Management & Fair Queue-Based Ride Booking System
DRAFT v1.0

---

# Overview

The eTODA platform is built in four ordered phases. Each phase produces working, testable software that can be demonstrated to LGU stakeholders. No phase begins until the previous phase is stable and verified. Phase 1 is the MVP for LGU pilot.

| Phase   | Name                          | Duration    | Goal                                                                  |
|---------|-------------------------------|-------------|-----------------------------------------------------------------------|
| Phase 1 | Foundation & MVP              | Weeks 1–12  | Fully functional pilot system ready for single-TODA LGU deployment   |
| Phase 2 | AI Features & GPS             | Weeks 13–20 | AI meeting summaries, analytics, GPS tracking, QR attendance         |
| Phase 3 | Multi-TODA & LGU Dashboard    | Weeks 21–28 | Multi-TODA management, federation, LGU reporting portal              |
| Phase 4 | Smart Optimization            | Weeks 29–36 | Predictive demand, smart dispatch, digital franchise management       |

NOTE: All Phase 1 infrastructure runs on zero-cost services: Neon PostgreSQL, Cloudflare R2, Resend, Upstash Redis, and Groq/Gemini (Phase 2). This supports an LGU pilot without requiring budget approval for infrastructure costs.

---

# Phase 1 — Foundation & MVP (Weeks 1–12)

Goal: Deliver a fully working eTODA system for a single TODA pilot — covering auth, queue, booking, dispatch, attendance, dues, and announcements.

---

## Sprint 1 — Infrastructure & Auth (Weeks 1–2)
**Focus:** Project Setup, Database Schema & Authentication

Tasks:
1. Initialize monorepo: Next.js 14 (web), NestJS (API), Flutter (mobile), PostgreSQL/Drizzle ORM.
2. Configure free-tier services: Neon DB, Cloudflare R2, Resend, Upstash Redis.
3. Design and migrate full database schema: users, TODAs, drivers, bookings, queue, attendance, dues, announcements.
4. Implement Better Auth: registration, login, email verification, forgot password, JWT sessions.
5. Build role-based access control middleware (Passenger, Driver, Officer, Admin).
6. Set up CI/CD pipeline and deployment to Vercel/Render free tier.
7. Implement Privacy Notice consent flow (RA 10173 compliance).

DELIVERABLE: Deployed auth system with all four roles. Users can register, verify email, and log in.

---

## Sprint 2 — TODA & Driver Management (Weeks 3–4)
**Focus:** TODA Registration, Approval, and Driver Onboarding
**Depends on:** Sprint 1

Tasks:
1. Build TODA registration application form with document upload (Cloudflare R2).
2. Build Admin dashboard for reviewing and approving/rejecting TODA applications.
3. Implement TODA status lifecycle (Pending, Under Review, Approved, Rejected, Suspended, Archived).
4. Build Driver registration form with TODA selection (only Approved TODAs shown).
5. Build Officer dashboard for reviewing and approving/rejecting driver applications.
6. Implement driver profile management and suspension controls.
7. Send email notifications on application status changes (Resend).

DELIVERABLE: Administrators can onboard TODAs. Officers can approve drivers. No driver can join an unapproved TODA.

---

## Sprint 3 — Queue Management Engine (Weeks 5–6)
**Focus:** Live Queue, Rotation Logic, and Officer Controls
**Depends on:** Sprint 2

Tasks:
1. Build queue data structure in PostgreSQL with ordered positions per TODA.
2. Implement driver online/offline toggle — online status adds driver to queue bottom.
3. Implement automatic queue rotation: completed trip moves driver to queue bottom.
4. Implement pass logic: pass retains queue position, logs event.
5. Build real-time queue display for Officer dashboard (polling or WebSocket).
6. Build Officer queue override function with written reason and audit log.
7. Build queue history view for Officers.

DELIVERABLE: Live, functional queue system. Officers can monitor and override. Drivers can see their position.

---

## Sprint 4 — Passenger Booking & Dispatch Engine (Weeks 7–8)
**Focus:** Booking Creation, Dispatch, and Ride Lifecycle
**Depends on:** Sprint 3

Tasks:
1. Build passenger booking form: TODA selection, pickup, destination, fare estimate display.
2. Implement fare calculation engine: base fare + per-km rate + optional zone flat fares.
3. Build dispatch engine: identify first online driver in queue, send booking request.
4. Implement 60-second timeout per driver — auto-advance to next driver on timeout.
5. Implement accept/pass flow with queue update logic.
6. Implement Unserved state when all drivers pass or time out.
7. Build driver booking request screen with accept/pass buttons and countdown timer.
8. Build trip lifecycle: Assigned → Started → Completed.
9. Build passenger booking status screen with real-time updates.
10. Build ride history for both passenger and driver.

DELIVERABLE: End-to-end ride booking functional. Passenger can book, dispatch engine routes to queue, driver accepts, trip completes.

---

## Sprint 5 — Attendance, Dues & Announcements (Weeks 9–10)
**Focus:** Attendance Management, Dues Payment, and Announcements
**Depends on:** Sprint 4

Tasks:
1. Build driver Check In / Check Out with timestamp recording.
2. Build Officer attendance dashboard and manual attendance edit with audit log.
3. Generate monthly attendance reports per driver.
4. Build TODA dues configuration: types, amounts, due dates, grace periods, penalty rules.
5. Auto-generate monthly dues entries for all active drivers.
6. Build driver dues view: outstanding balance, breakdown, payment history.
7. Build payment submission form: amount, date, method, proof-of-payment image upload.
8. Build Officer payment verification dashboard: view proof image, approve/reject.
9. Implement penalty management: add penalty with reason, waive with justification.
10. Build announcement creation with pin toggle and push notification via in-app system.

DELIVERABLE: Attendance, dues, and announcements fully functional. Officers can verify payments, manage penalties, and post pinned announcements.

---

## Sprint 6 — Notifications, Ratings & Testing (Weeks 11–12)
**Focus:** Notifications, Ratings, Reports, QA & Pilot Prep
**Depends on:** Sprint 5

Tasks:
1. Finalize in-app notification system for all trigger events (booking, queue, dues, announcements).
2. Implement email notification triggers: dues reminders, payment approvals, account actions.
3. Build passenger driver rating flow (1–5 stars + optional feedback) post-trip.
4. Build Officer reports dashboard: total drivers, active, online, bookings, trips, attendance rate, dues collection rate.
5. Build pass statistics report per driver.
6. Conduct full end-to-end QA across all user roles.
7. Fix critical bugs. Document known limitations.
8. Prepare pilot deployment checklist and LGU demo script.

DELIVERABLE: Phase 1 MVP complete. System is deployable for single-TODA LGU pilot demonstration.

---

# Phase 2 — AI Features, GPS & QR Attendance (Weeks 13–20)

Goal: Add AI-powered meeting summaries, analytics assistant, GPS live tracking, and QR code attendance.

---

## Sprint 7 — AI Meeting Summaries (Weeks 13–14)
**Focus:** AI Meeting Audio Upload & Summary Generation
**Depends on:** Phase 1 complete

Tasks:
1. Build Officer meeting upload interface for audio recordings.
2. Integrate Groq Whisper API for audio transcription (free tier).
3. Implement Claude/Groq LLM prompt pipeline to generate: summary, action items, key decisions.
4. Build meeting summary viewer with download option.
5. Store transcripts and summaries in Cloudflare R2.

DELIVERABLE: Officers can upload a meeting recording and receive an AI-generated summary with action items.

---

## Sprint 8 — AI Analytics Assistant (Weeks 15–16)
**Focus:** Natural Language Analytics Queries
**Depends on:** Sprint 7

Tasks:
1. Integrate Gemini Embeddings for vectorizing analytics data.
2. Build AI assistant interface for Officers: natural language query input.
3. Implement query-to-SQL pipeline for questions like:
   - Which drivers have unpaid dues?
   - How many rides were completed today?
   - Which driver passed the most bookings?
4. Display results in structured format alongside the query.
5. Implement safety guardrails: restrict queries to TODA-scoped data only.

DELIVERABLE: Officers can ask plain-language questions about their TODA operations and receive accurate answers.

---

## Sprint 9 — GPS Tracking (Weeks 17–18)
**Focus:** Live Driver Location Tracking
**Depends on:** Sprint 4

Tasks:
1. Evaluate and integrate a free-tier GPS/mapping API (OpenStreetMap + Leaflet).
2. Build driver location broadcast on active trip via WebSocket.
3. Build passenger trip tracking screen — shows driver moving toward pickup.
4. Build Officer live map view — shows online drivers and active trips.
5. Ensure GPS is only active during active trips (battery/privacy consideration).

DELIVERABLE: Passengers can track their driver in real time during an active trip.

---

## Sprint 10 — QR Attendance & Phase 2 Polish (Weeks 19–20)
**Focus:** QR Code Check-In and Phase 2 Finalization
**Depends on:** Sprint 6

Tasks:
1. Generate unique QR codes per driver for attendance check-in.
2. Build Officer QR scanner interface for terminal attendance scanning.
3. Maintain manual check-in as fallback for drivers without QR.
4. Conduct Phase 2 QA and regression testing.
5. Update LGU documentation and demo materials.

DELIVERABLE: Phase 2 complete. QR attendance, AI summaries, AI assistant, and GPS tracking all operational.

---

# Phase 3 — Multi-TODA & LGU Dashboard (Weeks 21–28)

Goal: Expand platform to manage multiple TODAs, introduce LGU-facing reporting, and support TODA federation management.

---

## Sprint 11 — Multi-TODA Architecture (Weeks 21–22)
**Focus:** Platform Scaling for Multiple TODAs
**Depends on:** Phase 2 complete

Tasks:
1. Audit and optimize database queries for multi-TODA load.
2. Build cross-TODA passenger booking: passenger can book from any TODA serving their area.
3. Build TODA federation grouping for municipal/city-level management.
4. Implement per-TODA data isolation — Officers can only access their own TODA data.
5. Build Administrator multi-TODA monitoring dashboard.

DELIVERABLE: Platform supports multiple TODAs simultaneously with proper data isolation.

---

## Sprint 12 — LGU Dashboard & Reporting (Weeks 23–24)
**Focus:** LGU Portal and Government Reporting
**Depends on:** Sprint 11

Tasks:
1. Build dedicated LGU Liaison user role with read-only access.
2. Build LGU dashboard: total TODAs, active drivers, rides completed, dues compliance rates.
3. Build exportable reports for LGU submission: TODA performance, driver statistics, booking data.
4. Implement date-range filters and per-TODA drill-down.
5. Build automated monthly report generation and email delivery to LGU contacts.

DELIVERABLE: LGU liaisons can log in and view platform-wide reports without accessing sensitive driver data.

---

## Sprint 13 — Passenger App Expansion (Weeks 25–26)
**Focus:** Enhanced Passenger Mobile Experience
**Depends on:** Sprint 4

Tasks:
1. Build native Flutter passenger app (if web-only in Phase 1).
2. Add favorite TODAs and saved locations.
3. Build ride scheduling (book for a future time).
4. Implement passenger trip cancellation with reason.

DELIVERABLE: Passenger experience is fully native mobile with saved preferences and scheduling.

---

## Sprint 14 — Phase 3 QA & Documentation (Weeks 27–28)
**Focus:** QA, Documentation, and Phase 3 Release
**Depends on:** Sprint 13

Tasks:
1. Full regression testing across all modules.
2. Performance testing for multi-TODA load.
3. Update all API and user documentation.
4. Prepare LGU rollout materials and training guides.

DELIVERABLE: Phase 3 complete. Platform ready for multi-TODA municipal deployment.

---

# Phase 4 — Smart Optimization & Digital Franchise (Weeks 29–36)

Goal: Introduce predictive demand analytics, smart dispatch optimization, and digital franchise management.

---

## Sprint 15 — Predictive Demand Analytics (Weeks 29–30)
**Focus:** Demand Forecasting & Peak Hour Intelligence
**Depends on:** Phase 3 complete

Tasks:
1. Build historical booking data pipeline for demand analysis.
2. Implement time-series analysis for peak hour identification per TODA.
3. Build demand forecast dashboard for Officers: predicted busy hours, suggested queue size.
4. Build seasonal demand pattern viewer.

DELIVERABLE: Officers can view predicted busy periods and plan driver schedules accordingly.

---

## Sprint 16 — Smart Dispatch Optimization (Weeks 31–32)
**Focus:** Optimized Booking Dispatch Engine
**Depends on:** Sprint 15

Tasks:
1. Evaluate fairness-preserving dispatch optimizations (beyond simple queue order).
2. Implement configurable dispatch strategies per TODA (pure queue, hybrid).
3. Build dispatch analytics: average response time, timeout rate, pass rate trends.
4. A/B test dispatch strategies with Officer-controlled rollout.

DELIVERABLE: Dispatch engine is configurable and measurably more efficient while preserving fairness principles.

---

## Sprint 17 — Digital Franchise Management (Weeks 33–34)
**Focus:** Franchise Lifecycle and Government Integration Prep
**Depends on:** Sprint 16

Tasks:
1. Build digital franchise record management per driver (issuance, renewal, expiry tracking).
2. Build franchise expiry notifications for Officers and Administrators.
3. Build LGU franchise report export (CSV/PDF) for government filing.
4. Prepare API endpoints for future direct LGU system integration.

DELIVERABLE: TODA franchises are tracked digitally with expiry alerts and LGU-ready export formats.

---

## Sprint 18 — Phase 4 Hardening & Long-Term Maintenance (Weeks 35–36)
**Focus:** Security Audit, Performance Hardening, and Handover
**Depends on:** Sprint 17

Tasks:
1. Conduct third-party security audit of authentication, data access, and file uploads.
2. Optimize database indexes and query performance for large datasets.
3. Implement automated backup verification.
4. Prepare full technical handover documentation for LGU IT staff.
5. Train LGU system administrators.

DELIVERABLE: Phase 4 complete. Platform is production-hardened, audited, and handed over to LGU operations team.

---

# Appendix: Module Dependency Order

The table below defines the strict build order. A module marked with a dependency cannot begin development until all listed prerequisites are complete and tested.

| Module                        | Depends On                                          | Phase |
|-------------------------------|-----------------------------------------------------|-------|
| Auth & Account Management     | — (first module)                                    | 1     |
| TODA Management & Onboarding  | Auth                                                | 1     |
| Driver Management             | Auth, TODA Management                               | 1     |
| Queue Management              | Driver Management                                   | 1     |
| Fare Calculation              | TODA Management                                     | 1     |
| Passenger Booking             | Auth, TODA Management, Fare Calculation             | 1     |
| Dispatch Engine               | Queue Management, Passenger Booking                 | 1     |
| Driver Booking Management     | Dispatch Engine                                     | 1     |
| Attendance Management         | Driver Management                                   | 1     |
| Dues Management               | Driver Management, File Storage (R2)                | 1     |
| Announcements                 | TODA Management, Notifications                      | 1     |
| Notifications                 | Auth                                                | 1     |
| Reports & Analytics           | All Phase 1 modules                                 | 1     |
| Ratings & Feedback            | Driver Booking Management                           | 1     |
| AI Meeting Summaries          | Phase 1 complete, Groq API                          | 2     |
| AI Analytics Assistant        | Reports & Analytics, Gemini Embeddings              | 2     |
| GPS Tracking                  | Driver Booking Management, WebSocket infra          | 2     |
| QR Attendance                 | Attendance Management                               | 2     |
| Multi-TODA Architecture       | Phase 1 + Phase 2 complete                          | 3     |
| LGU Dashboard                 | Multi-TODA Architecture, Reports                    | 3     |
| Predictive Analytics          | Phase 3 complete, booking history data              | 4     |
| Smart Dispatch                | Predictive Analytics, Dispatch Engine               | 4     |
| Digital Franchise Management  | TODA Management, LGU Dashboard                      | 4     |

NOTE: Never begin a module until its dependency is stable and tested. Rushing ahead creates cascading bugs that are significantly more expensive to fix than the time saved. Each sprint ends with a working demonstration, not just committed code.