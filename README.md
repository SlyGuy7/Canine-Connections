# Canine Connections

A dog adoption platform: adopters browse rescue dogs, take a compatibility quiz, apply to adopt and message shelters, while shelter admins manage listings and applications. Built as a team project with React, PHP, RabbitMQ and MySQL.

**Live demo:** https://slyguy7.github.io/Canine-Connections/

The live demo is the frontend running on sample data in your browser. Nothing is sent to a server, so please don't enter real personal details.

## Running it

From the repository root:

| Command | Needs | What you get |
|---|---|---|
| `npm run demo` | [Node.js 20.19+](https://nodejs.org) | The site on sample data, no servers |
| `npm start` | [Docker Desktop](https://www.docker.com/products/docker-desktop/) | The full system (MySQL, RabbitMQ, PHP workers and site) at http://localhost:8080 |

Local logins for the full system:

| Role | Email | Password |
|---|---|---|
| Adopter | `demo@canineconnections.org` | `demo1234` |
| Admin (http://localhost:8080/admin) | `admin@canineconnections.org` | `admin1234` |

`npm run stop` shuts the system down and `npm run reset` also wipes its database. The RabbitMQ dashboard is at http://localhost:15672 (`canine` / `canine-dev-backend`). Emails are written to the logs instead of being sent (`docker compose logs frontend-worker`).

## Features

**Adopters**
- Browse dogs and filter by size, breed, age and compatibility (kids, dogs, cats, apartments)
- Take a quiz to get matched with suitable dogs
- Save dogs, apply to adopt and follow each application's status
- Message shelters, keep an adoption journal and read care articles

**Shelter admins**
- Add, edit and filter dog listings
- Approve, reject and finalize applications
- Moderate success stories and view applicants

**Accounts**
- Email verification, password reset and optional login alerts
- Sign-up asks for two ID documents (Dexter's Law)

## How it works

There is no REST API. The browser talks to RabbitMQ using STOMP over WebSocket, and every action is a message on a queue with a reply.

```
browser ──ws──> RabbitMQ ──> frontend worker ──> bridge worker ──> db worker ──> MySQL
```

- **Frontend worker** checks access, validates input and encrypts personal data.
- **Bridge worker** (`dbridge.php`) passes requests between the frontend and database workers.
- **DB worker** runs every query.

### Security

- Login returns an HMAC-SHA256 session token that lasts 7 days. The worker checks it on every non-public request (`backend/src/Security/AccessPolicy.php`).
- The user's identity comes from the token, never from the request body.
- The browser's RabbitMQ user can only publish to `canine.requests` and read its own `reply.*` queues, so internal queues are out of reach.
- Five failed logins lock both the account and the IP address for an hour. Failures are also logged for Fail2Ban.
- Password reset links are signed, single-use and expire after an hour.
- All SQL uses prepared statements.

## Project layout

```
frontend/          React + Vite app
  src/pages/       One component per route: public/, auth/, account/, admin/, info/
  src/components/  Shared UI
  src/site/        Public header, footer and dog cards
  src/services/    RabbitMQ client, session handling, demo data
  src/styles/
backend/           Frontend, bridge and notification workers (PHP)
database/          DB worker, schema, migrations and seeds
infra/             nginx, Fail2Ban and RabbitMQ configuration
scripts/           Deployment, server setup and shelter data importers
docker/            Images and config for the local stack
```

## Development

For frontend work:

```bash
cd frontend
npm install
npm run demo
```

`npm run dev` runs against a real broker instead. Copy `frontend/.env.example` to `frontend/.env` first, and point the proxy in `vite.config.js` at your server.

If you change the sample data in `demoBackend.js`, regenerate the database copy with `node database/scripts/generate_dev_seed.mjs`.

### Tests

```bash
cd frontend && npm run lint && npm test
cd backend  && composer install && vendor/bin/phpunit
cd database && composer install && vendor/bin/phpunit   # needs MySQL 8, see phpunit.xml
```

CI runs these on every push, along with static analysis, dependency audits and an end-to-end run of the Docker stack.

## Self-hosting

The project originally ran on the team's own servers: a load balancer with two standby nodes, behind a Cloudflare Tunnel. That deployment is offline, but the tooling is still here.

1. Copy each `.env.example` to `.env` (in `frontend/`, `backend/`, `database/` and `scripts/`) and fill it in. Importers use `scripts/importers/.env.import.example`.
2. On a RabbitMQ node, run `sudo infra/rabbitmq/setup_web_user.sh` and put that user in `frontend/.env`.
3. In `backend/.env`, set `APP_KEY` (the same on every node) and `APP_URL`.
4. On a new database, load `database/sql/schema.sql`. On an existing one, run the files in `database/sql/migrations/` in order.
5. On each server, run `./scripts/setup_services.sh frontend|dbridge|db`.
6. Deploy with `./scripts/deploy.sh`, which updates one node at a time.

The server addresses in the scripts and configs belong to the original setup, so change them for yours.

## Team

| Member | Role |
|---|---|
| Steven Vernikov | Frontend and deployment |
| Henil | Database schema and migrations |
| Derrick | Frontend worker and authentication |
| Abi | DB worker and data layer |
| Mike | RabbitMQ infrastructure |
