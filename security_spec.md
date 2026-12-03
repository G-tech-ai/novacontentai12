# Lead Generation Funnel — Firestore Security Specification

## 1. Data Invariants & Relational Integrity
1. **Owner Isolation**: All private funnel workspace collections (`funnels`, `funnel_stages`, `landing_pages`, `lead_magnets`, `lead_forms`, `email_sequences`, `automation_configs`) require `request.auth != null` and `userId == request.auth.uid`. `ownerId`/`userId` is immutable after creation.
2. **PII Split Isolation**: Unauthenticated public visitors can ONLY read `public_funnels` documents where `status == 'published'`. Private lead records (`leads`, `form_submissions`) are NEVER readable, listable, updatable, or deletable by unauthenticated visitors or non-owner users.
3. **Referential Existence on Visitor Capture**: Unauthenticated `create` on `form_submissions`, `leads`, `analytics_events`, and visitor `conversion_events` MUST statically pass `isValidId()`, `hasAll()`, `hasOnly()`, field type/size bounds, and `request.time` timestamp checks BEFORE verifying via `get()` that `public_funnels/{funnelId}` exists, is `'published'`, and matches `incoming().userId`.
4. **Immutable Audit & Safe Initial State**: Public visitor-created `leads` MUST start with `stage == 'new'` and `conversionValue == 0`. `createdAt` is immutable on all updates (`incoming().createdAt == existing().createdAt`).
5. **No Global Blanket Reads**: No `allow list: if isSignedIn();` or `get()` inside `allow list` rules.

## 2. "Dirty Dozen" Adversarial Attack Payloads (Expected: PERMISSION_DENIED)
1. **Identity Spoofing on Funnel Create**: Signed-in user A submits `/funnels/fun_1` with `userId: "user_B"`. Rejected by `incoming().userId == request.auth.uid`.
2. **Shadow / Ghost Field Injection**: Signed-in owner creates `/funnels/fun_1` with extra field `isAdmin: true`. Rejected by `data.keys().hasOnly([...])`.
3. **Resource Poisoning via Oversized Document ID**: Request targets `/leads/${"a".repeat(200)}`. Rejected by `isValidId(leadId)` (`<= 128` chars, `^[a-zA-Z0-9_\\-]+$`).
4. **PII Scraping List Attack**: Anonymous or other signed-in user executes `getDocs(collection(db, 'leads'))`. Rejected by `allow list: if isSignedIn() && resource.data.userId == request.auth.uid`.
5. **Direct Submission Read Leak**: Unauthenticated visitor executes `getDoc(doc(db, 'form_submissions', 'sub_1'))`. Rejected by `allow get: if isSignedIn() && existing().userId == request.auth.uid`.
6. **Pre-Converted Lead Forgery**: Public visitor submits `/leads/lead_x` with `stage: 'converted'` and `conversionValue: 99999`. Rejected by `incoming().stage == 'new' && incoming().conversionValue == 0`.
7. **Unpublished Funnel Injection**: Public visitor submits `/form_submissions/sub_x` referencing a draft `funnelId` not in `public_funnels` (or `status != 'published'`). Rejected by `get(/databases/.../public_funnels/$(incoming().funnelId)).data.status == 'published'`.
8. **Cross-Tenant Owner Hijack on Public Submit**: Public visitor submits `/leads/lead_x` referencing published `funnelId` owned by user A, but sets `userId: "user_B"`. Rejected by `pub.userId == incoming().userId`.
9. **Client Timestamp Forgery**: Creator submits `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()`. Rejected by `incoming().createdAt == request.time`.
10. **Immutable Ownership Tampering on Update**: Signed-in user updates `/funnels/fun_1` trying to change `userId` or `createdAt`. Rejected by `incoming().userId == existing().userId && incoming().createdAt == existing().createdAt`.
11. **Oversized String Exhaustion (Denial of Wallet)**: Visitor submits 500KB string in `analytics_events.utmSource`. Rejected by `data.utmSource.size() <= 160`.
12. **Draft Landing Page Enumeration**: Public visitor queries `public_funnels` where `status == 'draft'`. Rejected by `allow list: if resource.data.status == 'published' || (isSignedIn() && resource.data.userId == request.auth.uid)`.
