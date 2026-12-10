# Τεστ Giveaway

Τρέχουν πάνω σε ιστότοπο που λειτουργεί (π.χ. `npm run dev`), με **δοκιμαστική βάση** (δημιουργούν και διαγράφουν giveaways/αιτήματα).

```bash
# 1) API (55 έλεγχοι): μόνιμοι σύνδεσμοι συζήτησης, συμμετοχές, κλήρωση, βήματα νικητή, δικαιώματα
BASE=http://localhost:3000 ADMIN_COOKIE="<cookie σύνδεσης διαχειριστή>" node tests/giveaway/gwtest.mjs

# 2) Οθόνες με Playwright (25 έλεγχοι + στιγμιότυπα στο tests/giveaway/shots/)
BASE=http://localhost:3000 ADMIN_COOKIE="<cookie σύνδεσης διαχειριστή>" node tests/giveaway/gwe2e.js
```
Το `ADMIN_COOKIE` το παίρνεις από τον browser (Εργαλεία προγραμματιστή → Application → Cookies) αφού συνδεθείς στο /editor-panel.
