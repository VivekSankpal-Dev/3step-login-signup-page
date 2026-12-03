# TaskFlow — Multi-Step Signup & Login System

A full-stack authentication application built with React, TypeScript, NestJS, PostgreSQL, Prisma and Docker.

## Required user journey

1. **Create account:** enter name, email, mobile, date of birth, gender, address and password.
2. **Upload documents:** upload a JPG/PNG profile image, identity proof and address proof (PDF/JPG/PNG, maximum 5 MB each).
3. **Email verification:** the backend sends a six-digit OTP after all three documents have been uploaded. OTP expires in 5 minutes; resend is available; five incorrect attempts are allowed per OTP.
4. **Login:** only verified accounts can log in with email and password.
5. **Dashboard:** successful login returns a JWT; the profile/dashboard API requires that token.

## Features

- bcrypt password hashing and DTO validation
- Registration-only JWT for pre-verification document uploads
- Six-digit hashed OTP, five-minute expiry, resend and attempt limit
- JWT-protected profile and profile update
- Multer uploads with MIME and 5 MB checks
- PostgreSQL relationships and Prisma migrations
- Swagger documentation at `/api/docs`
- Docker Compose with persistent PostgreSQL volume

## Project structure

```text
Task01-Signup-Login/
├── backend/
│   ├── prisma/schema.prisma
│   ├── prisma/migrations/
│   ├── src/auth/
│   ├── Dockerfile
│   └── .env.example
├── frontend/src/
├── docker-compose.yml
├── requests.http
└── README.md
```

## Setup

### 1. Configure environment

```powershell
Copy-Item backend/.env.example backend/.env
```

Edit `backend/.env` locally. Set a long random `JWT_SECRET` and valid SMTP credentials. Never commit `.env`.

For local backend development, use:
`DATABASE_URL="postgresql://signup_user:signup_password@localhost:5432/signup_login_db?schema=public"`

Docker Compose overrides the database host to `postgres` inside the container network.

### 2. Start PostgreSQL and backend with Docker

```powershell
docker compose up -d --build
docker compose ps
docker compose logs backend --tail=50
```

The backend runs at `http://localhost:3000`; Swagger is at `http://localhost:3000/api/docs`.

### 3. Start frontend

In a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal (normally `http://localhost:5173`).

### 4. Local backend development (optional)

If you prefer running NestJS outside Docker, start PostgreSQL first, then:

```powershell
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Save personal details and return short-lived registration token |
| POST | `/auth/documents` | Upload required documents using registration token |
| POST | `/auth/send-otp` | Send OTP after all required documents exist |
| POST | `/auth/verify-otp` | Verify OTP and activate account |
| POST | `/auth/resend-otp` | Resend OTP by registered email |
| POST | `/auth/login` | Login and receive access JWT |
| GET | `/auth/profile` | Get current user's profile (JWT required) |
| PATCH | `/auth/profile` | Update bio (JWT required) |
| DELETE | `/auth/documents/:id` | Delete own document (JWT required by API implementation) |

See `requests.http` for REST Client request examples. Swagger UI is available at `/api/docs`.

## Security notes

- Registration token expires after 30 minutes and is intended only for document uploads and sending OTP.
- Access token expires after 15 minutes.
- OTP is stored as a bcrypt hash, never as plain text.
- File extensions are assigned from the validated MIME type.
- Use a fresh Gmail App Password; do not share it or commit it.
- For production, use HTTPS, stricter CORS, rate limiting, stronger file-content inspection and token revocation/refresh strategy.

## GitHub submission

Commit the source, migrations, Docker configuration, `.env.example`, README and REST Client collection. Do not commit `.env`, uploaded personal documents, `node_modules`, `dist` or secrets.
