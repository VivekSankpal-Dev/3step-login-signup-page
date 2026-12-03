# Three-Step Signup & Login System

A full-stack authentication application built using **React, TypeScript, NestJS, PostgreSQL, Prisma and Docker**. The application provides a secure multi-step user registration process with profile details, document uploads, email OTP verification, login and a protected dashboard.

## Features

- Three-step user registration process
- Personal information and profile details
- Optional bio field with a maximum length of 300 characters
- Password hashing using bcrypt
- Input validation using DTOs
- Registration-only JWT for pre-verification operations
- Profile image and document uploads
- Email verification using a six-digit OTP
- OTP expiration and attempt limit
- OTP resend functionality
- Login restricted to verified accounts
- JWT-protected profile and dashboard APIs
- Profile viewing and updating
- Password change functionality
- PostgreSQL database with Prisma ORM
- Docker Compose configuration
- REST API testing using `requests.http`

## User Registration Workflow

### Step 1: Account Information

The user provides the required personal and account details:

- Full name
- Email address
- Mobile number
- Date of birth
- Gender
- Address
- Password and confirm password

### Step 2: Profile and Documents

The user can provide additional profile information and upload the required documents.

- Profile image
- Identity proof
- Address proof
- Optional bio (maximum 300 characters)

The application validates the uploaded files according to the configured file type and size restrictions.

### Step 3: Email Verification

- The backend sends a six-digit OTP to the registered email address after the required documents have been uploaded.
- The OTP is stored as a bcrypt hash.
- OTP validity is limited to five minutes.
- Users can request a new OTP.
- A maximum of five incorrect attempts is allowed for an OTP.

After successful email verification, the account becomes eligible for login.

### Login and Dashboard

- Users log in using their registered email and password.
- Only verified accounts can log in.
- Successful login returns an access JWT.
- Protected APIs require a valid JWT.
- Users can view and update their profile.

## Technology Stack

| Layer | Technology |
|---|---|
| Frontend | React.js, TypeScript |
| Build Tool | Vite |
| Styling | CSS |
| Backend | NestJS |
| Database | PostgreSQL |
| ORM | Prisma |
| Authentication | JWT, Passport |
| Password Hashing | bcryptjs |
| Email Service | Nodemailer |
| File Upload | Multer |
| Containerization | Docker, Docker Compose |
| API Testing | REST Client |

## Project Structure

```text
3step-login-signup-page/
│
├── backend/
│   ├── prisma/
│   │   ├── migrations/
│   │   └── schema.prisma
│   │
│   ├── src/
│   │   ├── auth/
│   │   │   ├── dto/
│   │   │   ├── guards/
│   │   │   ├── strategies/
│   │   │   ├── auth.controller.ts
│   │   │   └── auth.service.ts
│   │   │
│   │   ├── prisma/
│   │   ├── app.module.ts
│   │   └── main.ts
│   │
│   ├── Dockerfile
│   └── package.json
│
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── App.css
│   │   └── index.css
│   └── package.json
│
├── docker-compose.yml
├── requests.http
├── .gitignore
└── README.md
```

## Installation and Setup

### 1. Prerequisites

Install the following tools:

- Node.js and npm
- Docker Desktop
- Git
- Visual Studio Code (recommended)

### 2. Clone the Repository

```powershell
git clone https://github.com/VivekSankpal-Dev/3step-login-signup-page.git

cd 3step-login-signup-page
```

### 3. Configure Environment Variables

Create the backend environment file:

```powershell
Copy-Item backend/.env.example backend/.env
```

Configure the required database, JWT and SMTP environment variables in `backend/.env`.

Use a strong random JWT secret and valid SMTP credentials.

For local backend development, the PostgreSQL connection URL should use `localhost`:

```env
DATABASE_URL="postgresql://signup_user:signup_password@localhost:5432/signup_login_db?schema=public"
```

When running inside Docker Compose, the database hostname must refer to the PostgreSQL service on the Docker network.

**Security:** Never commit `.env` files, SMTP passwords, JWT secrets or other credentials to GitHub.

### 4. Start PostgreSQL and Backend Using Docker

From the project root directory, run:

```powershell
docker compose up -d --build
```

Check the running containers:

```powershell
docker compose ps
```

Check backend logs:

```powershell
docker compose logs backend --tail=50
```

The backend API is available at:

```text
http://localhost:3000
```

### 5. Start the Frontend

Open a second terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open the Vite development URL shown in the terminal. Normally:

```text
http://localhost:5173
```

### 6. Local Backend Development (Optional)

If you want to run NestJS outside Docker, first ensure PostgreSQL is running.

Then execute:

```powershell
cd backend
npm ci
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

## API Endpoints

The following endpoints correspond to the known authentication implementation:

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/signup` | Register a new user |
| POST | `/auth/send-otp` | Send email verification OTP |
| POST | `/auth/verify-otp` | Verify email OTP |
| POST | `/auth/login` | Authenticate a verified user |
| GET | `/auth/profile` | Retrieve authenticated user profile |
| PATCH | `/auth/profile` | Update profile information |
| PATCH | `/auth/registration/bio` | Update bio during registration |
| PATCH | `/auth/change-password` | Change account password |

Document upload, replacement and deletion routes are implemented separately. Refer to the backend controller and `requests.http` for their exact paths and request formats.

## Database and Prisma

The project uses PostgreSQL as its relational database and Prisma as its ORM.

The database includes models for:

- User
- Document
- OTP

To generate the Prisma client:

```powershell
cd backend
npx prisma generate
```

To apply existing migrations:

```powershell
npx prisma migrate deploy
```

To inspect database records during development:

```powershell
npx prisma studio
```

## Security

The application includes the following security measures:

- Passwords are hashed using bcryptjs.
- OTP values are stored as hashes.
- Registration operations use a separate registration token.
- Protected APIs require JWT authentication.
- DTO validation is used for incoming request data.
- Uploaded files are validated by the backend.
- OTP verification includes expiration and attempt restrictions.

For production deployment, consider HTTPS, rate limiting, stricter CORS configuration, file-content inspection, token revocation and a refresh-token strategy.

## API Testing

The repository includes a `requests.http` file containing REST Client examples for testing the authentication workflow.

You can use the REST Client extension in Visual Studio Code to execute API requests.

## GitHub Repository

Project source code:

[Three-Step Signup & Login System](https://github.com/VivekSankpal-Dev/3step-login-signup-page)

## Future Improvements

- Enhanced authentication and session management
- Improved file validation and storage
- Additional profile management features
- Better API monitoring and error handling
- Production deployment and performance optimization

---

**Developed using React, TypeScript, NestJS, PostgreSQL, Prisma and Docker.**
