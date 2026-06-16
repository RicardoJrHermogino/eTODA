# eTODA — User Flows
### End-to-End Process Flows for All Key Platform Interactions
Prepared for LGU Proposal | Digital TODA Management & Fair Queue-Based Ride Booking System
DRAFT v1.0

---

# Flow 1: Passenger Registration & Onboarding
**Actor:** Passenger
**Goal:** From first visit to a fully verified, bookable account

1. Passenger opens eTODA and taps Register.
2. Passenger fills in: full name, email, contact number, password, and confirms password.
3. Passenger reads and accepts the Privacy Notice (RA 10173 consent).

**DECISION: Are all required fields valid and is the email unique?**
- YES → System creates account and sends verification email.
- NO → System displays field-specific error messages. Passenger corrects and resubmits.

4. Passenger opens email and clicks the verification link.

**DECISION: Is the verification link valid and not expired?**
- YES → Account is marked Verified. Passenger is redirected to login.
- NO → Passenger sees error and can request a new verification email.

5. Passenger logs in with email and password.

**END: Passenger is logged in and can browse TODAs and book rides.**

---

# Flow 2: Driver Registration & TODA Membership
**Actor:** Driver / TODA Officer
**Goal:** From application to being active in the queue

1. Driver opens eTODA and selects Register as Driver.
2. Driver fills in: full name, contact, license number, tricycle number, TODA membership number, vehicle info.
3. Driver selects their TODA from the list of Approved TODAs.
4. Driver accepts Privacy Notice and submits application.
5. TODA Officer receives notification: New driver application pending review.
6. Officer reviews application details in the dashboard.

**DECISION: Does the driver meet membership requirements?**
- YES → Officer approves. Driver is notified and account is activated.
- NO → Officer rejects with written reason. Driver is notified and may reapply.

7. Driver logs in and sets status to Online.
8. System adds driver to the bottom of the active queue.

**END: Driver is active in the queue and eligible to receive bookings.**

---

# Flow 3: TODA Registration & Platform Onboarding
**Actor:** TODA Officer / System Administrator
**Goal:** From application submission to first driver onboarding

1. TODA Officer visits eTODA and submits a TODA registration application with required documents.
2. System generates a reference number and sends email confirmation to the applicant.
3. System Administrator receives notification of new TODA application.
4. Administrator reviews submitted documents (LGU franchise cert, by-laws, member list).

**DECISION: Are documents complete and the TODA LGU-accredited?**
- YES → Administrator approves. TODA account is created and Officer receives login credentials.
- NO → Administrator requests additional documents OR rejects with written reason. Officer is notified.

5. Officer logs in, completes TODA profile, and configures service areas and fare rates.
6. Officer begins onboarding drivers — approving driver applications one by one.

**END: TODA is active on the platform with at least one approved driver.**

---

# Flow 4: Ride Booking — Happy Path
**Actor:** Passenger / Driver / System
**Goal:** Passenger books a ride and a driver accepts on first attempt

1. Passenger opens app and taps Book a Ride.
2. Passenger selects pickup location and destination.
3. Passenger selects a TODA from the list of TODAs serving their pickup area.
4. System calculates and displays estimated fare based on TODA fare configuration.
5. Passenger reviews fare estimate and confirms booking.
6. System identifies the first driver in the TODA queue with Online status.
7. System sends booking request notification to Driver A with: passenger name, pickup, destination, fare estimate, and a 60-second countdown.

**DECISION: Does Driver A accept within the timeout window?**
- YES → Driver A taps Accept. Booking is assigned.
- NO → See Flow 5 (Pass / Timeout Dispatch).

8. Passenger receives notification: Driver A has accepted your booking. Driver name and tricycle number displayed.
9. Driver A navigates to pickup location and picks up the passenger.
10. Driver A taps Start Trip.
11. Passenger is picked up. Driver A taps Complete Trip.
12. Booking is marked Completed. Driver A is moved to the bottom of the queue.
13. Passenger is prompted to rate Driver A.

**END: Ride completed. Booking closed. Driver A re-enters queue at the bottom.**

---

# Flow 5: Dispatch Engine — Pass & Timeout Handling
**Actor:** Driver / System
**Goal:** What happens when a driver passes or does not respond

1. System sends booking request to Driver A (first in queue).

**DECISION: Does Driver A respond within 60 seconds?**
- YES → Driver A accepts. See Flow 4 Step 8 onward.
- NO → Driver A passes OR timer expires. System logs the event.

2. Driver A's pass/timeout is recorded. Driver A retains their queue position.
3. System identifies the next online driver in queue (Driver B) and sends booking request.

**DECISION: Does Driver B accept within 60 seconds?**
- YES → Driver B accepts. Booking is assigned to Driver B.
- NO → Driver B passes OR timer expires.

4. Process repeats through the queue until a driver accepts.

**DECISION: Are there any remaining online drivers in the queue?**
- YES → Continue dispatching to the next driver.
- NO → No more drivers available.

5. Booking is marked Unserved.
6. Passenger receives notification: No driver is currently available. You may rebook.

**END: Booking closed as Unserved. Pass statistics recorded for all passing drivers.**

---

# Flow 6: Driver Attendance
**Actor:** Driver / TODA Officer
**Goal:** Daily check-in and check-out flow

1. Driver arrives at the terminal and opens the eTODA app.
2. Driver taps Check In on the home screen.
3. System records Check In timestamp and updates driver's attendance record for the day.
4. Officer dashboard reflects the driver as Checked In.

--- During the day, driver receives and completes bookings normally ---

5. Driver ends their shift and taps Check Out.
6. System records Check Out timestamp and calculates total hours for the day.
7. Officer dashboard is updated. Attendance record is finalized for the day.

**END: Attendance recorded. Driver's monthly attendance log updated.**

NOTE: If a driver forgets to check in or out, the Officer can manually record or edit attendance with a written reason. The edit is logged with the Officer's name and timestamp.

---

# Flow 7: Dues Payment Submission & Verification
**Actor:** Driver / TODA Officer
**Goal:** Driver submits payment; Officer verifies and confirms

1. Driver opens Dues screen and reviews outstanding balance by due type and period.
2. Driver selects the dues item(s) to pay.
3. Driver enters payment details: amount paid, payment date, payment method (Cash / GCash / Bank Transfer / Maya).
4. Driver uploads proof of payment (photo of receipt, GCash screenshot, or bank transfer confirmation).
5. Driver submits. Dues item status changes to Pending Verification.
6. Officer receives notification: Payment submission from [Driver Name] requires review.
7. Officer opens the submission and reviews: amount, date, method, and uploaded proof image.

**DECISION: Is the payment proof valid and the amount correct?**
- YES → Officer approves. Dues item is marked Paid. Driver is notified.
- NO → Officer rejects with written reason. Driver is notified and may resubmit.

**END: Dues record updated. Financial log entry created with Officer's name and timestamp.**

---

# Flow 8: Posting an Announcement
**Actor:** TODA Officer / Driver
**Goal:** Officer posts; drivers receive notification

1. Officer navigates to Announcements in the dashboard.
2. Officer taps New Announcement and writes the title and body.
3. Officer optionally toggles Pin Announcement for high-priority notices.
4. Officer taps Publish.
5. System sends in-app push notification to all active drivers in the TODA.
6. All drivers receive notification and can open the Announcements screen to read.
7. Pinned announcements appear at the top of the list, above older entries.

**END: Announcement published. All drivers notified.**

---

# Flow 9: TODA Suspension by Administrator
**Actor:** System Administrator / TODA Officer / Drivers
**Goal:** Admin action flow for policy violations or dissolution

1. System Administrator identifies a TODA requiring suspension (violation, LGU report, or dissolution).
2. Administrator opens TODA profile and selects Suspend TODA.
3. Administrator enters written reason for suspension.
4. System changes TODA status to Suspended.
5. All active bookings under this TODA are flagged — no new dispatch occurs.
6. All drivers and the TODA Officer receive a notification of suspension with the stated reason.
7. TODA Officer may contact the Administrator to resolve the issue.

**DECISION: Is the suspension resolved?**
- YES → Administrator reinstates TODA. Status returns to Approved. Operations resume.
- NO → TODA remains Suspended. If dissolved, Administrator changes status to Archived.

**END: TODA status finalized. All actions logged with Administrator name and timestamp.**