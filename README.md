# Addis SafeCity

**Report. Connect. Respond. Resolve.**
A multilingual (English, አማርኛ, Afaan Oromoo, ትግርኛ), accessible incident reporting and response platform for Addis Ababa.

```
addis-safecity/
├── backend/    Node.js + Express + Prisma + Socket.IO API (PostgreSQL on Neon)
├── frontend/   React + Vite + Tailwind + i18next + Leaflet web app
└── docs/       Architecture notes
```

> SafeCity is **not** an emergency dispatch service. The app says so everywhere it matters, never claims a service was dispatched, and only shows emergency phone numbers that *you* configure.

## Roles

| Role | Can do |
|---|---|
| Resident | Register, report (text / voice dictation / voice note, photos, video, GPS or map pin), track own reports, comment, notifications, community map (approximate positions), FAQ + chatbot |
| Administrator | Review, verify / reject / request info, set priority and category, assign teams (multi-team), reopen, mark duplicates, users, teams, categories + routing rules, FAQs + languages, analytics + CSV export, audit log |
| Response team | See own assignments, accept / decline (reason required), update progress (responding / on hold / resolved / unable), notes + evidence uploads, history |
| City authority | Aggregated city dashboard: distribution, hotspots, team performance, trends, export. No reporter identities or media |

## Quick start

Requirements: Node.js 18.18+ and a free [Neon](https://neon.tech) project.

```bash
# 1. Backend
cd backend
cp .env.example .env          # fill DATABASE_URL, DIRECT_URL, JWT_SECRET (see comments inside)
npm install
npx prisma generate
npx prisma migrate dev --name init   # creates tables in Neon and a migrations/ folder (commit it)
npm run seed                         # categories, teams, routing, FAQs, demo accounts, SAMPLE incidents
npm run dev                          # http://localhost:4000

# 2. Frontend (new terminal)
cd frontend
npm install
npm run dev                          # http://localhost:5173  (proxies /api and /socket.io to :4000)
```

`npm run seed` prints the demo account password once (or set `SEED_PASSWORD`). Demo accounts:
`admin@`, `authority@`, `resident@`, and one per team (`fire@`, `police@`, `medical@`, `traffic@`, `flood@`, `infrastructure@`, `waste@`) `safecity.example`.
**Delete or change them before any real deployment.** Sample incidents are tagged `[SAMPLE]` / "Sample data" in the UI.

Neon notes: use the **pooled** connection string for `DATABASE_URL` and the **direct** one for `DIRECT_URL` (migrations).

## Environment variables

All backend settings are documented in `backend/.env.example` (database, JWT, cookies, uploads, AI provider, emergency contacts, Web Push, SMTP, SMS webhook, retention). Frontend: `frontend/.env.example` (`VITE_API_URL` for production). Secrets live only in the backend.

## Architecture

* **Auth**: bcrypt (cost 12) password hashing, JWT in an **httpOnly cookie** (not readable by JS), account lockout after 5 failed logins, role-based authorization middleware on every route, CSRF guard (`X-Requested-With` header + strict CORS allow-list).
* **Incident lifecycle** (enforced in `backend/src/services/incident.service.js`): Submitted → Under Verification → Verified → Assigned → Responding → Resolved, plus Rejected/Invalid, Unable to Resolve, Reopened, Cancelled. Every change writes `IncidentStatusHistory` (previous, new, user, time, note). Multiple teams per incident (e.g. Police + Medical): the incident status is derived from all active assignments.
* **Routing**: `RoutingRule` table (category → ordered teams), editable by admins. Admins still choose and confirm the assignment.
* **Real-time**: Socket.IO rooms `user:<id>`, `role:<ROLE>`, `team:<id>`; authenticated via the same cookie. Events carry no personal data; clients refetch.
* **Notifications**: stored as `type + params` and translated on the client in the user's language. Optional Web Push, email (SMTP) and SMS (HTTP webhook) respect per-user preferences. Assignment messages say "assigned in SafeCity" and explicitly do not confirm a real dispatch.
* **Media**: validated by magic bytes (not file name), per-type size limits, random names, served only through an authenticated, permission-checked endpoint (`/api/media/:id`). Local disk by default (`UPLOAD_DIR`); swap `middleware/upload.js` for S3/Cloudinary for production hosting with ephemeral disks.
* **Chatbot**: `POST /api/chat`. Uses your AI provider (`AI_PROVIDER=anthropic|openai`, key stays on the server) grounded on the FAQ table, with a strict safety prompt. Falls back to FAQ keyword search when the AI is off or fails. Emergency words trigger a localized "contact official services directly" notice. AI-assisted category suggestion uses the same provider with a keyword fallback.
* **Duplicate detection**: same category within 200 m in the last 48 h among open reports, shown to the resident before sending and markable by admins.
* **Analytics**: SQL aggregates (category, neighborhood, trend, ~1 km hotspot cells, verification / response / resolution times, per-team performance), filterable, CSV export with formula-injection protection and approximate coordinates only.
* **Privacy**: public map shows approximate positions (~110 m) for other people's reports; reporter can hide identity from teams and authorities; authorities get no media or identities; resident self-service account erasure; optional retention job (`RETENTION_DAYS`) anonymises closed incidents and deletes their media; chat history is **not** stored unless `CHAT_HISTORY_ENABLED=true`.

## Database

`backend/prisma/schema.prisma`: User, UserPreference, SupportedLanguage, ResponseTeam, TeamMember, IncidentCategory, RoutingRule, Incident, IncidentMedia, IncidentStatusHistory, IncidentAssignment, IncidentNote, Notification, PushSubscription, ChatMessage, FAQ, AuditLog, with enums, foreign keys, unique constraints and indexes (status, category, reporter, created time, neighborhood, lat/lng).

## Languages, voice and accessibility

* UI strings: `frontend/src/i18n/locales/{en,am,om,ti}.json`. `npm run check:i18n` fails if any key is missing in a language or used in code but undefined. Category names and FAQs are stored per language in the database and editable by admins.
* **Human review required.** The Amharic, Afaan Oromoo and Tigrinya translations were drafted without a native-speaker review. Have fluent speakers verify all of them, **especially emergency wording**, before public launch.
* Fonts: Atkinson Hyperlegible (designed for low vision) + Noto Sans Ethiopic.
* **Speech-to-text** uses the browser Web Speech API. Support for Amharic / Afaan Oromoo / Tigrinya is limited and varies by browser and OS. The app reports when a language isn't supported and offers typing or a recorded **voice note** (attached to the report) instead. For server-side transcription, add a provider such as Google Cloud Speech-to-Text (supports Amharic) behind a new backend endpoint.
* **Text-to-speech** only uses an installed voice for the selected language. If the device has none, the button says so rather than mispronouncing with another language's voice.
* Accessibility features: skip link, visible focus rings, keyboard operable controls, 44 px touch targets, labelled forms with `aria-describedby` errors, live regions for toasts and chat, icons plus text on every status/priority/category, high-contrast mode, text-size control, light/dark themes, reduced-motion support, responsive layout. Logical CSS properties are used so right-to-left languages can be added later (`dirOf()` in `i18n/index.js`).

## Colors

Brand (deep blue / teal / emergency red / amber / green), status, priority and role colors are defined once in `frontend/src/index.css` (theme tokens) and `frontend/src/constants/colors.js`. Category colors come from the database.

## Deployment

* Backend: any Node host (Render, Railway, Fly, VPS). Set env vars, run `npx prisma migrate deploy` then `npm start`. Behind HTTPS set `COOKIE_SECURE=true`; if the frontend is on a different site set `COOKIE_SAMESITE=none` and `CLIENT_ORIGINS=https://your-frontend`. Persist `UPLOAD_DIR` or switch to object storage.
* Frontend: `cd frontend && VITE_API_URL=https://api.example.com npm run build`, host `dist/` on any static host with an SPA fallback to `index.html`.
* Place search on the map uses the public OpenStreetMap Nominatim service and the map uses the public OSM tile server; both have usage policies. For real traffic use a commercial or self-hosted tile/geocoding provider.

## Testing

* `npm test` (root): backend unit tests (lifecycle rules, geo math, CSV safety, reference codes, emergency detection) and the i18n key check.
* Manual test plan: register → report with photo + GPS → admin verify → assign → team accept → respond → resolve → resident sees updates and notification; repeat in each language; try voice dictation in each language/browser; keyboard-only run; screen reader pass; mobile layout; high-contrast and dark mode.

## Known limitations / what to do next

* Not verified against a live Neon database, in a real browser, or with real speech engines when this code was generated. Expect to do a first-run shake-down.
* No automated API integration tests or end-to-end tests yet.
* SMS/email are generic adapters; configure and test your providers.
* Official emergency numbers are intentionally not hard-coded; add verified numbers in `EMERGENCY_CONTACTS`.
