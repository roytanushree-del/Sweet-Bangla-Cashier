# Sweet Bangla Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. Every document ID across `staff`, `products`, `orders`, `counters`, and `settings` MUST match `^[a-zA-Z0-9_\-]+$` and be <= 128 chars.
2. Only verified Google accounts (`request.auth.token.email_verified == true`) may read or write any operational data.
3. Self-registration in `/staff/{uid}` MUST lock `role == 'pending'`; users cannot self-assign `admin`, `cashier`, or `prep` roles. Only the bootstrapped admin (`roy.tanushree@gmail.com`) or an existing approved `admin` can promote or update staff roles.
4. PII Isolation: `/staff/{staffId}` contains `email`. Non-admin users can ONLY `get` their own `/staff/{uid}` document and CANNOT `list` `/staff`.
5. Products (`/products/{productId}`) and Settings (`/settings/{settingId}`) can ONLY be created, modified, or deleted by `admin`.
6. Orders (`/orders/{orderId}`):
   - Only `cashier` or `admin` can create an order, and `cashierUid` MUST equal `request.auth.uid`.
   - New orders MUST start with `orderStatus == 'active'`, `paymentStatus == 'paid'`, `subtotal >= 0`, `totalBill >= 0`, `discountAmount >= 0 && discountAmount <= 10`, `diceEntryFee in [0, 10]`, `items.size() >= 1 && items.size() <= 50`.
   - `paytm` orders MUST have `paytmVerified == true`.
   - Orders can NEVER be deleted (`allow delete: if false`).
   - `createdAt` and `orderNumber` and `sequenceNumber` and `cashierUid` are immutable after creation.
   - Terminal states (`completed`, `cancelled`) are locked against modification by non-admins.
   - Preparation staff (`prep`), cashiers (`cashier`), and admins (`admin`) can transition active orders (`active -> accepted`, `active/accepted -> completed`, `active/accepted -> cancelled`) using strict `affectedKeys().hasOnly(...)`.
7. Order Counter (`/counters/orders`):
   - Only `cashier` or `admin` can update via transaction, strictly incrementing `lastOrderNumber` by +1 (or initializing to `1001`).

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Unverified Email Spoof**: Admin email with `email_verified: false` attempting any write -> `PERMISSION_DENIED`.
2. **Self-Assigned Admin Privilege Escalation**: New user creating `/staff/{uid}` with `role: 'admin'` -> `PERMISSION_DENIED`.
3. **Role Tampering on Profile Update**: Cashier updating own `/staff/{uid}` to change `role` from `'cashier'` to `'admin'` -> `PERMISSION_DENIED`.
4. **Staff PII Scraping**: Cashier or Prep attempting `list` on `/staff` or `get` on another staff member's `/staff/{otherUid}` -> `PERMISSION_DENIED`.
5. **Shadow Ghost Field on Order Create**: Cashier creating `/orders/{id}` with extra field `isFreeOverride: true` -> `PERMISSION_DENIED`.
6. **Excessive Discount Tampering**: Cashier creating `/orders/{id}` with `discountAmount: 500` (exceeding ₹10 cap) -> `PERMISSION_DENIED`.
7. **Unverified Paytm Bypass**: Cashier creating `/orders/{id}` with `paymentMethod: 'paytm'` and `paytmVerified: false` -> `PERMISSION_DENIED`.
8. **Impersonated Cashier UID**: User A creating `/orders/{id}` with `cashierUid: 'user_B'` -> `PERMISSION_DENIED`.
9. **Order Deletion Attempt**: Anyone (even Admin) calling `delete` on `/orders/{id}` -> `PERMISSION_DENIED`.
10. **Terminal State Re-opening**: Prep staff attempting to change a `cancelled` or `completed` order back to `active` -> `PERMISSION_DENIED`.
11. **Non-Admin Catalog Price Tampering**: Cashier attempting to update `/products/{id}` price to `1` -> `PERMISSION_DENIED`.
12. **Resource Exhaustion / ID Poisoning**: Creating `/orders/{1500_char_id}` or `/products/{id}` with a 5KB `name` -> `PERMISSION_DENIED`.
