<div align="center">
  <img src="./public/images/logo.webp" alt="Tanaghum logo" width="112" />
  <h1>Tanaghum | تناغم</h1>
  <p><strong>Where teams work in harmony.</strong></p>
  <p>
    <a href="https://tanaghum-cloud.vercel.app">Live Website</a>
  </p>
  <img src="./public/images/hero-en.webp" alt="Tanaghum application preview" width="100%" />
</div>

---

Tanaghum is a bilingual project and task management web application designed to help teams organize projects, coordinate responsibilities, track progress, and collaborate in one place.

> **Project status:** Active development. The repository contains the MVP implementation and its supporting database migrations. Individual features and database changes should be considered complete only after their required functional and security verification.

## Overview

Tanaghum is built around independent projects rather than workspaces. Each project has its own members, roles, tasks, and access rules.

The application is designed to provide:

- Independent project creation and management.
- Public and private project visibility.
- Project membership with owner, admin, and member roles.
- A Kanban-style task board with `todo`, `in_progress`, and `done` statuses.
- Task priorities, assignments, and filtering.
- Task comments and in-app notifications.
- User profiles, usernames, and account settings.
- Arabic and English interfaces with RTL/LTR layout support.
- Light and dark themes.

Public projects are read-only for non-members. Private projects and their content are accessible only to authorized project members. Public project listings are not displayed on the landing page.

## Tech Stack

| Area | Technology |
| --- | --- |
| Framework | Next.js App Router |
| Language | TypeScript |
| UI | React |
| Styling | Tailwind CSS |
| Backend platform | Supabase |
| Database | PostgreSQL |
| Authentication | Supabase Auth |
| Server-side Supabase integration | `@supabase/ssr` |
| Data validation | Zod |
| Internationalization | `next-intl` |
| Theme management | `@teispace/next-themes` |
| Icons | `lucide-react` |
| Code quality | ESLint |
| Deployment | Vercel |

Installed dependency versions are defined by `package.json` and `package-lock.json`.

## Core Concepts

### Projects and membership

- Every project is independent; there is no Workspace entity or workspace membership layer.
- The project creator becomes its owner.
- Project roles are `owner`, `admin`, and `member`.
- Adding someone to a project does not automatically add them to other projects.
- Project ownership can be transferred.
- Project deletion is restricted to the project owner.

### Visibility and permissions

- **Public projects:** visitors can read the permitted project content, but cannot modify it or participate as members without being added.
- **Private projects:** only authorized project members can access the project and its associated content.
- Authorization is enforced on the server and through PostgreSQL Row Level Security (RLS), not merely by hiding interface controls.

### Tasks

Tasks are organized into three statuses:

- `todo`
- `in_progress`
- `done`

Tasks also support `low`, `medium`, and `high` priorities, assignees, and filtering by priority, assignee, and creator. Drag-and-drop is not part of the MVP scope.

## Internationalization and Themes

Tanaghum supports:

- English (`en`) and Arabic (`ar`).
- Left-to-right (LTR) and right-to-left (RTL) layouts.
- Light and dark themes.

Localized application routes use the locale segment, for example `/en` and `/ar`.

## Getting Started

### Prerequisites

- Node.js and npm.
- A Supabase project for local development.
- Git.

### Installation

```bash
git clone <your-repository-url>
cd tanaghum
npm install
```

### Environment Variables

Create a `.env.local` file in the project root. The following are the application environment variables currently referenced by the codebase:

| Variable | Required | Exposure | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Public | Supabase project URL used by the browser and server clients. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | Public | Supabase publishable/anonymous key used by the browser and server clients. Access is controlled by Supabase policies and permissions. |
| `SUPABASE_SECRET_KEY` | For server-side admin operations | Server only | Secret key used by the server-side Supabase admin client. Must never be exposed to the browser or given a `NEXT_PUBLIC_` prefix. |
| `SITE_URL` | Recommended; required by auth redirect actions | Server only | Canonical application URL used for authentication redirects, metadata, sitemap, and robots configuration. |

Example `.env.local`:

```env
# Supabase public configuration
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_or_publishable_key

# Server-only secret. Never expose this through NEXT_PUBLIC_.
SUPABASE_SECRET_KEY=your_supabase_secret_key

# Canonical application URL
SITE_URL=http://localhost:3000
```

For the deployed environment, set `SITE_URL` to the canonical production URL:

```env
SITE_URL=https://tanaghum-cloud.vercel.app
```

**Security notes:**

- Never commit `.env.local` or any file containing real credentials.
- Never expose `SUPABASE_SECRET_KEY` in client-side code, browser bundles, screenshots, logs, or public repositories.
- Variables prefixed with `NEXT_PUBLIC_` are exposed to the browser. Only use that prefix for values intended to be public.
- Do not use a secret key as a substitute for correctly configured database permissions and Row Level Security.

The Supabase local configuration file may also contain environment-variable references for optional local Supabase services or integrations. Those are service-specific settings, not application runtime variables, and should only be configured when the corresponding local service is enabled.

### Run locally

```bash
npm run dev
```

Then open [http://localhost:3000](http://localhost:3000).

### Available scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the development server. |
| `npm run build` | Create a production build. |
| `npm run start` | Start the production server. |
| `npm run lint` | Run ESLint. |
| `npx tsc --noEmit` | Run the TypeScript check. |

## Database and Security

Tanaghum uses Supabase PostgreSQL as its application database. The schema includes profiles, projects, project memberships, tasks, task comments, notifications, project member history, project join requests and rejections, and username reservations.

Database migrations are maintained in:

```text
supabase/migrations/
```

**Migration safety:** apply and verify migrations against the designated test Supabase project first. Keep the test and production Supabase projects separate. Never apply a migration to production without explicit approval.

The Supabase secret key must remain server-side and must never be exposed to the browser.

## Repository Structure

The application follows a feature-oriented organization. The main source areas include:

```text
src/
├── app/          # Localized routes, layouts, and pages
├── features/     # Feature modules such as auth, projects, tasks, and notifications
├── i18n/         # Internationalization configuration
└── lib/          # Shared infrastructure and utilities

public/
└── images/       # Application logo and localized hero images

supabase/
└── migrations/   # Database schema and security migrations
```

The exact contents may evolve as development continues.

## Development Workflow

- Keep changes focused and use clear Conventional Commit messages.
- Implement and verify features independently.
- Push each completed feature with its own meaningful commit.
- Run linting, TypeScript checks, and a production build before deployment.
- Test database changes and authorization behavior against the test project before considering production deployment.

Common commit prefixes:

- `feat:` — new functionality
- `fix:` — bug fixes
- `docs:` — documentation
- `refactor:` — code restructuring
- `test:` — tests and verification
- `chore:` — maintenance

## Documentation

The project's detailed technical documentation is maintained in the following files:

- [`01-architecture.md`](./01-architecture.md) — system architecture and technology choices.
- [`02-database-schema.md`](./02-database-schema.md) — database model, relationships, and security rules.
- [`03-i18n-and-theming.md`](./03-i18n-and-theming.md) — localization and theme behavior.
- [`04-features-and-workflow.md`](./04-features-and-workflow.md) — feature specifications and user workflows.
- [`05-deployment-and-roadmap.md`](./05-deployment-and-roadmap.md) — deployment process, verification, and future roadmap.

## Roadmap

Potential post-MVP improvements include:

- Expanded real-time collaboration for project and task changes.
- An activity audit log for task history.
- Task due dates and reminders.
- Accessible drag-and-drop task organization with RTL support.

These are future enhancements and should not be interpreted as completed MVP functionality.

## Copyright and License

**Copyright © 2026 Tanaghum. All rights reserved.**

This repository is provided for viewing and evaluation purposes only. It is **not** licensed under the MIT License or any other open-source license.

No permission is granted to copy, modify, redistribute, sublicense, publish, or use this project's source code, design, branding, or other materials, in whole or in part, without prior written permission from the copyright holder, except where applicable law expressly permits otherwise.

Unless a separate written agreement states otherwise, all rights are reserved. The absence of a `LICENSE` file does not grant permission to use or redistribute this project.

---

<div align="center">
  <strong>Tanaghum | تناغم</strong><br />
  <em>Where teams work in harmony.</em>
</div>
