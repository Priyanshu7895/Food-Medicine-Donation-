# Food & Medicine Donation Portal

A full MERN-stack project: donors post food/medicine donations, **verified** NGOs find and
request them (list, map or "near me"), and admins verify NGOs, review requests and watch
live analytics.

## What's new in v2

| Feature | What it does |
|---|---|
| **Expiry handling** | Expired items can't be posted; medicine needs an expiry date with at least 90 days left (`MEDICINE_MIN_SHELF_DAYS`). Items vanish from the NGO list on their expiry date. Cards show "Expires in 3 days" / "Expired" badges, and NGOs can sort by "Expiring soonest". |
| **NGO verification** | NGOs sign up with a registration number, city and optional certificate (PDF/image). Admins review it in the new *NGO verification* tab and approve or reject (with a reason). Only approved NGOs can request donations. |
| **Map + near me** | Donors drop a pin (click, drag, or GPS) when posting. NGOs switch between List and Map, use **Near me**, pick a radius (5-50 km) and sort by nearest. Uses Leaflet + OpenStreetMap (free, no API key). |
| **Notifications** | In-app bell with unread count, plus optional emails (Nodemailer) for: new request, request approved/rejected, NGO verified/rejected, new NGO waiting for review. |
| **Admin analytics** | KPI cards, donations-per-month chart, food vs medicine and status donuts, top donors, approval rate, items expiring soon, and CSV export for users / donations / requests. |
| **Polish** | Live impact counters on the home page, dashboard stat cards, filter chips, skeleton loaders, toast messages instead of `alert()`. |
| **Privacy** | A donor's street address and contact details are only revealed to an NGO after its request is approved. NGO certificates are stored privately and only admins can open them. |

## What's new in v3: pickup verification (OTP + QR)

A donation now only counts as **delivered** when the handover really happened.

1. An admin approves a request. The NGO gets a **6-digit code and a QR code** on *My requests > Ready for pickup*.
2. The NGO collects the items and shows the code to the donor.
3. On their dashboard the donor taps **Confirm pickup** and either types the code or scans the QR with their phone camera (or chooses a photo of it).
4. The donation and the request become *delivered*, and both sides are notified.

Safety rules:
- Codes expire after 48 hours (`PICKUP_CODE_HOURS` in `.env`).
- After 5 wrong attempts a code locks; the NGO taps **New code** to issue a fresh one (the old one stops working).
- Only the donor who owns the donation can confirm it, and only the NGO sees its code.
- The codes are not stored in the database. They are derived from a random value and your `JWT_SECRET`, so a leaked database does not reveal valid codes. (Changing `JWT_SECRET` invalidates open codes; NGOs just generate new ones.)
- If an approved pickup never happens, the donor can **Release** the donation, or the NGO can **Cancel request**. The item goes back on the list.

The camera needs `https://` or `http://localhost`. On any other address the scanner shows a message and
the donor can still type the code or pick a photo of the QR.

## Folder structure
```
donation-portal/
├── backend/     Express + MongoDB API
└── frontend/    React (Vite) app
```

## Prerequisites
- Node.js 18+ and npm
- MongoDB running locally (or a free MongoDB Atlas cluster)

## 1. Backend setup
```bash
cd backend
npm install          # installs the new "nodemailer" package too
cp .env.example .env # skip if you already have a .env; just add the new variables
# edit .env: MONGO_URI and JWT_SECRET are required
npm run dev
```
API: `http://localhost:5000` (health check: `GET /`).

### Create the admin account (new)
Admin sign-up is no longer open on the public form (anyone could make themselves admin).
Create it from the command line instead:
```bash
# set ADMIN_EMAIL, ADMIN_PASSWORD (and optionally ADMIN_NAME) in backend/.env, then:
npm run seed:admin
```
Existing admin accounts keep working. Running the command again with an existing email
promotes it to admin and resets its password.

### Optional: demo data
```bash
npm run seed:demo
```
Creates demo accounts (password `Demo@1234`), including one approved pickup so you can try the OTP/QR flow immediately (NGO `ngo@demo.portal` shows the code, donor `donor@demo.portal` confirms it) with donations spread over six months, so the
map and charts have something to show:

| Role | Email |
|---|---|
| admin | admin@demo.portal |
| donor | donor@demo.portal (also donor2@, donor3@) |
| NGO (verified) | ngo@demo.portal (also ngo2@) |
| NGO (pending, to demo verification) | ngo3@demo.portal |

Pins are scattered around Delhi by default. Set `DEMO_LAT` / `DEMO_LNG` in `.env` to use
your own city. Re-running the script only replaces `@demo.portal` accounts.

### Optional: email notifications
Leave `SMTP_HOST` empty and the app still works (in-app notifications only; emails are
skipped with one console warning). For Gmail: enable 2-step verification, create an
**App password**, then in `.env`:
```
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=you@gmail.com
SMTP_PASS=<the app password>
MAIL_FROM="Donation Portal <you@gmail.com>"
CLIENT_URL=http://localhost:5173
```

## 2. Frontend setup
```bash
cd frontend
npm install          # installs "leaflet", "qrcode" and "jsqr"
cp .env.example .env # skip if you already have one
npm run dev
```
App: `http://localhost:5173`. Optional `VITE_MAP_CENTER=lat,lng` sets where empty maps open
(default: India).

## 3. Try it out
1. Register a **donor**, post a donation (try a medicine with a short expiry to see the rule) and drop a map pin.
2. Register an **NGO** (with a registration number). It can browse, but "Request" is disabled until verified.
3. Log in as the **admin** (from `seed:admin`), open *NGO verification*, view the certificate and approve.
4. As the NGO, request the donation (try the Map view and Near me). The donor gets a notification.
5. As admin, approve the request: the NGO now sees the donor's contact, the pickup address and the pickup code.
6. Open the NGO's *My requests*: you'll see the pickup code and QR. As the donor, click **Confirm pickup** and type the code (or scan the QR from a second device).
7. Check the admin Overview tab for charts, and export a CSV.

## Roles
| Role  | Can do |
|-------|--------|
| donor | Post / edit (while available) / delete own donations, see which NGO requested them |
| ngo   | Browse and search donations (list, map, near me); request them once verified; see pickup details after approval |
| admin | Verify NGOs, approve/reject requests, manage users and donations, analytics + CSV export |

## Behaviour changes to be aware of
- Public sign-up can't create admins (use `npm run seed:admin`).
- Existing NGO accounts are treated as already verified. New NGO sign-ups start as pending.
- Approving a request no longer marks the donation delivered. It stays *requested* until the donor confirms the pickup.
- Requests approved before this update were already treated as delivered and still are.
- Donations can only be edited while their status is *available*.
- A request can only be decided once (pending to approved/rejected).
- Admins can't delete their own account.

## API additions
```
POST /api/auth/register              multipart (NGOs can attach "certificate")
GET  /api/donations/available        ?category &search &sort=newest|expiry|nearest &lat &lng &radius
GET  /api/requests/received          donor: requests on my donations
POST /api/requests/:id/verify-pickup donor: { code } OTP or QR token -> delivered
POST /api/requests/:id/new-code      NGO: issue a fresh pickup code
POST /api/requests/:id/cancel        NGO (pending/approved) or donor (approved): back to available
GET  /api/notifications              PUT /read-all, PUT /:id/read
GET  /api/public/stats               landing-page counters (no login)
GET  /api/admin/analytics            chart data
GET  /api/admin/ngos                 PUT /:id/verify   GET /:id/certificate
```

## Notes
- Donation photos are stored in `backend/uploads/` (public); NGO certificates in `backend/private_uploads/` (admin-only).
- On hosts with temporary disks (Render/Railway free tiers) uploaded files disappear on redeploy; use cloud storage such as Cloudinary for production.
- JWT tokens are kept in `localStorage` and sent as a Bearer token.
- Deployment: Render/Railway + MongoDB Atlas for the backend, Vercel/Netlify for the frontend. Set `CLIENT_URL` to your frontend URL and `VITE_API_URL` to your backend URL.
