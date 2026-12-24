# Security Specification (Payload-First Security TDD)

## 1. Data Invariants

1. **Identity & Privilege**: Only verified users (`request.auth.token.email_verified == true`) can access protected data. Only the bootstrapped admin (`ms.hakime@gmail.com`) or users listed in `/admins/{uid}` have administrative privileges. Users cannot self-assign `admin` or `professor` roles in `/users/{uid}`.
2. **PII Isolation**: `/students/{id}`, `/professors/{id}`, `/users/{uid}`, and `/registrationRequests/{id}` contain PII (emails, phones, national IDs). Reads and list queries are strictly restricted to the matching owner (`uid` or verified lowercase `email`) or an admin.
3. **Enrollment Integrity**: A student can only create an enrollment for themselves (`studentUid == request.auth.uid` and `studentEmail == request.auth.token.email.lower()`) during an open `registration` term, with `status == 'enrolled'`, `isLocked == false`, and `-1` (ungraded sentinel) scores, while atomically incrementing `enrolledCount` on `/courseOfferings/{offeringId}`.
4. **Grade Integrity**: Students can NEVER update score fields (`midtermScore`, `projectScore`, `finalExamScore`, `finalScore`, `status`, `isLocked`). Only the assigned professor (matching `professorEmail`) while `isLocked == false`, or an admin, can update grades.
5. **Terminal State Locking**: Once an enrollment has `isLocked == true` or a grade objection has `status in ['accepted', 'rejected']`, non-admin updates are strictly rejected.
6. **Temporal & Structural Integrity**: Every `create` verifies `createdAt == request.time`, `updatedAt == request.time`, exact required/allowed keys (`hasAll` + `hasOnly`), string length bounds, numeric ranges, and safe document IDs (`isValidId`). Every `update` verifies immutable fields and `affectedKeys().hasOnly(...)`.

## 2. Dirty Dozen Payloads (Must Return PERMISSION_DENIED)

1. **Unverified Admin Spoof**: Token `{ email: 'ms.hakime@gmail.com', email_verified: false }` attempts read on `/students`.
2. **Self-Role Escalation**: Student writes `{ role: 'admin', profileId: 'x', ... }` to `/users/{ownUid}`.
3. **Cross-Student PII Read**: Student A executes `get` or unscoped `list` on `/students` where `email != StudentA`.
4. **Shadow Field Injection**: User creates `/registrationRequests/r1` with extra ghost field `isApproved: true`.
5. **Grade Tampering by Student**: Student updates own `/enrollments/e1` modifying `finalScore: 20`.
6. **Invalid Score Poisoning**: Professor updates `/enrollments/e1` with `finalScore: 25` (exceeds max 20).
7. **Post-Lock Grade Edit**: Professor updates `/enrollments/e1` where `existing().isLocked == true`.
8. **Cross-Professor Grading**: Professor B updates `/enrollments/e1` belonging to Professor A.
9. **ID Poisoning**: Authenticated user writes to `/courses/<200-char-junk-id>`.
10. **Non-Atomic Enrollment**: Student creates `/enrollments/e1` without incrementing `courseOfferings/{offeringId}.enrolledCount`.
11. **Re-opening Closed Objection**: Student or Professor updates `/gradeObjections/o1` when `existing().status == 'accepted'`.
12. **Client Timestamp Forgery**: Creating `/terms/t1` with hardcoded client timestamp instead of `request.time`.
