## Summary

Describe the problem solved or improvement made in this pull request.

- Related issue(s): `#`

## Type of Change

- [ ] Bug fix (non-breaking change that fixes an issue)
- [ ] New feature or module improvement (non-breaking change)
- [ ] Breaking change (requires migration or schema update)
- [ ] Security or privacy hardening
- [ ] Documentation or localization update
- [ ] Build, CI/CD, or tooling maintenance

## Verification Checklist

- [ ] `npm run typecheck` passes with 0 errors
- [ ] `npm run lint` passes with 0 errors
- [ ] `npm test` passes (all Vitest suites green)
- [ ] `npm run build` completes cleanly
- [ ] Offline-first behavior preserved (no mandatory external network calls added)
- [ ] Relational integrity preserved (IDs such as `classId`, `sectionId`, `groupId`, `studentId`, `sessionId` respected)
- [ ] Bengali (`bn`) and English (`en`) labels and number formatting verified where applicable
- [ ] Print / CR-80 / A4 layout verified (if touching printable documents or ID cards)
- [ ] **Privacy check**: No real student/guardian PII, NIDs, birth registration numbers, mobile numbers, credentials, or institutional databases are included in code, tests, fixtures, or screenshots

## Testing Notes

Describe how you tested these changes (unit tests added/updated, manual desktop/browser steps, migration test cases).
