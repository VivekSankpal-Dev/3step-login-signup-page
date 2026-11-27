# Multi-Step Signup & Login System

A full-stack authentication application built using React, TypeScript, NestJS, PostgreSQL, and Prisma.

## Features

### 1. Multi-Step Registration
- Personal information form
- Email and mobile number validation
- Date of birth and gender
- Password and confirm password
- Password hashing using bcrypt

### 2. Document Upload
- Profile image upload
- Identity proof upload
- Address proof upload
- File type and size validation
- View and delete uploaded documents
- Optional user bio

### 3. Email OTP Verification
- Six-digit OTP verification
- OTP expires after 5 minutes
- Resend OTP functionality
- Maximum 5 incorrect attempts
- Account activation after successful verification

### 4. Login & Authentication
- Email and password login
- JWT-based authentication
- Protected API routes
- User profile management
- Logout functionality

## Technology Stack

**Frontend**
- React
- TypeScript
- React Hooks
- React Hook Form
- Zod

**Backend**
- NestJS
- REST API
- JWT
- Passport
- bcrypt
- Multer
- Nodemailer
- Swagger

**Database & Tools**
- PostgreSQL
- Prisma ORM
- Docker
- Git and GitHub

## Project Structure

```text
Task01-Signup-Login/
├── backend/
│   ├── prisma/
│   ├── src/
│   ├── uploads/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   └── package.json
├── docker-compose.yml
└── README.md
```

## Prerequisites

- Node.js
- npm
- Docker Desktop
- Git

## Installation & Setup

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
cd Task01-Signup-Login
```

### 2. Start PostgreSQL

```bash
docker compose up -d
```

### 3. Configure Backend

```bash
cd backend
npm install
```

Create a `.env` file using `.env.example` and configure the database, JWT, and SMTP credentials.

### 4. Run Database Migration

```bash
npx prisma migrate deploy
npx prisma generate
```

### 5. Start Backend

```bash
npm run start:dev
```

Backend URL: `http://localhost:3000`

Swagger API Documentation: `http://localhost:3000/api/docs`

### 6. Start Frontend

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

Open the frontend URL displayed in the terminal.

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | `/auth/register` | Register user |
| POST | `/auth/verify-otp` | Verify email OTP |
| POST | `/auth/resend-otp` | Resend OTP |
| POST | `/auth/login` | Login |
| GET | `/auth/profile` | Get user profile |
| PATCH | `/auth/profile` | Update profile |
| POST | `/auth/documents` | Upload documents |
| DELETE | `/auth/documents/:id` | Delete document |

## Environment Variables

Refer to `backend/.env.example` for the required environment variables.

Never commit your actual `.env` file or secret credentials.

## Security

- Password hashing with bcrypt
- JWT-based authentication
- Protected routes
- DTO validation
- OTP expiration and attempt limits
- File type and size validation

## Author

**Vivek Sankpal**

