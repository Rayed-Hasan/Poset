# Post-Launch Migration Tasks

## 🎯 Priority 1: Migrate Custom TOTP to Supabase Native MFA

**Timeline**: After first paying customer (Sprint 1)
**Reason**: Supabase native MFA is Pro tier only - no cost until revenue
**Impact**: ~20 lines of code change, removes 2 DB tables, drops 400+ lines of custom auth

### Migration Plan:
1. Enable Supabase MFA in project settings
2. Update auth flow to use Supabase MFA endpoints
3. Migrate existing TOTP users to Supabase MFA
4. Remove custom MFA tables and routes
5. Get backup codes and recovery for free

### Files to Remove:
- `server/routes/authMfa.js` (~550 lines)
- `server/migrations/027_mfa_setup.sql`
- Custom MFA frontend components

### Benefits:
- Free backup codes and recovery
- Reduced maintenance overhead
- Industry-standard security
- Less code to maintain

---

## 🔄 Brand Rename Considerations

**Current**: Can rename "Velora" to any name at any time
**Scope**: Backend, frontend, documentation, SEO, package.json

### Rename Impact Areas:
- **Backend**: Package names, API responses, emails
- **Frontend**: UI text, meta tags, page titles
- **Documentation**: All markdown files
- **SEO**: Meta descriptions, OpenGraph tags
- **Deployment**: Environment variables, domain names

### Rename Strategy:
1. Global search/replace across codebase
2. Update package.json names
3. Update documentation
4. Update SEO meta tags
5. Re-deploy with new branding

**Note**: This is purely cosmetic - no functional impact

---

## ✅ Current Production Status

All critical issues resolved:
- ✅ Webhook deduplication scales across instances (Redis)
- ✅ No PII in git history
- ✅ Clean repository (no committed node_modules)
- ✅ Pricing matches between docs and code
- ✅ Proper branding in package.json
- ✅ Credential rotation tooling available
- ✅ Guardrail cache scales across instances

**Ready for launch with paying customers**
