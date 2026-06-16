# eTODA — System Requirements Specification
### Functional & Non-Functional Requirements
Prepared for LGU Proposal | Digital TODA Management & Fair Queue-Based Ride Booking System
DRAFT v1.0

---

# Section 1: Introduction

## 1.1 Purpose

This Software Requirements Specification (SRS) defines the functional and non-functional requirements for the eTODA platform — a digital management system for Tricycle Operators and Drivers Associations (TODAs) in the Philippines. It serves as the authoritative reference for developers, LGU stakeholders, and project reviewers.

## 1.2 Scope

eTODA covers four primary user groups — Passengers, Drivers, TODA Officers, and System Administrators — across 14 functional modules. The MVP scope excludes GPS tracking, online payment gateways, AI features, and multi-city expansion. These are deferred to Phase 2 and beyond.

## 1.3 Definitions & Acronyms

| Term     | Definition                                                                                   |
|----------|----------------------------------------------------------------------------------------------|
| TODA     | Tricycle Operators and Drivers Association — a registered group of tricycle drivers under LGU jurisdiction |
| LGU      | Local Government Unit — the municipal or city government overseeing TODA operations          |
| Queue    | The ordered list of drivers awaiting booking dispatch within a TODA                          |
| Pass     | A driver action that declines a booking and forwards it to the next driver in queue          |
| SRS      | Software Requirements Specification — this document                                          |
| MVP      | Minimum Viable Product — the initial release scope                                           |
| RA 10173 | Republic Act 10173 — Philippine Data Privacy Act of 2012                                     |
| DPA      | Data Privacy Act — Philippine law governing personal data protection                         |
| GCash    | Popular Philippine mobile wallet used for peer-to-peer payments                              |
| PHP      | Philippine Peso — currency used for all fare and dues values                                 |

---

# Section 2: System Overview

## 2.1 System Description

eTODA is a web and mobile platform that digitizes TODA operations. It replaces paper-based processes for queue management, ride booking, attendance, dues collection, and communication. The system is designed for deployment on free-tier cloud infrastructure to minimize cost during the pilot phase.

## 2.2 Target Infrastructure (Free-Tier Constraint)

| Component       | Technology                     | Free Tier Limit                       |
|-----------------|--------------------------------|---------------------------------------|
| Database        | Neon PostgreSQL + pgvector     | 0.5 GB storage, shared compute        |
| File Storage    | Cloudflare R2                  | 10 GB storage, 1M requests/month      |
| Email           | Resend                         | 100 emails/day                        |
| Cache / Queues  | Upstash Redis                  | 10,000 requests/day                   |
| AI (Phase 2)    | Groq + Gemini Embeddings       | Free API tier                         |
| Hosting         | Vercel / Render (free tier)    | Limited compute hours                 |

## 2.3 User Roles Summary

| Role                 | Primary Responsibility                                      | Platform Access        |
|----------------------|-------------------------------------------------------------|------------------------|
| Passenger            | Book rides within TODA service areas                        | Mobile web / app       |
| Driver               | Manage queue position, accept/pass bookings                 | Mobile web / app       |
| TODA Officer         | Manage drivers, queue, dues, announcements                  | Web dashboard          |
| System Administrator | Manage TODAs, users, platform config                        | Web admin panel        |

---

# Section 3: Functional Requirements

## Module 1 — Authentication & Account Management

| Req ID  | Requirement                                                                                          | Priority    |
|---------|------------------------------------------------------------------------------------------------------|-------------|
| AUTH-01 | The system shall allow users to register with email, password, full name, contact number, and role selection. | Must Have |
| AUTH-02 | The system shall send an email verification link upon registration.                                  | Must Have   |
| AUTH-03 | The system shall support login via email and password.                                               | Must Have   |
| AUTH-04 | The system shall support Forgot Password via email reset link.                                       | Must Have   |
| AUTH-05 | The system shall enforce role-based access control (Passenger, Driver, Officer, Admin).              | Must Have   |
| AUTH-06 | The system shall allow users to update their profile information.                                    | Must Have   |
| AUTH-07 | The system shall log all authentication events with timestamp and IP.                                | Should Have |
| AUTH-08 | Sessions shall expire after 30 days of inactivity.                                                   | Should Have |

## Module 2 — TODA Management & Onboarding

| Req ID  | Requirement                                                                                          | Priority    |
|---------|------------------------------------------------------------------------------------------------------|-------------|
| TODA-01 | The system shall allow a TODA Officer to submit a registration application with required documents.  | Must Have   |
| TODA-02 | The system shall allow Administrators to review, approve, or reject TODA applications.               | Must Have   |
| TODA-03 | The system shall notify the applicant by email upon approval or rejection.                           | Must Have   |
| TODA-04 | The system shall support TODA status lifecycle: Pending, Under Review, Approved, Rejected, Suspended, Archived. | Must Have |
| TODA-05 | The system shall allow Administrators to define and edit TODA service area boundaries.               | Must Have   |
| TODA-06 | The system shall prevent drivers from joining a TODA that is not in Approved status.                 | Must Have   |
| TODA-07 | The system shall log all TODA profile changes with timestamp and user.                               | Should Have |

## Module 3 — Driver Management

| Req ID | Requirement                                                                                               | Priority    |
|--------|-----------------------------------------------------------------------------------------------------------|-------------|
| DRV-01 | The system shall allow drivers to register and apply to join a TODA.                                      | Must Have   |
| DRV-02 | Officers shall be able to approve or reject driver applications.                                          | Must Have   |
| DRV-03 | The system shall store driver profile: name, contact, license number, tricycle number, TODA membership number, vehicle info. | Must Have |
| DRV-04 | Officers shall be able to suspend or deactivate drivers.                                                  | Must Have   |
| DRV-05 | The system shall track driver online/offline status.                                                      | Must Have   |
| DRV-06 | Officers shall be able to view a full driver roster with status filters.                                  | Must Have   |

## Module 4 — Queue Management

| Req ID | Requirement                                                                                               | Priority    |
|--------|-----------------------------------------------------------------------------------------------------------|-------------|
| QUE-01 | The system shall maintain a live, ordered queue per TODA for online drivers.                              | Must Have   |
| QUE-02 | A driver who completes a trip shall automatically move to the bottom of the queue.                        | Must Have   |
| QUE-03 | A driver who passes a booking shall retain their current queue position.                                  | Must Have   |
| QUE-04 | Officers shall be able to manually override queue position with a written reason.                         | Must Have   |
| QUE-05 | The system shall display the live queue to Officers in real time.                                         | Must Have   |
| QUE-06 | The system shall log all queue changes (automatic and manual) with timestamps.                            | Must Have   |
| QUE-07 | Queue history shall be accessible to Officers for audit.                                                  | Should Have |

## Module 5 & 6 — Passenger Booking & Dispatch Engine

| Req ID  | Requirement                                                                                                  | Priority    |
|---------|--------------------------------------------------------------------------------------------------------------|-------------|
| BOOK-01 | Passengers shall be able to select a TODA, pickup location, and destination to create a booking.             | Must Have   |
| BOOK-02 | The system shall identify the first available driver in the TODA queue and send a booking request.           | Must Have   |
| BOOK-03 | If a driver does not respond within a configurable timeout (default: 60 seconds), the request shall advance to the next driver. | Must Have |
| BOOK-04 | If a driver passes a booking, it shall advance to the next driver without removing the passing driver from queue. | Must Have |
| BOOK-05 | The passenger shall be notified when a driver accepts their booking.                                         | Must Have   |
| BOOK-06 | Passengers shall be able to view booking status: Pending, Assigned, In Progress, Completed, Cancelled.      | Must Have   |
| BOOK-07 | If all available drivers pass or time out, the booking shall be marked Unserved and the passenger notified. | Must Have   |
| BOOK-08 | Passengers shall be able to view their ride history.                                                         | Should Have |

## Module 7 — Driver Booking Management

| Req ID   | Requirement                                                                                                      | Priority    |
|----------|------------------------------------------------------------------------------------------------------------------|-------------|
| DBOOK-01 | Drivers shall receive a real-time notification when a booking request is assigned to them.                       | Must Have   |
| DBOOK-02 | Drivers shall be able to view booking details: passenger name, pickup, destination, estimated fare, estimated distance. | Must Have |
| DBOOK-03 | Drivers shall be able to Accept or Pass a booking request within the timeout window.                             | Must Have   |
| DBOOK-04 | Drivers shall be able to mark a trip as Started and Completed.                                                   | Must Have   |
| DBOOK-05 | Drivers shall be able to view their trip history and earnings summary.                                           | Should Have |

## Module 8 — Attendance Management

| Req ID | Requirement                                                                                  | Priority    |
|--------|----------------------------------------------------------------------------------------------|-------------|
| ATT-01 | Drivers shall be able to Check In and Check Out of daily attendance.                         | Must Have   |
| ATT-02 | The system shall record attendance with timestamps.                                          | Must Have   |
| ATT-03 | Officers shall be able to view daily attendance logs per driver.                             | Must Have   |
| ATT-04 | Officers shall be able to manually mark or edit attendance with a written reason.            | Should Have |
| ATT-05 | The system shall generate monthly attendance reports per driver.                             | Should Have |

## Module 9 — Dues Management

| Req ID  | Requirement                                                                                                   | Priority    |
|---------|---------------------------------------------------------------------------------------------------------------|-------------|
| DUES-01 | Officers shall be able to configure dues types, amounts, due dates, and grace periods per TODA.               | Must Have   |
| DUES-02 | The system shall automatically generate monthly dues entries for all active drivers.                          | Must Have   |
| DUES-03 | Drivers shall be able to submit payment with amount, date, method, and proof-of-payment image upload.         | Must Have   |
| DUES-04 | Officers shall be able to approve or reject submitted payments with notes.                                    | Must Have   |
| DUES-05 | The system shall track outstanding balance, payment history, and penalties per driver.                        | Must Have   |
| DUES-06 | Officers shall be able to add penalties with a written reason.                                                | Must Have   |
| DUES-07 | Officers shall be able to waive penalties with a written justification.                                       | Should Have |
| DUES-08 | The system shall restrict unpaid drivers from queue participation if configured by the TODA.                  | Should Have |

## Module 9B — Fare Calculation

| Req ID  | Requirement                                                                                          | Priority    |
|---------|------------------------------------------------------------------------------------------------------|-------------|
| FARE-01 | Officers shall be able to configure base fare, minimum distance, and per-km rate per TODA.           | Must Have   |
| FARE-02 | Officers shall be able to define optional zone-to-zone flat fares.                                   | Should Have |
| FARE-03 | Officers shall be able to configure time-based special rates.                                        | Could Have  |
| FARE-04 | The system shall display an estimated fare to the passenger before booking confirmation.             | Must Have   |
| FARE-05 | Fare estimates are informational only — payment is collected in cash by the driver.                  | Must Have   |
| FARE-06 | All fare configuration changes shall be logged with timestamp and author.                            | Must Have   |

## Module 10 — Announcements

| Req ID | Requirement                                                                                          | Priority    |
|--------|------------------------------------------------------------------------------------------------------|-------------|
| ANN-01 | Officers shall be able to create, edit, and delete announcements.                                    | Must Have   |
| ANN-02 | Officers shall be able to pin priority announcements.                                                | Should Have |
| ANN-03 | The system shall send push/in-app notifications to drivers when a new announcement is posted.        | Must Have   |

## Module 11 — Reports & Analytics

| Req ID | Requirement                                                                                                                                | Priority    |
|--------|--------------------------------------------------------------------------------------------------------------------------------------------|-------------|
| RPT-01 | The system shall provide an Officer dashboard with: total drivers, active drivers, online drivers, total bookings, completed trips, attendance rate, dues collection rate. | Must Have |
| RPT-02 | Officers shall be able to export booking, attendance, and dues reports.                                                                    | Should Have |
| RPT-03 | Officers shall be able to view pass statistics per driver.                                                                                 | Should Have |
| RPT-04 | Administrators shall be able to view platform-wide metrics across all TODAs.                                                               | Should Have |

## Module 12 — Notifications

| Req ID   | Requirement                                                                                                           | Priority    |
|----------|-----------------------------------------------------------------------------------------------------------------------|-------------|
| NOTIF-01 | The system shall deliver real-time in-app notifications for booking requests, status changes, and announcements.      | Must Have   |
| NOTIF-02 | The system shall send email notifications for account verification, password reset, and dues reminders.               | Must Have   |
| NOTIF-03 | The system shall allow drivers to configure notification preferences.                                                 | Could Have  |

## Module 13 — Ratings & Feedback

| Req ID  | Requirement                                                              | Priority    |
|---------|--------------------------------------------------------------------------|-------------|
| RATE-01 | Passengers shall be able to rate drivers on a 1–5 scale after trip completion. | Must Have |
| RATE-02 | Passengers shall be able to submit optional written feedback.            | Should Have |
| RATE-03 | Driver average rating shall be visible to Officers.                      | Should Have |

---

# Section 4: Non-Functional Requirements

## 4.1 Performance

- Booking dispatch response time: under 3 seconds from passenger submission to first driver notification.
- Queue updates shall reflect in the Officer dashboard within 5 seconds.
- The system shall support up to 500 concurrent users per TODA during pilot phase.
- Proof-of-payment image uploads shall complete within 10 seconds on a standard mobile connection.

## 4.2 Security

- All data transmitted between client and server shall be encrypted via HTTPS/TLS.
- Passwords shall be hashed using bcrypt or equivalent before storage.
- Role-based access control shall be enforced at the API level, not just the UI.
- File uploads shall be validated for type (JPG, PNG, PDF) and size (max 5 MB).
- Authentication tokens shall expire and be invalidated on logout.

## 4.3 Data Privacy (RA 10173 Compliance)

eTODA collects personally identifiable information including full names, contact numbers, license numbers, and payment proof images. All data collection and processing must comply with RA 10173. A Privacy Notice must be presented at registration. Proof-of-payment images are restricted to the submitting driver and authorized Officers only.

- Users must consent to data collection at registration.
- Drivers may request deletion of their personal data upon TODA exit.
- The system shall not share driver or passenger data with third parties.
- Administrators accessing personal data must be logged for audit.

## 4.4 Usability

- The driver-facing interface shall be operable on low-end Android smartphones.
- Key driver actions (Accept, Pass, Check In) shall require no more than 2 taps.
- The system shall support Filipino language labels as an option in Phase 2.
- Error messages shall be written in plain, non-technical language.

## 4.5 Availability

- Target uptime: 99% during pilot operating hours (6AM to 10PM local time).
- Scheduled maintenance shall be performed outside operating hours.
- The system shall gracefully handle and display offline states to users.

## 4.6 Maintainability

- Codebase shall follow a monorepo structure with clear module separation.
- All API endpoints shall be documented.
- Database schema changes shall be managed via versioned migrations.