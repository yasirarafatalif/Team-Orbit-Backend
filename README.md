# TeamOrbit — Backend

**A scalable, role-based project management SaaS backend built with Node.js, Express.js, TypeScript, PostgreSQL, and Prisma ORM.**

TeamOrbit is a project management platform designed to help organizations manage their teams, projects, tasks, subscriptions, and payments from a centralized workspace.

The backend provides a modular REST API with role-based access control, organization management, subscription billing, payment processing, and administrative capabilities.

---
## Live Demo & Project Links

| Resource | Link |
|---|---|
| Live Backend API | [Your Live Server URL](YOUR_LIVE_SERVER_URL) |
| API Base URL | `YOUR_LIVE_SERVER_URL/api/v1` |
| API Documentation | [API Integration](./API_INTEGRATION.md) |
| GitHub Repository | [TeamOrbit Backend](YOUR_GITHUB_REPOSITORY_URL) |
| Frontend Application | [TeamOrbit Frontend](YOUR_FRONTEND_URL) |

## Demo Accounts

You can use the following demo accounts to explore TeamOrbit's features.

### Demo User

| Field | Value |
|---|---|
| Email | `demo.user@example.com` |
| Password | `YOUR_DEMO_USER_PASSWORD` |
| Role | `MEMBER` |

### Demo Admin

| Field | Value |
|---|---|
| Email | `demo.admin@example.com` |
| Password | `YOUR_DEMO_ADMIN_PASSWORD` |
| Role | `SUPER_ADMIN` |

> **Note:** These are demonstration credentials. Do not use real personal credentials or production administrator passwords in this public README. Create dedicated demo accounts with limited permissions and non-sensitive data.

## API Health Check

Check whether the backend server is running:

```http
GET YOUR_LIVE_SERVER_URL/health
```

Replace the endpoint above with your actual health-check route.

## Key Features

### Authentication & Authorization
- User registration and login
- Google authentication
- JWT-based authentication
- Access token and refresh token management
- Password change and reset
- Email verification
- Role-based access control (RBAC)

### Organization Management
- Organization creation and management
- Organization application and approval workflow
- Public organization listing and details
- Organization member management
- Member invitations and invitation responses
- Organization status management

### Team Management
- Create and manage teams
- Add and remove team members
- Update team member status
- Team overview and member listing
- Organization-based team access control

### Project Management
- Create and manage projects
- Assign teams to projects
- Retrieve organization projects
- Project overview and statistics
- Project access control

### Task Management
- Create, update, and delete tasks
- Retrieve project tasks
- Retrieve team tasks
- Personal task listing
- Task management based on organization roles and permissions

### Subscription & Billing
- Subscription plan management
- Organization-based subscriptions
- Subscription activation and renewal
- Subscription cancellation and resumption
- Subscription history
- Subscription expiry management

### Payment Management
- SSLCommerz payment integration
- Payment initialization and verification
- Payment success, failure, and cancellation handling
- Payment history and details
- Payment status tracking

### Invoice & Refund Management
- Automatic invoice management
- Invoice listing and details
- Invoice download
- Refund creation and tracking
- Refund status checking

### Super Admin Dashboard
- Organization management
- Organization request review
- User management
- User role and status management
- Subscription management
- Payment and refund monitoring
- Dashboard overview
- Audit log management

---

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js | JavaScript runtime |
| Express.js | Backend framework |
| TypeScript | Type-safe development |
| PostgreSQL | Relational database |
| Prisma ORM | Database access and management |
| Zod | Request validation |
| JWT | Authentication |
| Redis | Caching and supporting application operations |
| Socket.IO | Real-time communication |
| Cloudinary | File and image management |
| SSLCommerz | Payment gateway |
| Node Cron | Scheduled background jobs |

---

## Project Architecture

The application follows a modular architecture to keep business logic organized, maintainable, and scalable.

```text
src/
├── app/
│   ├── config/
│   ├── errors/
│   ├── interface/
│   ├── lib/
│   ├── middleware/
│   ├── modules/
│   │   ├── auth/
│   │   ├── invoice/
│   │   ├── organization/
│   │   ├── organizationMember/
│   │   ├── payment/
│   │   ├── planManagement/
│   │   ├── project/
│   │   ├── refund/
│   │   ├── subscription/
│   │   ├── superAdmin/
│   │   ├── taskManagement/
│   │   ├── team/
│   │   └── user/
│   └── utils/
├── app.ts
└── server.ts

prisma/
├── schema.prisma
└── migrations/

generated/
└── prisma/
```

*The directory structure above represents the main architectural modules; exact folder and generated-client paths may vary in the repository.*

### Architectural Principles
- Modular and maintainable codebase
- Separation of concerns
- Centralized error handling
- Request validation using Zod
- Reusable authentication and authorization middleware
- Database transactions for critical operations
- Organization-based access control
- Consistent REST API structure

---

## User Roles & Access Control

TeamOrbit uses role-based access control to manage platform and organization permissions.

| Role | Description |
|---|---|
| `SUPER_ADMIN` | Platform-wide administration |
| `GUEST` | User without an approved organization membership |
| `ORGANIZATION_OWNER` | Full ownership of an organization |
| `ORGANIZATION_ADMIN` | Organization administration |
| `MANAGER` | Team and project management |
| `MEMBER` | Regular organization member |

Access to resources is controlled through authentication, role permissions, and organization membership.

---

## Getting Started

### Prerequisites

Make sure you have installed:

- Node.js
- npm
- PostgreSQL
- Redis

### 1. Clone the Repository

```bash
git clone <YOUR_REPOSITORY_URL>
cd Team-Orbit-Backend
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root and configure the required environment variables.

```env
NODE_ENV=development
PORT=5000

DATABASE_URL=

JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES_IN=
JWT_REFRESH_EXPIRES_IN=

REDIS_URL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=

SSL_STORE_ID=
SSL_STORE_PASSWORD=
SSL_IS_LIVE=false

FRONTEND_URL=
BACKEND_URL=
```

Add any additional variables required by the project's configuration before running the application.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Run Database Migrations

```bash
npx prisma migrate dev
```

### 6. Start the Development Server

Use the development script defined in `package.json`.

```bash
npm run dev
```

---

## API Documentation

The backend exposes versioned REST API endpoints.

**Base URL**

```text
/api/v1
```

### Available API Modules

| Module | Base Route |
|---|---|
| Authentication | `/auth` |
| Organization | `/organization-requests`* |
| Super Admin | `/super_admin` |
| User | `/user` |
| Team | `/team` |
| Project | `/projects` |
| Task Management | `/task-management` |
| Invoice | Router mount to be confirmed |
| Organization Member | Router mount to be confirmed |
| Payment | Router mount to be confirmed |
| Plan Management | Router mount to be confirmed |
| Refund | Router mount to be confirmed |
| Subscription | Router mount to be confirmed |

*Confirm the organization mount prefix against the current `app.ts` before using it in client integration.*

For the detailed endpoint list, validation schemas, authentication requirements, and controller mappings, see:

**[API Integration Documentation](./API_INTEGRATION.md)**

---

## Security & Best Practices

- JWT-based authentication
- Role-based authorization
- Zod request validation
- Password protection
- Organization-level resource access control
- Centralized error handling
- Environment-based configuration
- Database transactions for critical operations
- Payment transaction verification

---

## Background Jobs & Real-Time Communication

TeamOrbit includes supporting infrastructure for background and real-time operations.

- Scheduled subscription expiry processing
- Redis integration
- Socket.IO integration for real-time communication

---

## Project Status

<code>Active Development</code>

TeamOrbit is being developed as a modular project management SaaS backend, with a focus on secure organization management, scalable architecture, and subscription-based business operations.

---

## Author

**Yasir Arafat Alif**

- GitHub: [@yasirarafatalif](https://github.com/yasirarafatalif)
- LinkedIn: [Yasir Arafat Alif](https://www.linkedin.com/in/yasir-arafat-alif-b73944275/)

---

## License

This project is developed for learning and software engineering purposes. Add an appropriate license before distributing or publishing it for reuse.
