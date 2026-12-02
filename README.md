# Tanaghum | تناغم

**Where teams work in harmony.**

Tanaghum is a project and task management application designed to help small software teams organize their work, collaborate, and stay aligned.

> **Status:** In Development

## Project Overview

Tanaghum is being built as a full-stack web application with a focus on maintainable architecture, secure access control, and a clear user experience.

The planned product scope includes:

- Project creation and management.
- Project membership and role-based permissions.
- Task creation, assignment, and status tracking.
- Public and private project visibility.
- In-app notifications.
- Arabic and English language support.
- Light and dark themes.

These are planned product capabilities; implementation is progressing incrementally.

## Technology Stack

| Technology           | Purpose                                  |
| -------------------- | ---------------------------------------- |
| Next.js (App Router) | Application framework                    |
| React                | User interface                           |
| TypeScript           | Type safety                              |
| Tailwind CSS         | Styling                                  |
| Supabase             | Backend services and PostgreSQL database |
| Supabase Auth        | Authentication                           |
| Zod                  | Schema validation                        |
| next-intl            | Internationalization                     |
| next-themes          | Theme management                         |
| Lucide React         | Icons                                    |

## Architecture

Tanaghum follows a feature-based architecture and a server-first development approach.

The application is organized around distinct feature modules, with shared components and infrastructure separated from feature-specific code.

The approved architecture specification is available in:

`docs/01-architecture.md`

## Getting Started

### Prerequisites

- Node.js
- npm
- A Supabase project

### Installation

Clone the repository:

```bash
git clone https://github.com/devmuhammadadam/tanaghum.git
cd tanaghum
```

Install dependencies:

```bash
npm install
```

Create your local environment file:

```bash
cp .env.example .env.local
```

Configure the required environment variables in `.env.local` using your own Supabase project credentials.

Start the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Available Scripts

| Command         | Description                      |
| --------------- | -------------------------------- |
| `npm run dev`   | Start the development server     |
| `npm run build` | Build the production application |
| `npm run start` | Start the production server      |
| `npm run lint`  | Run ESLint                       |

## Project Structure

```text
src/
├── app/
├── components/
│   ├── shared/
│   └── ui/
├── features/
│   ├── auth/
│   ├── projects/
│   ├── tasks/
│   └── notifications/
├── i18n/
└── lib/
    ├── supabase/
    └── utils/

docs/
messages/
supabase/
└── migrations/
```

## Development Roadmap

Development is organized into documented stages, starting with project initialization and architecture, followed by database design, backend foundations, and core application features.

See the project documentation for the approved architecture and implementation decisions.

## Author

**Muhammad Adam**

- GitHub: [@devmuhammadadam](https://github.com/devmuhammadadam)

---

Tanaghum — Where teams work in harmony.
