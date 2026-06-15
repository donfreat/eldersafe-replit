---
name: ElderSafe — admin vs user roles
description: Membership 7777777777 is the designated admin account; how the user scopes feature requests.
---

# ElderSafe roles convention

- **Admin account:** membership number `7777777777` (email `7777777777@eldersafe.dk`). This account should eventually have elevated/admin-only features beyond a normal member.
- All other approved members are **normal users**.

**How the user scopes requests:** the user will explicitly say **"as Admin"** or **"as User"** when asking for a feature, so build to whichever role they name. If unspecified, assume **user** scope.

**Status (as of June 2026):** admin features are deferred — current focus is user-facing functionality. No admin role/permission logic exists in the schema or code yet; when it's added, this designation is the source of truth for which account is admin.
