# Architecture overview

```
Browser (React SPA)
  ├─ REST  /api/*      → Express (auth cookie, RBAC, zod validation, rate limits)
  ├─ WS    /socket.io  → Socket.IO (rooms by user / role / team)
  └─ Maps  OpenStreetMap tiles (Leaflet), Nominatim search

Express API
  ├─ routes → controllers → services (incident lifecycle, routing, notifications, chatbot)
  ├─ Prisma ORM → Neon PostgreSQL
  ├─ Local media storage (authenticated streaming)
  └─ Optional: AI provider, Web Push, SMTP, SMS webhook

Status flow
  SUBMITTED → UNDER_VERIFICATION → VERIFIED → ASSIGNED → RESPONDING → RESOLVED
       ↘ REJECTED   ↘ CANCELLED     ASSIGNED/RESPONDING → UNABLE_TO_RESOLVE
  RESOLVED / REJECTED / UNABLE_TO_RESOLVE → REOPENED → (verify / assign again)
```

Permissions are enforced in the API (not only in the UI): see `backend/src/routes/index.js` and `services/incident.service.js` (`canAccessIncident`, `canViewMedia`, `serializeIncident`).
