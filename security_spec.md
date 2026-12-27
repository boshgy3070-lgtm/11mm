# Security Specification — رحلة المهارات الرقمية (متوسطة ديحمة)

## 1. Data Invariants
1. **Path & ID Safety**: Every document ID (`studentId`, `questionId`, `uid`) matches `^[a-zA-Z0-9_\-]+$` and has length `<= 128`.
2. **Valid Class Membership**: `className` is strictly restricted to `'1م / أ'` or `'1م / ب'`.
3. **Immutable Answers**: Once an answer document exists at `/students/{studentId}/answers/{questionId}`, it cannot be updated (`allow update: if false;`).
4. **Parent Status Lock**: New answers can only be created when the parent student document exists and its `status == 'in_progress'`.
5. **Terminal State Lock**: Once a student document reaches `status == 'completed'`, non-admin clients cannot update any field on it (no editing answers or score after completing the journey).
6. **Temporal Integrity**: `createdAt` is equal to `request.time` on create and immutable on update; `updatedAt` equals `request.time` on write; `answeredAt` equals `request.time` on answer create.
7. **Admin Privilege Protection**: Only verified Google admin `asab333asab@gmail.com` (`email_verified == true`) or UID listed in `/admins/{uid}` can delete students, delete duplicate records, delete answers, or transfer a student between classes.
8. **Strict Key Allowlists**: Every `create` checks `hasAll` and `hasOnly`; every `update` checks `affectedKeys().hasOnly(...)` and runs `isValidStudent(incoming())`.
9. **Bounded Lists & Numbers**: `completedStages.size() <= 4`, `answeredCount` in `0..60`, `correctCount <= answeredCount`, `scorePercent` in `0..100`, `currentStage` in `0..4`.

## 2. Dirty Dozen Malicious Payloads (Must All Be Denied)
1. **Invalid ID Poisoning**: `/students/bad id with spaces!` -> `PERMISSION_DENIED`.
2. **Shadow Field Injection on Create**: Student create payload with `isAdmin: true` -> `PERMISSION_DENIED`.
3. **Fake Completed On Create**: Student create with `status: 'completed'` -> `PERMISSION_DENIED`.
4. **Spoofed Class Name**: Student create with `className: '3م / ج'` -> `PERMISSION_DENIED`.
5. **Oversized Name**: Student create with 500-char `name` -> `PERMISSION_DENIED`.
6. **Forged Score Math**: Student create with `correctCount: 60, answeredCount: 2` -> `PERMISSION_DENIED`.
7. **Client Timestamp Tampering**: Student create with `createdAt: Timestamp(2020-01-01)` -> `PERMISSION_DENIED`.
8. **Answer Mutation**: Update existing `/students/stu_1/answers/u1_q1` -> `PERMISSION_DENIED`.
9. **Answer After Completion**: Create answer when parent `status == 'completed'` -> `PERMISSION_DENIED`.
10. **Edit Completed Student (Non-Admin)**: Update `/students/stu_1` when `existing().status == 'completed'` -> `PERMISSION_DENIED`.
11. **Unauthenticated Student Delete**: Delete `/students/stu_1` without verified admin auth -> `PERMISSION_DENIED`.
12. **Email Spoofing Attack**: Request with `email: 'asab333asab@gmail.com'` and `email_verified: false` attempting delete -> `PERMISSION_DENIED`.
