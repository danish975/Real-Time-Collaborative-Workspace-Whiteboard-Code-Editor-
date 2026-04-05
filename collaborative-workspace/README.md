# 🚀 CollabSpace — Real-Time Collaborative Workspace

A production-ready real-time collaborative platform featuring a shared whiteboard and code editor, supporting 1000+ concurrent users per workspace with CRDT-based conflict-free synchronization.

![Tech Stack](https://img.shields.io/badge/React-TypeScript-blue?style=flat-square)
![Backend](https://img.shields.io/badge/Node.js-Express-green?style=flat-square)
![Real-time](https://img.shields.io/badge/Socket.io-Y.js-purple?style=flat-square)
![Database](https://img.shields.io/badge/MongoDB-Redis-red?style=flat-square)

---

## 📋 Table of Contents

- [Features](#features)
- [Architecture](#architecture)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Quick Start](#quick-start)
- [Docker Deployment](#docker-deployment)
- [API Documentation](#api-documentation)
- [Configuration](#configuration)
- [Security](#security)
- [Performance](#performance)

---

## ✨ Features

### Authentication & Authorization
- JWT-based authentication with access + refresh tokens
- Google OAuth integration
- Role-based access control (Owner, Editor, Viewer)

### Workspace Management
- Create, join, leave workspaces
- Unique invite codes for link-based access
- Active user presence tracking
- Workspace settings (language, theme, auto-save interval)

### Real-Time Code Editor
- **Monaco Editor** with full IntelliSense
- Live typing synchronization via **Y.js CRDT**
- Remote cursor rendering with user colors
- Multi-language support (JavaScript, Python, C++, Java, TypeScript, Go, Rust, Ruby, PHP)
- Sandboxed code execution via **Piston API**

### Real-Time Whiteboard
- Canvas-based drawing with pen, eraser, shapes (rectangle, circle, line)
- Color picker and stroke width controls
- Y.js-synchronized elements across all clients
- Remote cursor overlays with user names
- Undo and clear functionality

### Real-Time Features
- Live user presence (online/offline indicators)
- Cursor position tracking for both editor and whiteboard
- Typing indicators
- In-workspace chat messaging
- Event-based state updates via Socket.io

### Persistence & Versioning
- Auto-save every 5–10 seconds (configurable)
- Version history with rollback support
- Snapshot storage (local filesystem or AWS S3)
- IndexedDB client-side caching for offline support

### UI/UX
- Modern glassmorphism design (Notion/Figma-inspired)
- Dark mode by default with light mode toggle
- Responsive design
- Framer Motion animations
- Split-view layout (Editor + Whiteboard)

---

## 🏗 Architecture

```
┌─────────────────────────────────────────────────────────┐
│                    Nginx Reverse Proxy                    │
│               (HTTP, WebSocket, Static Assets)            │
├───────────────────────┬─────────────────────────────────┤
│   React Client        │     Node.js Server              │
│   ┌────────────┐      │     ┌──────────────┐            │
│   │ Monaco     │◄─────┼────►│ Express API  │            │
│   │ Editor     │  Y.js│     │ (REST)       │            │
│   │ (y-monaco) │  WS  │     │              │            │
│   ├────────────┤      │     ├──────────────┤            │
│   │ Whiteboard │◄─────┼────►│ Socket.io    │            │
│   │ (Canvas)   │  WS  │     │ (Presence,   │            │
│   │            │      │     │  Chat)       │            │
│   ├────────────┤      │     ├──────────────┤            │
│   │ IndexedDB  │      │     │ Y.js WS      │            │
│   │ (offline)  │      │     │ Server       │            │
│   └────────────┘      │     └──────┬───────┘            │
│                       │            │                     │
├───────────────────────┴────────────┼─────────────────────┤
│                                    │                     │
│   ┌─────────┐  ┌───────┐  ┌──────┴──────┐              │
│   │ MongoDB │  │ Redis │  │ AWS S3 /    │              │
│   │         │  │       │  │ Local FS    │              │
│   └─────────┘  └───────┘  └─────────────┘              │
└─────────────────────────────────────────────────────────┘
```

### Key Design Decisions

| Decision | Rationale |
|----------|-----------|
| **Y.js (CRDT)** | Conflict-free merging without central coordination. Battle-tested. |
| **Dual Transport** | Socket.io for presence/chat; Y-WebSocket for document sync. Clean separation. |
| **Redis Pub/Sub** | Enables horizontal scaling across multiple server instances. |
| **Storage Abstraction** | Service layer allows switching between local FS (dev) and S3 (prod). |
| **Piston (self-hosted)** | Sandboxed Docker-based code execution with strict resource limits. |

---

## 🧰 Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 18, TypeScript, Tailwind CSS v3, Framer Motion |
| Code Editor | Monaco Editor + y-monaco |
| Whiteboard | HTML5 Canvas + Y.js |
| Real-time Sync | Y.js (CRDT), y-websocket, y-indexeddb |
| WebSocket | Socket.io (with Redis adapter) |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB (Mongoose) |
| Cache/PubSub | Redis (ioredis) |
| Storage | Local FS / AWS S3 |
| Code Execution | Piston API (self-hosted Docker) |
| Auth | JWT + Google OAuth |
| Deployment | Docker, Nginx, GitHub Actions |

---

## 📁 Project Structure

```
collaborative-workspace/
├── client/          # React frontend (Vite + TypeScript)
│   └── src/
│       ├── components/   # UI components (editor, whiteboard, workspace)
│       ├── contexts/     # React contexts (Auth, Theme)
│       ├── lib/          # API client, socket, Y.js setup
│       └── pages/        # Route pages
├── server/          # Node.js backend
│   └── src/
│       ├── config/       # DB, Redis, S3, env
│       ├── controllers/  # Route handlers
│       ├── middleware/   # Auth, RBAC, rate limiting
│       ├── models/       # Mongoose schemas
│       ├── routes/       # Express routes
│       ├── services/     # Business logic
│       ├── socket/       # Socket.io handlers
│       └── yjs/          # Y.js WebSocket server
├── shared/          # Shared TypeScript types
├── infra/           # Docker, Nginx, CI/CD
└── README.md
```

---

## 🚀 Quick Start

### Prerequisites

- **Node.js** ≥ 20
- **MongoDB** (local or Docker)
- **Redis** (local or Docker)
- **Docker** (optional, for Piston and full deployment)

### 1. Clone & Install

```bash
git clone <repository-url>
cd collaborative-workspace
npm install
```

### 2. Setup Environment

```bash
cp .env.example server/.env
# Edit server/.env with your values
```

### 3. Start MongoDB & Redis

```bash
# Option A: Docker
docker run -d --name mongo -p 27017:27017 mongo:7
docker run -d --name redis -p 6379:6379 redis:7-alpine

# Option B: Use docker-compose for all services
docker-compose -f infra/docker/docker-compose.yml up mongodb redis -d
```

### 4. Start Piston (Code Execution - Optional)

```bash
docker run -d --name piston -p 2000:2000 \
  --tmpfs /piston/jobs:exec,size=256M \
  --cpus="2.0" --memory="512m" \
  ghcr.io/engineer-man/piston
```

### 5. Run Development Servers

```bash
# Start both server and client concurrently
npm run dev
```

The app will be available at:
- **Frontend**: http://localhost:5173
- **Backend**: http://localhost:4000
- **Health Check**: http://localhost:4000/health

---

## 🐳 Docker Deployment

### Full Stack Deployment

```bash
# Build and start all services
npm run docker:up

# Or manually
docker-compose -f infra/docker/docker-compose.yml up --build -d
```

This starts:
- MongoDB (port 27017)
- Redis (port 6379)
- Piston (port 2000) — with CPU/memory limits
- Backend Server (port 4000)
- Frontend Client (via Nginx)
- Nginx Reverse Proxy (port 80)

### Stop

```bash
npm run docker:down
```

---

## 📡 API Documentation

### Authentication

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/signup` | Register new user |
| POST | `/api/auth/login` | Login with email/password |
| POST | `/api/auth/google` | Google OAuth login |
| POST | `/api/auth/refresh` | Refresh access token |
| POST | `/api/auth/logout` | Logout (invalidate refresh token) |
| GET | `/api/auth/me` | Get current user profile |

### Workspaces

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/workspaces` | Create workspace |
| GET | `/api/workspaces` | List user's workspaces |
| GET | `/api/workspaces/:id` | Get workspace details |
| PUT | `/api/workspaces/:id` | Update workspace |
| DELETE | `/api/workspaces/:id` | Delete workspace (owner) |
| POST | `/api/workspaces/join` | Join via invite code |
| GET | `/api/workspaces/:id/invite` | Get invite code |
| GET | `/api/workspaces/:id/members` | List members |
| PUT | `/api/workspaces/:id/members/:userId` | Update member role |
| DELETE | `/api/workspaces/:id/members/:userId` | Remove member |

### Versions

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/workspaces/:id/versions` | List version history |
| GET | `/api/workspaces/:id/versions/:vid` | Get specific version |
| POST | `/api/workspaces/:id/versions` | Create manual snapshot |
| POST | `/api/workspaces/:id/versions/:vid/rollback` | Rollback to version |

### Code Execution

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/code/execute` | Execute code (Piston) |
| GET | `/api/code/languages` | List supported languages |

### WebSocket Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `room:join` | C→S | Join workspace room |
| `room:leave` | C→S | Leave workspace room |
| `presence:join` | S→C | User joined |
| `presence:leave` | S→C | User left |
| `presence:cursor` | Both | Cursor position update |
| `typing:start/stop` | C→S | Typing indicator |
| `typing:update` | S→C | Typing state broadcast |
| `chat:send` | C→S | Send chat message |
| `chat:message` | S→C | New chat message |
| `chat:history` | Both | Load/receive chat history |

---

## ⚙️ Configuration

See `.env.example` for all environment variables. Key settings:

| Variable | Description | Default |
|----------|-------------|---------|
| `STORAGE_PROVIDER` | `local` or `s3` | `local` |
| `JWT_SECRET` | JWT signing secret | Required |
| `MONGODB_URI` | MongoDB connection string | `mongodb://localhost:27017/collaborative-workspace` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379` |
| `PISTON_API_URL` | Piston API endpoint | `http://localhost:2000` |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Optional |

---

## 🔐 Security

- **JWT** with short-lived access tokens (15m) + rotation-based refresh tokens (7d)
- **Bcrypt** password hashing (12 salt rounds)
- **Rate limiting** on all endpoints (auth: 20/15min, API: 100/15min, execution: 10/min)
- **Helmet.js** security headers
- **CORS** with explicit origin whitelisting
- **Zod** input validation on all request bodies
- **RBAC** middleware for workspace operations
- **Piston** sandboxed execution with CPU/memory limits

---

## ⚡ Performance

- **Y.js CRDT**: Sub-200ms conflict-free synchronization
- **WebSocket**: Persistent connections with auto-reconnection
- **Redis Pub/Sub**: Horizontal scaling across server instances
- **IndexedDB**: Client-side offline caching for instant loads
- **Debounced saves**: 2s debounce + 10s periodic autosave
- **Gzip compression**: Enabled at Nginx and Express level
- **MongoDB indexes**: Optimized queries on all lookup fields
- **60s document TTL**: In-memory Y.js docs cleaned up after last disconnect
