# Security Specification — Baseline MyNBA League Platform

## 1. Data Invariants
- Public sports statistics (`seasons`, `teams`, `players`, `playerSeasonProfiles`, `seasonStats`, `playoffStats`, `careerAverages`, `standings`, `accolades`, `playoffSeries`, `games`, `playerGameStats`, `transfers`, `championships`) are publicly readable by any visitor, with zero PII stored in those collections.
- All writes (`create`, `update`, `delete`) across every league collection require a verified Firebase-authenticated administrator (`isAdmin()`), validated against either the bootstrapped admin email (`lachlanrochee@gmail.com` with `email_verified == true`) or an entry in `admins/{uid}`.
- Administrative collections (`admins`, `importLogs`) are strictly restricted to `isAdmin()` for both reads and writes.
- Every document ID path variable must satisfy `isValidId()` (`^[a-zA-Z0-9_-]+$`, `<= 160` chars) on single-document operations.
- Every entity enforces a strict `isValid[Entity](incoming())` helper checking required keys (`hasAll`), allowed keys (`hasOnly` to block shadow fields), exact field types, and bounded string/numeric lengths.
- `test/connection` supports `get` only for connection health verification and denies `list` and `write`.

## 2. Adversarial "Dirty Dozen" Test Payloads
1. **Unauthenticated player creation**: Anonymous write to `/players/p1` -> `PERMISSION_DENIED`.
2. **Non-admin authenticated write**: Signed-in non-admin user writes to `/seasonStats/s1_p1` -> `PERMISSION_DENIED`.
3. **Unverified email spoofing**: Token with `email == 'lachlanrochee@gmail.com'` and `email_verified == false` writes to `/teams/SEA` -> `PERMISSION_DENIED`.
4. **Shadow field injection**: Admin sends `{ id: 't1', name: 'Sonics', code: 'SEA', conference: 'East', primaryColor: '#00653A', secondaryColor: '#FFC200', isSuperAdmin: true }` -> `PERMISSION_DENIED` (`hasOnly` blocks unknown fields).
5. **Path ID poisoning**: Write to `/players/../../etc/passwd` or 300-char ID -> `PERMISSION_DENIED` (`isValidId`).
6. **Privilege self-escalation**: Non-admin attempts `create` on `/admins/{uid}` with `{ uid, email, role: 'admin' }` -> `PERMISSION_DENIED`.
7. **Invalid conference enum**: Admin writes team with `conference: 'North'` -> `PERMISSION_DENIED`.
8. **Type poisoning on update**: Admin updates `seasonStats` `ppg` to `"28.5"` (string instead of number) -> `PERMISSION_DENIED`.
9. **Oversized string DoS**: Admin attempts to write `player.name` with 2,000 characters -> `PERMISSION_DENIED`.
10. **PII / Admin log scraping**: Public visitor attempts `list` on `/admins` or `/importLogs` -> `PERMISSION_DENIED`.
11. **Oversized media blob**: Admin writes `mediaAssets` with `dataUrl.size() > 200000` -> `PERMISSION_DENIED`.
12. **Blanket catch-all bypass**: Write to undeclared `/secretCollection/doc1` -> `PERMISSION_DENIED`.
