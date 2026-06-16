# eTODA — User Stories
### Full Backlog with Acceptance Criteria
Prepared for LGU Proposal | Digital TODA Management & Fair Queue-Based Ride Booking System
DRAFT v1.0

---

# Passenger User Stories

---

## US-P-01 | Must Have
**As a** passenger,
**I want to** create an account on eTODA,
**So that** I can book rides from registered TODAs in my area.

**Acceptance Criteria:**
a. I can register using my full name, email, contact number, and password.
b. I receive a verification email and must confirm before I can book.
c. I cannot register with an already-used email address.
d. I see a clear error if I submit incomplete fields.

---

## US-P-02 | Must Have
**As a** passenger,
**I want to** log in to my account,
**So that** I can access my bookings and ride history.

**Acceptance Criteria:**
a. I can log in with email and password.
b. I am shown an error for invalid credentials.
c. I can use Forgot Password to receive a reset link via email.
d. My session persists for 30 days unless I log out.

---

## US-P-03 | Must Have
**As a** passenger,
**I want to** select a TODA and book a ride,
**So that** I can request a tricycle within my area.

**Acceptance Criteria:**
a. I can see a list of active TODAs available in my area.
b. I can enter or select my pickup location and destination.
c. I see an estimated fare before I confirm the booking.
d. I receive confirmation that my booking has been submitted.
e. My booking status updates in real time.

---

## US-P-04 | Must Have
**As a** passenger,
**I want to** see which driver accepted my booking,
**So that** I know who is picking me up and can prepare.

**Acceptance Criteria:**
a. Once a driver accepts, I see their name and tricycle number.
b. I see the booking status change to Assigned.
c. I receive an in-app notification when a driver is assigned.

---

## US-P-05 | Must Have
**As a** passenger,
**I want to** be notified if no driver is available,
**So that** I can make an alternate arrangement instead of waiting indefinitely.

**Acceptance Criteria:**
a. If all drivers pass or time out, my booking is marked Unserved.
b. I receive a notification explaining that no driver was available.
c. I have the option to rebook.

---

## US-P-06 | Should Have
**As a** passenger,
**I want to** view my ride history,
**So that** I can track my past trips and spending.

**Acceptance Criteria:**
a. I can see a list of completed and cancelled bookings.
b. Each entry shows: date, TODA, driver name, route, and estimated fare.

---

## US-P-07 | Must Have
**As a** passenger,
**I want to** rate my driver after a trip,
**So that** service quality improves over time.

**Acceptance Criteria:**
a. After a trip is marked Complete, I am prompted to rate the driver.
b. I can give a rating from 1 to 5 stars.
c. I can optionally add written feedback.
d. I can skip the rating prompt.

---

# Driver User Stories

---

## US-D-01 | Must Have
**As a** driver,
**I want to** register on eTODA and apply to join my TODA,
**So that** I can participate in digital operations.

**Acceptance Criteria:**
a. I can register with full name, contact, license number, tricycle number, and TODA membership number.
b. I can select an approved TODA from a list during registration.
c. My application is submitted to the Officer for approval.
d. I receive a notification when my application is approved or rejected.

---

## US-D-02 | Must Have
**As a** driver,
**I want to** see my current queue position,
**So that** I know how long before I receive a booking.

**Acceptance Criteria:**
a. My queue position is shown on my home screen while I am online.
b. The position updates in real time as other drivers complete or receive trips.
c. I can see how many drivers are ahead of me.

---

## US-D-03 | Must Have
**As a** driver,
**I want to** receive booking requests in real time,
**So that** I can respond promptly to passengers.

**Acceptance Criteria:**
a. I receive an in-app notification and sound alert when a booking is assigned to me.
b. I can see: passenger name, pickup location, destination, estimated fare, and estimated distance.
c. I have a visible countdown timer showing how long I have to respond.

---

## US-D-04 | Must Have
**As a** driver,
**I want to** accept a booking,
**So that** I can pick up the passenger and complete the trip.

**Acceptance Criteria:**
a. Tapping Accept immediately assigns the booking to me.
b. The passenger is notified that I have accepted.
c. I can see navigation details for the pickup location.
d. I can mark the trip as Started and then as Completed.
e. After completing, I am moved to the bottom of the queue.

---

## US-D-05 | Must Have
**As a** driver,
**I want to** pass a booking,
**So that** I can decline without losing my queue position, for legitimate reasons.

**Acceptance Criteria:**
a. Tapping Pass forwards the booking to the next driver in queue.
b. I remain at my current queue position.
c. My pass is recorded in the system for Officer review.
d. I cannot pass more than a configurable limit per day (Officer-defined).

---

## US-D-06 | Must Have
**As a** driver,
**I want to** check in and check out of daily attendance,
**So that** my presence is recorded without paper forms.

**Acceptance Criteria:**
a. I can tap Check In when I arrive at the terminal.
b. I can tap Check Out when I leave.
c. Both actions record the timestamp automatically.
d. I can see my attendance log for the current month.

---

## US-D-07 | Must Have
**As a** driver,
**I want to** view my dues and outstanding balance,
**So that** I know what I owe and can pay on time.

**Acceptance Criteria:**
a. I can see a breakdown of dues by type and billing period.
b. Each item shows status: Unpaid, Pending Verification, or Paid.
c. I can see any penalties with the reason written by the Officer.

---

## US-D-08 | Must Have
**As a** driver,
**I want to** submit payment with proof of payment,
**So that** I can pay dues without physically going to the Officer.

**Acceptance Criteria:**
a. I can enter the amount, date, and payment method (Cash, GCash, Bank Transfer, etc.).
b. I can upload a photo or screenshot as proof of payment.
c. My submission is marked Pending Verification until the Officer reviews it.
d. I am notified when the Officer approves or rejects my payment.

---

## US-D-09 | Must Have
**As a** driver,
**I want to** receive announcements from my TODA Officer,
**So that** I stay informed about meetings, policy changes, and updates.

**Acceptance Criteria:**
a. I receive an in-app notification when a new announcement is posted.
b. I can view all announcements in chronological order.
c. Pinned announcements appear at the top.

---

# TODA Officer User Stories

---

## US-O-01 | Must Have
**As a** TODA Officer,
**I want to** submit our TODA registration to the platform,
**So that** we can onboard our association digitally without manual LGU paperwork.

**Acceptance Criteria:**
a. I can fill out the TODA registration form with our official name, LGU code, service area, and officer details.
b. I can upload supporting documents: LGU franchise certificate, by-laws, and member list.
c. I receive a reference number and email confirmation after submission.
d. I am notified by email when the Administrator approves or rejects the application.

---

## US-O-02 | Must Have
**As a** TODA Officer,
**I want to** approve or reject driver applications,
**So that** only verified members can operate under our TODA.

**Acceptance Criteria:**
a. I can view a list of pending driver applications.
b. I can view the driver's submitted information before deciding.
c. I can approve or reject with optional notes.
d. The driver is notified of the decision.

---

## US-O-03 | Must Have
**As a** TODA Officer,
**I want to** monitor the live queue,
**So that** I can ensure fair dispatch and intervene when needed.

**Acceptance Criteria:**
a. I can see the current queue order with driver names and status.
b. The queue updates in real time.
c. I can see which driver currently holds a booking.

---

## US-O-04 | Must Have
**As a** TODA Officer,
**I want to** manually override queue position,
**So that** I can correct errors or handle exceptional situations fairly.

**Acceptance Criteria:**
a. I can change a driver's queue position.
b. I must enter a written reason for the override.
c. The override is logged with my name, timestamp, and reason.
d. The affected driver is notified.

---

## US-O-05 | Must Have
**As a** TODA Officer,
**I want to** configure our TODA's fare rates,
**So that** our app fares reflect the LGU-approved fare matrix.

**Acceptance Criteria:**
a. I can set base fare, minimum distance, and per-km rate.
b. I can optionally define zone-to-zone flat fares.
c. Changes take effect from a specified date.
d. All fare changes are logged with my name and timestamp.

---

## US-O-06 | Must Have
**As a** TODA Officer,
**I want to** manage dues and verify payments,
**So that** our financial records are accurate without needing an online payment system.

**Acceptance Criteria:**
a. I can configure dues types, amounts, due dates, and grace periods.
b. I receive notifications when drivers submit payment proof.
c. I can view the uploaded image and verify the details.
d. I can approve or reject with optional notes.
e. Approved payments are automatically marked Paid on the driver's record.

---

## US-O-07 | Must Have
**As a** TODA Officer,
**I want to** post announcements to all drivers,
**So that** important updates reach everyone immediately.

**Acceptance Criteria:**
a. I can write and post an announcement visible to all drivers in my TODA.
b. I can pin priority announcements.
c. All drivers receive a push/in-app notification.

---

## US-O-08 | Must Have
**As a** TODA Officer,
**I want to** view reports and dashboard metrics,
**So that** I can make data-driven operational decisions.

**Acceptance Criteria:**
a. I can see: total drivers, active drivers, online drivers, total bookings, completed trips, attendance rate, dues collection rate.
b. I can view pass statistics to identify drivers with excessive passes.
c. I can export reports for LGU submission.

---

# System Administrator User Stories

---

## US-A-01 | Must Have
**As a** System Administrator,
**I want to** review and approve TODA applications,
**So that** only legitimate LGU-accredited TODAs operate on the platform.

**Acceptance Criteria:**
a. I can view all pending TODA applications with submitted documents.
b. I can download and verify uploaded documents.
c. I can request additional documents from the applicant.
d. I can approve or reject with a written reason.
e. The applicant is notified by email.

---

## US-A-02 | Must Have
**As a** System Administrator,
**I want to** suspend or archive a TODA,
**So that** I can take action when a TODA violates platform terms or dissolves.

**Acceptance Criteria:**
a. I can change a TODA's status to Suspended or Archived.
b. Suspended TODAs cannot accept new bookings.
c. All drivers under a Suspended TODA are notified.
d. The action is logged with my account and timestamp.

---

## US-A-03 | Must Have
**As a** System Administrator,
**I want to** view platform-wide metrics,
**So that** I can monitor platform health across all TODAs.

**Acceptance Criteria:**
a. I can see total registered TODAs, drivers, passengers, and bookings.
b. I can filter metrics by TODA, date range, and status.

---

## US-A-04 | Must Have
**As a** System Administrator,
**I want to** manage user accounts,
**So that** I can handle account issues, disputes, and data requests.

**Acceptance Criteria:**
a. I can search for users by name, email, or role.
b. I can deactivate or suspend user accounts.
c. I can process data deletion requests in compliance with RA 10173.