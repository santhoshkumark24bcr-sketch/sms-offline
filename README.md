# SmartEdu — School Management System

A React frontend with a self-hosted **Express + MongoDB** backend. This
project no longer uses Supabase anywhere — database, authentication, file
storage, and realtime updates are all handled by the server in `/server`,
backed by MongoDB (visible/manageable in **MongoDB Compass**).

## Project structure

```
.
├── src/                    # React frontend (Vite + TypeScript)
│   └── integrations/mongo/ # API client — talks to the /server backend
├── server/                 # Express + MongoDB backend (was Supabase)
│   ├── src/routes/         # REST API, auth, RPCs, file storage
│   └── README.md           # Backend setup instructions
└── README.md                # you are here
```

## Running it locally

You need two things running at once: the backend, then the frontend.

### 1. Start MongoDB

Install MongoDB Community Server if you don't have it:
https://www.mongodb.com/docs/manual/installation/, then start it (it
listens on `mongodb://localhost:27017` by default — this is also what
**MongoDB Compass** connects to, to view your data).

### 2. Start the backend

```sh
cd server
cp .env.example .env      # defaults work out of the box with local MongoDB
npm install
npm start
```

This auto-creates a default admin account on first run (printed in the
console — default `admin@smartedu.com` / `Admin@123`, configurable in
`server/.env`). Full details: [`server/README.md`](./server/README.md).

### 3. Start the frontend

In a separate terminal, from the project root:

```sh
npm install
npm run dev
```

The frontend reads `VITE_API_URL` from `.env` (already set to
`http://localhost:4000`, matching the backend's default port).

### 4. Open MongoDB Compass

Connect to `mongodb://localhost:27017` and open the `sms_project` database
to browse/query all your data directly — collections appear as the app
writes to them (profiles, classes, homework, attendance_records, etc.).

## Tech stack

- **Frontend**: React, TypeScript, Vite, Tailwind, shadcn/ui, TanStack Query
- **Backend**: Node.js, Express, MongoDB (native driver), JWT auth, GridFS
  (file storage), Socket.IO (realtime)
- **Offline support**: IndexedDB-backed query cache and mutation queue
  (unchanged from before — this worked against the API layer either way)

## Notes

- All authentication is now handled by the backend (JWT + bcrypt), not any
  third-party auth provider.
- File uploads (homework attachments, materials, avatars) are stored in
  MongoDB via GridFS instead of Supabase Storage.
- See [`server/README.md`](./server/README.md) for the full API shape,
  permission model, and known limitations of this migration.
