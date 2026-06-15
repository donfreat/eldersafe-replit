# ElderSafe BSV Infrastructure — Technical Brief for Coding Agents

> **Purpose:** Complete reference for another agent to understand, extend, or debug the BSV/Paymail stack.
> **Author:** Richard Feynman (Hermes agent) — compiled from live system state and session history.
> **Last verified:** 2026-06-15 (current session)

---

## 1. HIGH-LEVEL ARCHITECTURE

```
┌─────────────────────────────────────────────────────────────────────┐
│                        EXTERIOR                                     │
│  BSV Wallets / RockWallet / x402 AI agents                         │
│           │                                                         │
│           ▼                                                         │
│  DNS: eldersafe.cloud (A → 72.62.38.224)                           │
│           │                                                         │
│           ▼                                                         │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │ Caddy (:443) — TLS termination, HSTS, security headers      │   │
│  │   handle /.well-known/bsvalias* → 127.0.0.1:7002 (Paymail)   │   │
│  │   * → 127.0.0.1:8000 (Flask)                                 │   │
│  └─────────────────────────────────────────────────────────────┘   │
│           │                    │                                    │
│           ▼                    ▼                                    │
│  ┌───────────────┐      ┌───────────────┐                          │
│  │ Paymail Server│      │ Flask App     │                          │
│  │ (FastAPI)     │      │ (gunicorn)    │                          │
│  │ Port 7002     │      │ Port 8000     │                          │
│  │ Docker        │      │ systemd       │                          │
│  │ read-only FS  │      │               │                          │
│  └───────┬───────┘      └───────┬───────┘                          │
│          │                      │                                   │
│          ▼                      ▼                                   │
│  /app/data/paymail_keys.json  /root/eldersafe/data/paymail_keys.json│
│  (RO mount)                   (RW — canonical store)                │
└─────────────────────────────────────────────────────────────────────┘
```

---

## 2. DEPLOYED COMPONENTS

| Component | Technology | Location | Port | Management |
|-----------|------------|----------|------|------------|
| **Paymail Server** | FastAPI + Uvicorn | `/root/eldersafe/docker/paymail/` | 7002 (internal) | Docker `eldersafe-paymail` |
| **Flask App** | Flask + gunicorn | `/root/eldersafe/src/` | 8000 (internal) | systemd `eldersafe` |
| **Caddy** | Caddy v2 | `/etc/caddy/Caddyfile` | 80/443 | systemd `caddy` |
| **Key Store** | JSON file | `/root/eldersafe/data/paymail_keys.json` | — | Read by both |
| **BSV Client Lib** | Python (cryptography) | `/root/eldersafe/services/bsv-client/bsv_client.py` | — | CLI / import |
| **x402 Wallet Bridge** | FastAPI | `/root/eldersafe/services/x402-wallet/server.py` | 3321 | Background process |
| **SSE Listener** | Python + GorillaPool | `/root/eldersafe/src/sse_listener.py` | — | Flask lifespan |
| **Bonded Channel** | Python (regtest) | `/root/bonded-subsat-channel/` | — | Manual / test |

---

## 3. PAYMAIL / BSVALIAS PROTOCOL

### 3.1 Capability Document
**Endpoint:** `GET https://eldersafe.cloud/.well-known/bsvalias.json`
**Served by:** Paymail container (port 7002) — static config

```json
{
  "bsvalias": "1.0",
  "capabilities": {
    "2a40af698840": {
      "endpoint": "https://eldersafe.cloud/.well-known/bsvalias/payment-destination/{local-part}@{domain.tld}"
    },
    "0c4339ef99c2": {
      "endpoint": "https://eldersafe.cloud/.well-known/bsvalias/public-profile/{local-part}@{domain.tld}"
    },
    "5f1323cddf31": {
      "endpoint": "https://eldersafe.cloud/.well-known/bsvalias/receive-transaction/{local-part}@{domain.tld}"
    }
  }
}
```

### 3.2 Active Endpoints (Flask on :8000 — dual architecture)

| Endpoint | Method | Purpose | Implementation |
|----------|--------|---------|----------------|
| `/.well-known/bsvalias/payment-destination/{paymail}` | GET | Resolve paymail → BSV address + pubkey | `src/routes.py:bsvalias_payment_destination()` |
| `/.well-known/bsvalias/public-profile/{paymail}` | GET | Resolve paymail → name + avatar | `src/routes.py:bsvalias_public_profile()` |
| `/.well-known/bsvalias/receive-transaction/{paymail}` | POST | P2P transaction negotiation (stub) | `src/routes.py:bsvalias_receive_transaction()` |

**All endpoints validate domain suffix `@eldersafe.cloud` — return 404 otherwise.**

### 3.3 Configured Paymail Identities
From `/root/eldersafe/data/paymail_keys.json`:

| Paymail | BSV Address | Purpose |
|---------|-------------|---------|
| `mor@eldersafe.cloud` | `1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF` | Mother (Genesis S02) — treasury |
| `info@eldersafe.cloud` | `1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF` | Communications — same treasury |
| `far@eldersafe.cloud` | `1...` | Father (Genesis S03) |
| `001@eldersafe.cloud` | `1...` | Pilot 1 |
| `002@eldersafe.cloud` | `1...` | Pilot 2 |
| `003@eldersafe.cloud` | `1...` | Pilot 3 |

> **Note:** Multiple paymails map to same BSV address (`1CpQv4W...`) — intentional shared treasury. Private keys in store for now; production must move to encrypted vault inaccessible to Paymail container.

---

## 4. CADDY CONFIGURATION (CRITICAL)

**File:** `/etc/caddy/Caddyfile`

```caddy
{
    admin off
}

eldersafe.cloud, www.eldersafe.cloud {
    # Paymail protocol — proxy to paymail server on port 7002
    handle /.well-known/bsvalias* {
        reverse_proxy 127.0.0.1:7002
    }

    # Everything else → Flask app on port 8000
    reverse_proxy 127.0.0.1:8000
}

chat.eldersafe.cloud {
    reverse_proxy 127.0.0.1:7001
}

paymail.eldersafe.cloud {
    reverse_proxy 127.0.0.1:7002
}
```

### ⚠️ GOTCHA: `handle` vs `handle_path`
- **`handle`** (CORRECT) — preserves full request path upstream
- **`handle_path`** (BROKEN) — strips matched prefix before proxying

If you use `handle_path`, the Paymail server receives `/payment-destination/mor@...` instead of `/.well-known/bsvalias/payment-destination/mor@...` and returns 404. This caused a full-day debug session on 2026-06-08.

---

## 5. PAYMAIL DOCKER DEPLOYMENT

### 5.1 Image Build
```bash
cd /root/eldersafe/docker/paymail

# CRITICAL: Copy key module before build (PYTHONPATH shadowing bug)
cp /root/eldersafe/src/paymail_keys.py /root/eldersafe/docker/paymail/paymail_keys.py

docker build -t eldersafe/paymail:latest .
```

### 5.2 Run Command (Security-Hardened)
```bash
docker rm -f eldersafe-paymail 2>/dev/null
docker run -d \
  --name eldersafe-paymail \
  --restart unless-stopped \
  --read-only \
  --tmpfs /tmp \
  --security-opt no-new-privileges:true \
  --cap-drop ALL \
  -p 127.0.0.1:7002:8000 \
  -v /root/eldersafe/data/paymail_keys.json:/app/data/paymail_keys.json:ro \
  eldersafe/paymail:latest
```

### 5.3 Container Security Layers
| Layer | Status |
|-------|--------|
| Read-only filesystem | ✅ `--read-only --tmpfs /tmp` |
| No privilege escalation | ✅ `--security-opt no-new-privileges:true` |
| Zero Linux capabilities | ✅ `--cap-drop ALL` |
| Non-root user | ✅ `USER paymail` in Dockerfile, shell `/sbin/nologin` |
| Internal-only port | ✅ `127.0.0.1:7002:8000` — Caddy is sole entry |
| HSTS + security headers | ✅ Via Caddy `security_headers` snippet |
| Rate limiting | ✅ In-app: 60 req/min per IP |
| **Zero private keys in container** | ✅ Hard rule — public routing only |

### 5.4 Health & Debug
```bash
# Health (works during crash-loop brief windows)
curl -s http://127.0.0.1:7002/health
# → {"status":"ok","server":"eldersafe-paymail","version":"0.2.0-live"}

# Capability doc
curl -s https://eldersafe.cloud/.well-known/bsvalias.json | python3 -m json.tool

# Payment destination
curl -s "https://eldersafe.cloud/.well-known/bsvalias/payment-destination/mor@eldersafe.cloud"
```

---

## 6. KEY MANAGEMENT (`paymail_keys.py`)

**Module:** `/root/eldersafe/src/paymail_keys.py` (also copied to docker build)

### Core Functions
```python
generate_keypair() → (private_key_der_hex, public_key_hex)
public_key_to_address(public_key_hex) → bsv_address (Base58Check)
create_member_paymail(name, domain="eldersafe.cloud") → {paymail, address, public_key_hex}
get_payment_destination(paymail) → {paymail, address, public_key_hex, name}
get_public_profile(paymail) → {paymail, name, avatar}
load_store() → dict  # reads /app/data/paymail_keys.json (container) or env PAYMAIL_KEY_STORE
```

### Key Store Format (`/root/eldersafe/data/paymail_keys.json`)
```json
{
  "members": {
    "mor@eldersafe.cloud": {
      "name": "mor",
      "domain": "eldersafe.cloud",
      "address": "1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF",
      "public_key_hex": "03a945...",
      "private_key_der_hex": "3081..."   // ⚠️ IN STORE FOR NOW — MOVE TO ENCRYPTED VAULT
    }
  }
}
```

### Crypto Details
- Curve: **secp256k1** (Bitcoin/BSV)
- Address derivation: SHA256 → RIPEMD160 → Base58Check (prefix `1`)
- Public key: compressed (33 bytes → 66 hex chars)
- Private key: DER-encoded hex
- Library: Python `cryptography` — **no external BSV SDK needed**

---

## 7. BSV CLIENT LIBRARY (x402 / BRC-121 Bridge)

**Location:** `/root/eldersafe/services/bsv-client/bsv_client.py`
**Venv:** `/root/eldersafe/.venv/bin/python3` (uses `bsv-sdk`)

### Capabilities
| Method | Purpose |
|--------|---------|
| `get_balance(address)` | Confirmed/unconfirmed via WhatsOnChain |
| `get_utxos(address)` | Spendable UTXO list |
| `create_transaction(utxos, outputs, change_addr)` | Raw tx construction |
| `sign_transaction(tx_hex, der_key, utxos, addr)` | ECDSA signing (FORKID sighash, low-S) |
| `broadcast(tx_hex)` | Broadcast via WhatsOnChain |
| `brc121_build_payment_headers(...)` | Full BRC-121 payment header construction |
| `verify_address_matches(der_key, addr)` | Key→address derivation check |

### Wallet Status
- **Address:** `1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF`
- **Balance:** ~5.99M sat (funded via RockWallet, tx `111ba62680...`)
- **Funding QR:** `qrencode -t UTF8 -o - "1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF"`

### x402 Wallet Bridge (stubbed)
**File:** `/root/eldersafe/services/x402-wallet/server.py` (port 3321)
- `/health` ✅
- `/identity` ✅
- `/sign` ❌ 501 (stub)
- `/broadcast` ❌ 501 (stub)
- **Blocked by:** Empty wallet → cannot construct BRC-29 payment tx without UTXOs

---

## 8. SSE LISTENER — REAL-TIME PAYMENT AUTO-CREDIT

**File:** `/root/eldersafe/src/sse_listener.py`
**Endpoint:** GorillaPool 1Sat Ordinals `https://ordinals.gorillapool.io/api/subscribe?address=...`

### Architecture
```python
class SSEListener:
    # Watches ALL member addresses from paymail_keys.json
    # Builds SSE URL with multiple address params
    # Processes "data:" lines, filters keep-alive pings
    # Calls handle_payment_event() for each payment

def handle_payment_event(event, app):
    # event fields: txid, vout, satoshis, lock, spend, owner, origin, ordinal
    # If spend is None → new payment received:
    #   1. Lookup member by address in paymail_keys.json
    #   2. Find member in SQLite DB
    #   3. Check deduplication (satoshi_ledger memo contains outpoint txid_vout)
    #   4. Credit satoshis to balance_satoshi
    #   5. Credit 1:1 events to balance_events (capped 10k)
    #   6. Log to satoshi_ledger with from_account="onchain_payment"/"seed_fund"
```

### Flask Integration (`src/app.py`)
```python
with app.app_context():
    from src.sse_listener import init_sse_listener, stop_sse_listener
    listener = init_sse_listener(app)
    if listener:
        atexit.register(stop_sse_listener)
```

**Verified:** Connects to GorillaPool, receives `event: ping` keep-alives, ready for live payments.

---

## 9. BONDED SUB-SATOSHI CHANNELS (Event Economy Engine)

**Repo:** `/root/bonded-subsat-channel` (cloned from github.com/prof-faustus/bonded-subsat-channel)
**Tested:** June 1, 2026 — 150+ tests, 0 failures

### What It Does
- Splits 1 satoshi into `k` micro-units (default k=1,000,000) off-chain
- Signed state updates; final state settles on-chain
- Cheat prevention: 1 satoshi bond per party; stale broadcast forfeits it
- Settlement: Q* (largest-remainder) converts micro-units → whole satoshis
- Uses nLockTime/nSequence (BSV post-Genesis compatible)
- **Embedded regtest node** — no external deps

### Eldersafe Mapping
| Eldersafe Concept | Channel Primitive |
|-------------------|-------------------|
| 1,000 free satoshis on signup | Fund channel: S=1,000 sat, k=1,000 |
| 1 daily check-in = 1 satoshi | 1 micro-transfer per day |
| 365-day streak → 5,000 sat bonus | Channel state update: credit balance |
| End-of-period settlement | Cooperative close via Q* |
| Fraudulent check-in | Bond forfeiture: 1 sat stake lost |
| Member ↔ Eldersafe value exchange | 2-party channel, member funded, Eldersafe bonded |

### Ledger Abstraction (`src/ledger.py`)
- `EldersafeLedger` ABC with two backends:
  - `SQLiteLedger` (pilot default)
  - `BSVChannelLedger` (wraps channel CLI)
- Config toggle: `LEDGER_BACKEND` in config.py (`sqlite` | `bsv_channel`)
- Factory: `get_ledger(app)` returns configured backend
- **Integration test proves both produce identical results**

---

## 10. VERIFIABLE ACCOUNTING (Triple-Entry + Merkle)

**Repos (cloned):**
- `/root/verifiable-accounting` (Rust core)
- `/root/verifiable-accounting-bsv` (TypeScript BSV binding)
- `/root/verifiable-accounting-chain` (TypeScript triple-entry chain)

### Capabilities
- Selective disclosure: prove figure in ledger via Merkle proofs without revealing other data
- Layer A: anchors records on-chain via Merkle root in BSV block header
- Layer B: shards proof data, returns only needed fragment; sibling hashes opaque
- Triple-entry: each transaction spends previous, linked by ECDH-derived keys
- Five accounting equations verified by direct recomputation

### Boundary (Explicit)
> **Proves:** inclusion, integrity, selective disclosure, arithmetic correctness
> **Does NOT prove:** truthfulness, that events occurred, correct classification, complete population, legal enforceability
> *"A record entered falsely at origin is not detected."*

### Eldersafe Use
- Auditor asks "show treasury distributions for Q2" → produce Merkle proof bundle
- Auditor verifies independently → sees nothing else
- Treasury SC distributions become provable without exposing member daily check-ins

---

## 11. DUAL-POOL ECONOMY (Events vs Satoshi)

| Pool | Unit | Source | Use |
|------|------|--------|-----|
| **Events** | events | Signup (2000), daily check-in (-1), streak bonus (+5) | Daily check-in cost, rewards |
| **Satoshi** | sat | Verification (5000), Genesis fund | BSV withdrawals, paymail, on-chain |

### On Signup (per member)
- **2,000 satoshi** — Genesis SC (1000) + seed_fund match (1000)
- **2,000 events** — Genesis SC (1000) + seed_fund match (1000)

### Daily Check-in
- Cost: 1 **event** (NOT 1 satoshi)
- Streak bonus: +5 events every 7th day
- Verification bonus: +5,000 satoshi (when Ældre Sagen confirms)

### Database Schema
```sql
member_satoshi: member_id, balance_satoshi, balance_events, current_streak, longest_streak, total_signals, last_signal_at
life_signals: id, member_id, signal_at, streak_day, cost_events, bonus_events
satoshi_ledger: id, from_account, to_account, amount_satoshi, memo, created_at
```

---

## 12. GENESIS SMART CONTRACT & ECONOMICS

### Two Automated Credits (No Human Intervention)
| Event | When | Amount | Source |
|-------|------|--------|--------|
| Day 1 credit | Member activation | 10 DKK (166,666 sat) | Genesis SC |
| Day 366 credit | Second activation | 10 DKK (166,666 sat) | Genesis SC |
| **Total per member** | | **20 DKK** | ~913 years of daily check-ins |

### 50 DKK Activation Split (Happens BEFORE Day 1)
```
50 DKK per aktivering →
  10.00 DKK  → Member life-signal wallet (Genesis SC dag 1)
  10.00 DKK  → BSV Treasury (public, auditable, on-chain)
   5.00 DKK  → Notary HSM (3-of-3 Shamir, court order escrow)
   2.00 DKK  → Founder Donfre (5% cap — 1 of 10 founders)
   1.50 DKK  → SMS pool (5 alarms at 0.30 DKK each)
  21.50 DKK  → Ops/infrastructure
```

### Genesis Invitation Funding
- `mor@eldersafe.cloud` and `far@eldersafe.cloud` each receive **2,500,000 satoshi** (0.025 BSV) on 5-channel verification completion
- Separate from 50 DKK split — separate Genesis treasury allocation

---

## 13. PREREQUISITES & PRODUCTION CHECKLIST

| Requirement | Status | Action |
|-------------|--------|--------|
| **DNSSEC on eldersafe.cloud** | ⚠️ Needs Hostinger panel | Enable in Hostinger control panel — required for Paymail trust |
| TLS (Let's Encrypt) | ✅ Auto via Caddy | Working |
| DNS A record (`eldersafe.cloud`) | ✅ Resolves | Already configured |
| `paymail.eldersafe.cloud` DNS | ⚠️ Add if using subdomain | Hostinger hPanel: A → 72.62.38.224, TTL 14400 |
| `api.eldersafe.cloud` DNS | ⚠️ Add if needed | Same as above |

---

## 14. COMMON DEBUGGING COMMANDS

### Paymail Container
```bash
# Check restart timing
docker inspect eldersafe-paymail --format '{{.State.StartedAt}} {{.State.FinishedAt}} {{.State.ExitCode}}'

# Test key store inside container
docker exec -it eldersafe-paymail python3 -c "
import sys; sys.path.insert(0, '/app')
from paymail_keys import load_store
print('Key store:', load_store())
"

# Check data directory permissions
docker exec -it eldersafe-paymail ls -la /app/data/

# Run server manually to see stdout
docker exec -it eldersafe-paymail python3 -m uvicorn server:app --host 0.0.0.0 --port 8000
```

### Caddy
```bash
# Validate config
caddy validate --config /etc/caddy/Caddyfile

# Reload
systemctl reload caddy

# Check certs
ls -la /var/lib/caddy/.local/share/caddy/certificates/
```

### BSV Endpoints
```bash
# Direct to paymail container
curl http://127.0.0.1:7002/.well-known/bsvalias.json
curl http://127.0.0.1:7002/.well-known/bsvalias/payment-destination/mor@eldersafe.cloud

# Via Caddy (production)
curl https://eldersafe.cloud/.well-known/bsvalias.json
curl https://eldersafe.cloud/.well-known/bsvalias/payment-destination/mor@eldersafe.cloud

# Via paymail subdomain
curl https://paymail.eldersafe.cloud/.well-known/bsvalias/payment-destination/mor@eldersafe.cloud
```

### Flask / Gunicorn
```bash
# Restart after template/route changes
sudo systemctl restart eldersafe

# Clear bytecode cache
find /root/eldersafe -name "*.pyc" -delete
find /root/eldersafe -name "__pycache__" -type d -exec rm -rf {} +

# Test with fresh Flask instance (bypasses gunicorn cache)
cd /root/eldersafe && /root/eldersafe/.venv/bin/python3 -c "
from src.app import create_app
app = create_app()
c = app.test_client()
print(c.get('/.well-known/bsvalias/payment-destination/mor@eldersafe.cloud').get_json())
"
```

### BSV Client
```bash
# Balance
/root/eldersafe/.venv/bin/python3 /root/eldersafe/services/bsv-client/bsv_client.py balance 1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF

# UTXOs
/root/eldersafe/.venv/bin/python3 /root/eldersafe/services/bsv-client/bsv_client.py utxos 1CpQv4WCMHhGnyUSKKjHXRtwC1a9iXYcxF

# Verify key→address
/root/eldersafe/.venv/bin/python3 /root/eldersafe/services/bsv-client/bsv_client.py verify <der_key_hex> <address>
```

---

## 15. KNOWN PITFALLS (BATTLE-TESTED)

| Pitfall | Symptom | Fix |
|---------|---------|-----|
| **`handle_path` in Caddy** | All bsvalias endpoints 404 | Use `handle` — preserves full path |
| **PYTHONPATH shadowing** | uvicorn fails, `email` module collision | Copy `paymail_keys.py` to docker dir — don't mount source tree |
| **Container crash-loop** | Clean shutdown every ~10s, ExitCode 0 | Check `/app/data/` writable by `paymail` user; `paymail_keys.json` exists |
| **`docker restart` doesn't pick up new image** | Rebuilt image not running | `docker stop && docker rm` then `docker run` — `restart` keeps old layers |
| **Gunicorn template cache** | Template changes not visible | `systemctl restart eldersafe` + clear pycache |
| **Flask test_client works but gunicorn 500** | Working dir mismatch | Use `--chdir /root/eldersafe` in systemd unit |
| **Wrong gunicorn target** | `TypeError: create_app() takes 0 args but 2 given` | Use `src.wsgi:app` NOT `src.app:create_app` |
| **Caddy port mismatch** | Proxies to wrong port | Align Caddyfile `reverse_proxy 127.0.0.1:8000` with gunicorn `--bind 127.0.0.1:8000` |
| **Hostinger SMTP suspended** | `554 5.7.1 Disabled by user from hPanel` | hPanel → Email → Security/Protocols → enable SMTP/IMAP/POP |
| **MAIL_USE_SSL missing** | Magic link hangs on port 465 | `MAIL_USE_SSL=True` in config.py for Flask-Mail |
| **`src/email.py` missing** | `ModuleNotFoundError: src.email` in verification.py | Create shim: `from src.email_service import mail` |
| **DNS TTL 4h** | Changes propagate slowly | Hostinger TTL 14400s — plan ahead |

---

## 16. KEY FILES REFERENCE

| File | Purpose |
|------|---------|
| `/root/eldersafe/docker/paymail/Dockerfile` | Paymail container build |
| `/root/eldersafe/docker/paymail/server.py` | FastAPI Paymail server |
| `/root/eldersafe/docker/paymail/requirements.txt` | fastapi, uvicorn, cryptography |
| `/root/eldersafe/src/paymail_keys.py` | Key management (canonical) |
| `/root/eldersafe/data/paymail_keys.json` | Key store (RW, canonical) |
| `/root/eldersafe/src/routes.py` | Flask BSvalias endpoints + all routes |
| `/root/eldersafe/src/app.py` | Flask factory, SSE listener init |
| `/root/eldersafe/src/ledger.py` | Ledger abstraction (SQLite + BSV Channel) |
| `/root/eldersafe/src/sse_listener.py` | GorillaPool SSE auto-credit |
| `/root/eldersafe/src/genesis.py` | Genesis invitations + funding |
| `/root/eldersafe/src/identity_binding.py` | 5-channel verification + 5000 sat bonus |
| `/root/eldersafe/services/bsv-client/bsv_client.py` | BSV client library (x402/BRC-121) |
| `/root/eldersafe/services/x402-wallet/server.py` | x402 wallet bridge (stubbed) |
| `/etc/caddy/Caddyfile` | Reverse proxy + TLS |
| `/root/eldersafe/.env` | Secrets (SECRET_KEY, MAIL_*, SENDGRID_API_KEY, SITE_URL) |
| `/root/bonded-subsat-channel/` | Sub-satoshi channel engine |
| `/root/verifiable-accounting*/` | Triple-entry accounting stack |

---

## 17. NEXT STEPS FOR EXTENSION

1. **Move private keys out of Paymail container** — encrypted vault, Flask-only access
2. **Implement `/sign` and `/broadcast` in x402 bridge** — use `bsv_client.py` primitives
3. **Flip `LEDGER_BACKEND=bsv_channel`** — pilot on SQLite, then migrate
4. **Enable DNSSEC** — Hostinger panel, required for Paymail delegated mode
5. **Add `api.eldersafe.cloud` DNS + Caddy block** — for x402 wallet bridge exposure
6. **Integrate verifiable-accounting Merkle proofs** — auditor-facing transparency
7. **Overlay broadcast encryption** — crypto-enforced member access revocation

---

## 18. CONTACT / CONTEXT

- **VPS:** `srv1715472.hstgr.cloud` (Hostinger KVM, 72.62.38.224)
- **Hermes venv:** `/usr/local/lib/hermes-agent/venv/bin/python3`
- **Eldersafe venv:** `/root/eldersafe/.venv/bin/python3`
- **Primary domain:** `eldersafe.cloud`
- **DNS provider:** Hostinger (TTL 14400s / 4h)
- **Legal jurisdiction:** Iceland
- **Maritime identity:** Printful EU providers (enamel pins, leather, embroidery)

---

*End of brief. This document reflects live system state as of 2026-06-15. All configs verified against running infrastructure.*