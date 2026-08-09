# Trackfolio Backend

Placement Drive Tracker — Node.js/Express + PostgreSQL backend.

## Setup

1. **Install dependencies**
   ```
   npm install
   ```

2. **Set up PostgreSQL**
   - Easiest: create a free database at [neon.tech](https://neon.tech) or [supabase.com](https://supabase.com) (no local install needed)
   - Or install PostgreSQL locally and create a database named `trackfolio`

3. **Run the schema**
   - Copy the contents of `db/schema.sql`
   - Run it against your database (via the Neon/Supabase SQL editor, or `psql`, or a GUI like TablePlus/pgAdmin)

4. **Configure environment variables**
   ```
   cp .env.example .env
   ```
   Then edit `.env`:
   - `DATABASE_URL` — your PostgreSQL connection string (Neon/Supabase give you this directly)
   - `JWT_SECRET` — any long random string (e.g. generate one with `openssl rand -base64 32`)

5. **Run the server**
   ```
   npm run dev
   ```
   (or `npm start` if you don't have nodemon)

   You should see:
   ```
   Connected to PostgreSQL
   Trackfolio backend listening on port 5000
   ```

## Testing with Postman

**1. Signup**
```
POST http://localhost:5000/auth/signup
Body (JSON):
{
  "name": "Manasa",
  "email": "manasa@example.com",
  "password": "test1234"
}
```
Copy the `token` from the response.

**2. Create a drive**
```
POST http://localhost:5000/drives
Headers: Authorization: Bearer <paste token here>
Body (JSON):
{
  "company_name": "TCS",
  "role": "SDE Intern",
  "deadline": "2026-09-15"
}
```

**3. List drives**
```
GET http://localhost:5000/drives
Headers: Authorization: Bearer <token>
```

## What's built so far
- [x] Signup / Login (JWT auth)
- [x] Drives CRUD (Create, Read, Update, Delete)
- [ ] Notes (per drive)
- [ ] Checklists (per drive)
- [ ] JD upload
- [ ] AI microservice (skill-gap analysis)

## Next steps
See the project build plan — Notes and Checklists follow the exact same
pattern as `routes/drives.js` (Controller → Query → Response, scoped to
`req.userId` via the drive's ownership).
