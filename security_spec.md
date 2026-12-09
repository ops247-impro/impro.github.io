# Firestore Security Specification (Payload-First Security TDD)

## 1. Data Invariants
1. **Public Read, Admin-Only Write**: Anyone (unauthenticated or authenticated) can read visible `categories`, active `links`, active `photoAssets`, and `siteConfig/main`. Only verified admins (`ops247.impro@gmail.com` with `email_verified == true` or registered UID in `/admins/{uid}`) can create, update, or delete any document.
2. **Relational Integrity**: Every `LinkItem` must reference an existing `categoryId` in `/categories/{categoryId}` on create and update (`exists(...)`), preventing orphaned link records.
3. **Immutable Audit Fields & Server Timestamps**: `createdAt` is equal to `request.time` on create and immutable on update; `updatedAt` must equal `request.time`; `updatedBy` must equal `request.auth.uid`.
4. **Path Variable & Volumetric Guards**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`size() <= 128`, `<= 64` for `categoryId`). Every string has strict `.size()` bounds and URL fields require `https://` (or `http(s)://` for external site links).
5. **PII Isolation**: No email addresses, phone numbers, or addresses are stored in public collections or `/admins`. Only admins can read `/admins/{adminUid}`.

## 2. The "Dirty Dozen" Attack Payloads (Expected: PERMISSION_DENIED)
1. **Unauthenticated Category Create**: Anonymous user attempts `setDoc(doc(db, 'categories', 'hack'), {...})`.
2. **Non-Admin Signed-In Link Create**: Authenticated non-admin user attempts `setDoc(doc(db, 'links', 'spam'), {...})`.
3. **Unverified Admin Email Spoof**: User with `email == 'ops247.impro@gmail.com'` and `email_verified == false` attempts write on `/categories/asus`.
4. **Shadow Field Injection on Category Create**: Admin sends `categories/asus` with extra ghost field `isSuper: true`.
5. **Shadow Field Injection on Link Update**: Admin updates `links/l1` and adds undeclared key `shadowFlag: 1`.
6. **Orphaned Link Creation**: Admin creates `links/l1` with `categoryId: 'non_existent_cat'` where `/categories/non_existent_cat` does not exist.
7. **ID Poisoning**: Admin attempts `setDoc(doc(db, 'categories', 'a'.repeat(200)), {...})` or invalid characters `../etc`.
8. **Type / Boundary Poisoning on Update**: Admin updates `links/l1` setting `sortOrder: 999999` or `title: 'x'.repeat(200)` or `url: 'javascript:alert(1)'`.
9. **Client Timestamp Forgery**: Admin creates `links/l1` with `createdAt: new Date(0)` instead of `serverTimestamp()` (`request.time`).
10. **Immutable `createdAt` Mutation**: Admin updates `categories/asus` attempting to alter `createdAt`.
11. **Identity Spoofing on `updatedBy`**: Admin creates `links/l1` with `updatedBy: 'another_uid'`.
12. **Privilege Escalation on `/admins`**: Non-admin signed-in user attempts `setDoc(doc(db, 'admins', myUid), { role: 'admin', ... })` or `getDocs(collection(db, 'admins'))`.
