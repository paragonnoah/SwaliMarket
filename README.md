# LinguaMarket

**Language-learning marketplace | React, TypeScript and Node.js**

This repository (`SwaliMarket`) contains LinguaMarket's full-stack application, connecting learner and tutor workflows with backend services and administration screens.

## Application areas

- Tutor discovery and public profiles
- Session booking and reviews
- Learner and tutor dashboards
- Account verification and password-reset flows
- Tutor onboarding, support and administration

## Technology

React · TypeScript · Vite · Express · tRPC · Drizzle ORM · MySQL

## Local development

Use a recent Node.js version compatible with Vite 7 and pnpm 10.4.1. Commands below assume Bash (or WSL on Windows).

```bash
pnpm install --frozen-lockfile
cp .env.example .env
```

Fill in `.env` with your own development database and service settings. Never commit credentials. External authentication, storage or payment features require their corresponding configuration; source code alone does not provision those services.

For a new, disposable development database, review the migration files before applying them:

```bash
pnpm exec drizzle-kit migrate
pnpm dev
```

Open the local address printed by the server. Keep `.env` when pulling future updates.

## Development checks

```bash
pnpm check
pnpm test
pnpm build
```

These are the project's available checks, not a claim that they pass on every environment. This documentation refresh did not rerun application tests or validate deployment.

## Code map

- `client/src/pages/` — application screens
- `server/` — backend procedures and services
- `drizzle/` — schema and database migrations
- `shared/` — shared types and configuration

## Deployment and security

See [DEPLOY.md](DEPLOY.md) for the repository's deployment guidance. Review its assumptions against your own environment before use.

My work includes application development and web penetration testing. Assessment details and service credentials are not published here. Use development credentials and test integrations before connecting real users or payments.
