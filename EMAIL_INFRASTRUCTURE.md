# Bryant Labs Email Infrastructure

Production-grade transactional email for Bryant Labs (intake, workspace access, intro links, client portal, admin test sends).

## Architecture

| Layer | Location | Purpose |
|-------|----------|---------|
| Config | `api/_lib/email/config.js` | Sender, reply-to, provider resolution |
| Send | `api/_lib/email/send.js` | Retries, headers, logging |
| Templates | `api/_lib/email/templates.js` | HTML + plain text bodies |
| Flows | `api/_lib/email/flows.js` | Per-product email sequences |
| Providers | `api/_lib/email/providers/` | SMTP (PrivateEmail) or Resend |

### Email flows

| Flow | API route | Flow helper |
|------|-----------|-------------|
| Intake (client + internal) | `POST /api/submit-intake` | `sendIntakeEmails` |
| Workspace access | `POST /api/request-workspace-access` | `sendWorkspaceAccessEmails` |
| Intro / Calendly link | `POST /api/send-intro-link` | `sendIntroLinkEmail` |
| Client portal link | `POST /api/send-client-portal-link` | `sendPortalLinkEmail` |
| Admin test send | `POST /api/send-test-email` | `sendTransactionalEmail` |

### Sender and reply-to

- **From:** `Bryant Labs <projects@bryantlabs.dev>` (via `EMAIL_FROM` or `EMAIL_USER`)
- **Default reply-to:** `EMAIL_REPLY_TO` or inbox address
- **Client-facing emails:** reply-to set to `projects@bryantlabs.dev` (inbox)
- **Internal notifications:** reply-to set to the submitter’s email so admins can reply directly

## Environment variables

```bash
# Recommended production (Resend)
RESEND_API_KEY=re_...
EMAIL_FROM=projects@bryantlabs.dev
EMAIL_REPLY_TO=projects@bryantlabs.dev
EMAIL_PROVIDER=resend   # optional; auto-detected when RESEND_API_KEY is set

# Legacy / fallback SMTP (Namecheap PrivateEmail)
EMAIL_USER=projects@bryantlabs.dev
EMAIL_PASSWORD=...

# Optional override
EMAIL_PROVIDER=smtp
```

| Variable | Required | Notes |
|----------|----------|-------|
| `RESEND_API_KEY` | Resend path | Enables Resend provider |
| `EMAIL_FROM` | Recommended | Raw address or full `Name <email>` |
| `EMAIL_REPLY_TO` | Recommended | Default reply-to for flows without per-message override |
| `EMAIL_USER` / `EMAIL_PASSWORD` | SMTP path | PrivateEmail credentials |
| `EMAIL_PROVIDER` | No | `resend` or `smtp` |

Health check: `GET /api/health` includes `checks.email` (provider, configured flags).

## Resend setup

1. Create a [Resend](https://resend.com) account and add domain `bryantlabs.dev`.
2. Add the DNS records Resend provides (SPF, DKIM; often a sending subdomain).
3. Set `RESEND_API_KEY` in Vercel (Production + Preview as needed).
4. Set `EMAIL_FROM=projects@bryantlabs.dev` and verify that address/domain in Resend.
5. Deploy and run a test send (see Testing below).

## DNS: SPF, DKIM, DMARC

Use **one** primary sending path in DNS to avoid conflicting SPF records.

### With Resend (recommended)

Follow Resend’s domain wizard. Typical records:

- **SPF** (TXT on sending subdomain or root): includes Resend’s SPF target
- **DKIM** (CNAME or TXT): Resend-provided selectors
- **DMARC** (TXT `_dmarc.bryantlabs.dev`):

```txt
v=DMARC1; p=quarantine; rua=mailto:projects@bryantlabs.dev; pct=100; adkim=s; aspf=s
```

Start with `p=none` for monitoring, then move to `quarantine` / `reject` once reports look clean.

### With PrivateEmail SMTP (legacy)

If mail still sends via `mail.privateemail.com`, keep Namecheap’s SPF/DKIM for that path. When migrating to Resend, update SPF to authorize Resend and remove conflicting includes.

### General DNS recommendations

- Align **From** domain with the authenticated sending domain.
- Avoid sending from `@gmail.com` or unrelated domains.
- Use a dedicated subdomain for mail (e.g. `send.bryantlabs.dev`) if Resend recommends it.
- Ensure **PTR/rDNS** is handled by the provider (Resend/PrivateEmail), not manually on Vercel.

## Deliverability best practices

1. **Consistent From:** `Bryant Labs <projects@bryantlabs.dev>` on all transactional mail.
2. **Plain text + HTML:** Every send includes a text part (`htmlToPlainText` fallback).
3. **Semantic HTML:** Templates use `wrapTransactionalEmail` — minimal inline styles, no spam triggers (ALL CAPS subjects, excessive links, “free!!!”, etc.).
4. **Headers:** `X-Entity-Ref-ID`, `X-Transaction-Category`, `List-Unsubscribe` (mailto) on outbound messages.
5. **Reply-to:** Clients reply to the inbox; internal mail replies to the lead.
6. **Volume:** Transactional only — no bulk marketing from the same From without proper list tooling.
7. **Bounces:** Monitor Resend dashboard / DMARC reports; remove invalid addresses from lead records.
8. **Warm-up:** After DNS changes, send low volume first (test route, then real flows).

## Logging

Structured JSON logs (no full PII in production):

- `send_start` / `send_success` / `send_failed`
- Provider, category, masked recipient, `messageRef`, `messageId`
- Retry on transient SMTP/5xx errors (one retry, ~600ms delay)

## Testing checklist

### Local / preview

- [ ] Copy `.env.example` → `.env` with valid credentials
- [ ] `GET /api/health` → `checks.email.configured: true`
- [ ] Submit intake (dev) → client + internal emails
- [ ] Workspace access form → confirmation emails

### Production verification

- [ ] DNS: SPF, DKIM, DMARC pass (use [MXToolbox](https://mxtoolbox.com/) or Resend domain status)
- [ ] `GET https://bryantlabs.dev/api/health`
- [ ] Admin-authenticated test:

```bash
curl -X POST https://bryantlabs.dev/api/send-test-email \
  -H "Authorization: Bearer <SUPABASE_ACCESS_TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"to":"you@example.com"}'
```

- [ ] Inbox placement: check Primary vs Promotions vs Spam (Gmail, Outlook, Apple Mail)
- [ ] Reply-to: reply to a client email and confirm it routes to the inbox
- [ ] Run real flows: intake, workspace access, intro link, portal link

### What to inspect in received mail

- From shows **Bryant Labs** and `projects@bryantlabs.dev`
- SPF/DKIM/DMARC pass in “Show original” / message headers
- Plain text part present
- Links use `https://bryantlabs.dev` (or configured `APP_PUBLIC_URL`)

## Migrating SMTP → Resend

1. Add Resend domain + DNS records.
2. Set `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO` in Vercel.
3. Deploy; confirm `/api/health` shows `provider: "resend"`.
4. Send test email; verify headers.
5. Optionally keep `EMAIL_USER` / `EMAIL_PASSWORD` during rollback window.
6. Update SPF/DMARC if removing PrivateEmail from the sending path.

## Troubleshooting

| Symptom | Check |
|---------|--------|
| 503 config_missing | `RESEND_API_KEY` or SMTP creds; `/api/health` |
| Mail in spam | DNS alignment, DMARC policy, content (links/wording) |
| 502 send_failed | Vercel logs for `send_failed`; Resend dashboard |
| Wrong reply-to | Flow in `api/_lib/email/flows.js` |
| SMTP verify fails | PrivateEmail credentials, port 587, firewall |

## Related files

- `api/_lib/email/` — core library
- `api/submit-intake.js`, `api/request-workspace-access.js`, `api/send-intro-link.js`, `api/send-client-portal-link.js`, `api/send-test-email.js`
- `.env.example` — variable reference
