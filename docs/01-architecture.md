# 01 — System Architecture

# Tanaghum | تناغم

**Tagline:** Where teams work in harmony

**Document:** 01 — Architecture  
**Status:** Approved  
**Scope:** MVP  
**Project Type:** SaaS Project and Task Management Application

---

# 1. Project Overview

## 1.1 Introduction

Tanaghum is a web-based project and task management application designed to help teams organize their projects, collaborate effectively, manage tasks, and follow their progress.

The application is built around independent projects, project membership, role-based permissions, task management, task comments, real-time in-app notifications, and user settings.

Tanaghum aims to provide a professional, secure, responsive, and multilingual experience through a modern full-stack architecture.

## 1.2 Product Scope

The MVP consists of the following main areas:

1. Public Landing Page.
2. Authentication and User Profiles.
3. Dashboard.
4. Independent Project Management.
5. Project Membership and Role Management.
6. Task Management.
7. Task Comments.
8. Real-time In-App Notifications.
9. User Settings.
10. Arabic and English Localization.
11. Light and Dark Themes.

These areas define the intended MVP scope. Their implementation and verification are tracked independently through the project development stages.

## 1.3 Core Architectural Principles

- **Project-Based Architecture:** Projects are independent entities. The application does not have a Workspace layer.
- **Server-First:** Prefer React Server Components and server-side data fetching.
- **Feature-Based Organization:** Each business feature owns its components, actions, schemas, and utilities.
- **Security by Design:** PostgreSQL Row Level Security (RLS) enforces data access and authorization.
- **Separation of Responsibilities:** UI, business logic, infrastructure, and database responsibilities remain distinct.
- **Bilingual Experience:** Support Arabic (RTL) and English (LTR).
- **Responsive Design:** Support desktop, tablet, and mobile devices.
- **Maintainability:** Prefer simple, explicit solutions over unnecessary abstractions.

---

# 2. Technology Stack

| Category                | Technology             |
| ----------------------- | ---------------------- |
| Framework               | Next.js — App Router   |
| Language                | TypeScript             |
| UI Library              | React                  |
| Styling                 | Tailwind CSS           |
| Backend Platform        | Supabase               |
| Database                | PostgreSQL             |
| Authentication          | Supabase Auth          |
| Server Integration      | @supabase/ssr          |
| Supabase Client         | @supabase/supabase-js  |
| Real-Time Communication | Supabase Realtime      |
| Validation              | Zod                    |
| Internationalization    | next-intl              |
| Theme Management        | @teispace/next-themes  |
| Icons                   | lucide-react           |
| UI Components           | shadcn/ui with Base UI |
| Code Quality            | ESLint                 |
| Version Control         | Git and GitHub         |
| Deployment              | Vercel                 |

Use compatible stable package versions during implementation.

The actual installed versions are defined by `package.json` and `package-lock.json`. These files are the source of truth for the project's installed dependencies.

---

# 3. Architectural Design

## 3.1 Architecture Style

Tanaghum follows a Feature-Based Architecture combined with the Next.js Server-First paradigm.

Business features are organized inside `src/features/`, rather than grouping all application logic exclusively by technical type.

Each feature is responsible for its own:

- Components.
- Server Actions.
- Validation schemas.
- Feature-specific utilities and business logic.

Shared infrastructure and reusable UI components remain outside individual features.

The feature-based structure is the target organizational approach for the application as features are implemented. It does not imply that all feature modules already exist in the current codebase.

## 3.2 Application Layers

### Presentation Layer

Responsible for:

- Application pages.
- Layouts.
- Reusable UI components.
- User interactions.
- Responsive presentation.

### Feature Layer

Responsible for:

- Feature-specific business logic.
- Data validation.
- Server Actions.
- Feature components.
- Feature-specific utilities.

### Infrastructure Layer

Responsible for:

- Supabase client configuration.
- Authentication helpers.
- Shared utilities.
- Internationalization configuration.
- Theme configuration.

### Database Layer

Responsible for:

- PostgreSQL tables.
- Relationships and constraints.
- Indexes.
- Database functions.
- Triggers where necessary.
- Row Level Security policies.

## 3.3 Server-First Approach

- React Server Components are the default.
- Client Components are used only when browser interaction, local state, or client-side subscriptions are necessary.
- Server Components handle initial data fetching whenever practical.
- Server Actions handle authorized data mutations.
- Supabase Realtime handles real-time notification updates.
- Zod validates data at application boundaries.

Do not introduce client-side fetching or global state management without a clear requirement.

---

# 4. Application Routes

All user-facing routes are localized using `next-intl`.

## 4.1 Marketing Routes

### Landing Page

- `/[locale]`

The landing page is public and accessible without authentication.

Its purpose is to introduce Tanaghum, explain its value, and encourage visitors to register or log in.

### Landing Page Content

The landing page will be concise, attractive, and professional.

It includes:

1. Hero section with the product name, tagline, and primary call to action.
2. Short introduction explaining the problem Tanaghum solves.
3. Main feature highlights.
4. A brief explanation of how the application works.
5. Registration and login calls to action.
6. Footer with relevant navigation and product information.

The design must communicate the product clearly without unnecessary sections or excessive marketing content.

## 4.2 Authentication Routes

- `/[locale]/login`
- `/[locale]/register`

These routes handle user authentication and registration.

## 4.3 Dashboard Routes

Dashboard routes require authentication unless a specific route or resource is explicitly designed for public read-only access.

- `/[locale]/dashboard` — Overview of the user's projects and relevant activity.
- `/[locale]/projects` — List of projects available to the authenticated user, with appropriate public-project discovery.
- `/[locale]/projects/[projectId]` — Project details, members, and task management.
- `/[locale]/notifications` — Notification center.
- `/[locale]/settings` — User preferences and account settings.

Public projects may be viewed by non-members according to the project's visibility rules. Protected operations and private project content must remain inaccessible to unauthorized users.

Route groups are used to organize marketing, authentication, and protected dashboard layouts without unnecessarily changing public URLs.

Protected routes must verify the user's authenticated session on the server. Public project access must be handled separately from authenticated member operations.

---

# 5. Authentication and User Profiles

## 5.1 Authentication

Authentication is provided by Supabase Auth.

The MVP includes:

- User registration.
- User login.
- User logout.
- Session management.
- Server-side authentication checks.
- Protected application routes.
- User profile integration.

## 5.2 User Profiles

Each application user has a profile associated with their Supabase Auth account.

Profiles contain the information needed by the application, such as:

- User ID.
- Display name.
- Profile information.
- Avatar information where implemented.
- Relevant timestamps.

The exact profile fields are defined in `02-database-schema.md`.

---

# 6. Project Management

## 6.1 Independent Projects

Projects are the primary organizational entities in Tanaghum.

There is no Workspace entity or Workspace membership layer.

Each project independently maintains:

- Project information.
- Project visibility.
- Project owner.
- Project members.
- Member roles.
- Tasks and their comments.
- Relevant notifications.

Membership in one project does not automatically grant membership in another project.

## 6.2 Project Visibility

Every project has one of two visibility settings:

- `public`
- `private`

New projects are **Public by default**.

### Public Projects

- Can be discovered and viewed by visitors and authenticated non-members.
- Project information and task content are available for reading.
- Public project comments are also available for reading.
- Non-members cannot create or modify tasks.
- Non-members cannot create, edit, or delete comments.
- Non-members cannot manage project members.
- Non-members cannot change project settings.
- Non-members cannot perform other write operations.

### Private Projects

- Are visible only to authorized project members.
- Are not discoverable by unauthorized users.
- Their project information, members, tasks, and comments are inaccessible to non-members.
- Access must be enforced by RLS, not only by frontend route checks.

### Visibility Inheritance

A public project allows non-members to read its project content, including its tasks and comments, without granting them membership or write permissions.

A private project exposes no project content to non-members, including its tasks and comments.

Changing a project from public to private must immediately prevent unauthorized non-members from accessing its content through subsequent authorized database requests.

Public visibility never grants write permissions.

---

# 7. Project Membership and Role-Based Authorization

## 7.1 Project Roles

Each project has three roles:

- `owner`
- `admin`
- `member`

Roles are assigned independently within each project.

A user can have different roles in different projects.

The user who creates a project becomes its initial Owner.

## 7.2 Owner Permissions

The Owner has the highest authority within the project.

The Owner can:

- View all project information.
- Edit project information.
- Manage project members.
- Assign and change eligible member roles.
- Transfer project ownership.
- Manage all project tasks.
- Delete any task comment within the project.

Ownership restrictions:

- The Owner cannot delete the project in the MVP.
- The Owner cannot leave the project while still holding ownership.
- Ownership must first be transferred to another eligible member.
- Ownership transfer must be handled through a secure, validated operation.

## 7.3 Admin Permissions

The Admin can:

- View project information.
- Edit project information.
- Manage project members within the permitted role boundaries.
- Manage project tasks.
- Assign tasks and update task details.
- Delete any task comment within the project.

The Admin cannot:

- Delete the project.
- Change the project owner.
- Transfer project ownership.
- Override owner-only restrictions.

## 7.4 Member Permissions

The Member can:

- View project information.
- View all tasks in the project.
- Create new tasks.
- Edit tasks assigned to them.
- Edit tasks created by them.
- Update the status of tasks they are authorized to edit.
- Create task comments.
- Edit and delete their own comments.

The Member cannot:

- Manage project membership.
- Assign or change project roles.
- Transfer project ownership.
- Modify project ownership.
- Manage project-level settings.
- Delete another member's comments.

## 7.5 Task Permission Rules

Task permissions are evaluated independently from project visibility.

| Operation                        | Owner | Admin                         | Member |
| -------------------------------- | ----- | ----------------------------- | ------ |
| View project tasks               | Yes   | Yes                           | Yes    |
| Create tasks                     | Yes   | Yes                           | Yes    |
| View all tasks                   | Yes   | Yes                           | Yes    |
| Edit any task                    | Yes   | Yes                           | No     |
| Edit assigned tasks              | Yes   | Yes                           | Yes    |
| Edit tasks created by the member | Yes   | Yes                           | Yes    |
| Update authorized task status    | Yes   | Yes                           | Yes    |
| Manage project members           | Yes   | Yes, within role restrictions | No     |
| Transfer ownership               | Yes   | No                            | No     |
| Delete project                   | No    | No                            | No     |

For Members, editing a task is allowed when either:

- The member is the task creator; or
- The task is assigned to the member.

The task creator and assignee are distinct concepts and must be stored separately.

A Member cannot modify another user's task merely because the project is public.

## 7.6 Authorization Enforcement

Authorization must be enforced in multiple layers:

1. UI permission-aware rendering for user experience.
2. Server-side authentication and authorization checks.
3. Database RLS policies for actual data protection.
4. Secure database functions for sensitive operations when needed.

Frontend checks alone are never sufficient.

Role changes and ownership transfers must be atomic and protected against unauthorized privilege escalation.

---

# 8. Task Management

## 8.1 Task Structure

Tasks belong to a specific project.

Each task includes the relevant information required for management, such as:

- Task title.
- Description.
- Project ID.
- Creator ID.
- Assignee ID, when assigned.
- Status.
- Priority.
- Creation timestamp.
- Update timestamp.

The exact database fields are specified in `02-database-schema.md`.

## 8.2 Task Operations

The MVP includes:

- Creating tasks.
- Viewing tasks.
- Editing task details.
- Assigning tasks.
- Updating task status.
- Updating task priority.
- Filtering tasks.

All operations must respect project membership and role-based permissions.

## 8.3 Task Statuses

The MVP uses three statuses:

- `todo`
- `in_progress`
- `done`

## 8.4 Task Priorities

The MVP uses three priorities:

- `low`
- `medium`
- `high`

## 8.5 Kanban Presentation

Tasks are presented in a Kanban-style interface grouped by status.

For the MVP:

- Use status selectors or quick status actions.
- Do not implement drag-and-drop.
- Ensure the interface works correctly in both RTL and LTR layouts.
- Filtering can be handled client-side when the amount of data makes this practical.

## 8.6 Task Comments

Users can collaborate on tasks through comments.

The MVP includes:

- Viewing comments associated with an accessible task.
- Creating comments by authorized project members.
- Editing one's own comments.
- Deleting one's own comments.
- Allowing project owners and admins to delete any comment.
- Allowing visitors to read comments on public projects without write access.

Comment access follows the visibility of the associated project.

Private-project comments are available only to authorized project members. Public-project visitors have read-only access.

Detailed comment authorization rules are defined in `02-database-schema.md`.

---

# 9. Notifications

## 9.1 Notification Architecture

Tanaghum provides persistent in-app notifications with real-time updates using Supabase Realtime.

Notifications are stored in PostgreSQL and delivered to the application through authenticated, user-scoped subscriptions.

Email notifications are not included in the MVP.

## 9.2 Notification Capabilities

The MVP includes:

- Persistent notification records.
- A notification indicator in the application layout.
- An unread notification count.
- A dedicated notification center.
- Real-time notification updates.
- Marking an individual notification as read.
- Marking all notifications as read.
- Access to notification history.

## 9.3 Notification Events

The initial notification system covers relevant project activity, including:

- Project membership additions or changes.
- Project membership and role changes.
- Task assignment.
- Relevant task updates.
- Other explicitly implemented project events.

Each notification must have a clear recipient and an appropriate reference to the event or related entity.

Notifications should contain enough information to identify the event and navigate to the relevant project or task when applicable.

## 9.4 Real-Time Delivery

Supabase Realtime is used to notify authenticated users when their notification records change.

Requirements:

- Subscribe only to the authenticated user's notifications.
- Enforce notification access through RLS.
- Update unread counts without requiring a page refresh.
- Update the notification list when new records arrive.
- Clean up subscriptions when components unmount or the authenticated user changes.
- Handle reconnection and subscription errors gracefully.
- Fetch the initial notification state from the database.

Realtime is a delivery mechanism, not the source of truth. PostgreSQL remains the persistent source of notification data.

## 9.5 Notification Security

- A user can read only their own notifications.
- A user can update only their own notification read state.
- A user cannot create notifications for another user through unauthorized client operations.
- Notification creation must be performed through authorized server-side or database-controlled operations.
- Notification records must not expose private project information to unauthorized users.

---

# 10. User Settings

The MVP includes a dedicated settings page.

## 10.1 Language Preference

Users can select:

- English.
- Arabic.

The selected locale must be applied consistently throughout the application.

The current routing foundation supports English and Arabic. Browser locale detection is disabled; the default locale is English and a one-year locale cookie is configured.

The active locale is determined by the localized URL.

## 10.2 Theme Preference

The inspected provider configures Light as the default theme. Light and Dark are the documented visual themes; System mode is not confirmed by the inspected provider configuration.

Theme selection must be applied consistently across pages and reusable components.

The provider uses class-based theming and `storage="hybrid"`. The inspected configuration does not explicitly enable System mode.

Theme persistence behavior follows the configured provider storage mode and should be verified against the installed provider package.

## 10.3 Profile Settings

The settings page includes relevant profile/account preferences implemented within the MVP.

The exact editable profile fields will be defined during feature implementation.

---

# 11. Internationalization and Theming

## 11.1 Internationalization

Use `next-intl`.

Supported locales:

- English: `en`
- Arabic: `ar`

Requirements:

- Locale-based routing.
- English is the default locale.
- Browser locale detection is disabled (`localeDetection: false`).
- Arabic uses RTL direction.
- English uses LTR direction.
- All user-facing interface text must be localized.
- Avoid hardcoded UI strings in feature components.
- Translation dictionaries are maintained separately.

The current routing configuration uses English as the default locale, disables browser locale detection, and configures a one-year locale cookie. Request configuration validates the locale and falls back to English when unsupported.

## 11.2 Direction Handling

The document direction must be determined by the active locale.

- `en` → `ltr`
- `ar` → `rtl`

Direction must be applied at the document level and respected by the entire interface.

## 11.3 Theming

Use `@teispace/next-themes`.

The provider is configured with `defaultTheme="light"`, `storage="hybrid"`, `attribute="class"`, `enableColorScheme`, and `disableTransitionOnChange`. System mode is not confirmed by the inspected provider configuration.

Requirements:

- Avoid hydration mismatches.
- Prevent unnecessary theme flashes.
- Maintain sufficient contrast.
- Ensure reusable components support both themes.
- Persist manual theme preferences.
- Follow system preference when the user has not selected a manual preference.

The theme provider is configured for class-based theming and hybrid storage. Exact persistence behavior and System mode support require runtime/package verification.

## 11.4 RTL and Responsive Design

- Prefer CSS logical properties.
- Avoid unnecessary left/right-specific styles.
- Ensure navigation, sidebars, forms, tables, and task interfaces support RTL.
- Validate responsive layouts on mobile, tablet, and desktop.
- Ensure interactive controls remain usable in both writing directions.

---

# 12. Database Architecture

Supabase PostgreSQL is the primary application database.

The complete database schema, relational model, constraints, indexes, functions, triggers, and Row Level Security policies are documented in `02-database-schema.md`.

This architecture document defines the application's database responsibilities and security boundaries without duplicating the database schema.

## 12.1 Database Relationships

The application uses an independent project-based model.

Projects contain their own members, tasks, and task comments. Notifications are associated with their intended recipients and may reference relevant application activity.

The detailed relational model is maintained in `02-database-schema.md`.

## 12.2 Database Requirements

- Use UUID identifiers where appropriate.
- Define explicit foreign-key relationships.
- Add constraints to preserve data integrity.
- Add indexes for frequently queried fields.
- Store timestamps consistently.
- Define appropriate delete behavior.
- Avoid trusting client-provided user IDs or role values.
- Use database constraints for valid statuses, priorities, and roles.

## 12.3 Row Level Security

RLS must be enabled on all relevant application tables.

Policies must enforce:

- Authentication requirements.
- Public and private project visibility.
- Project membership checks.
- Project role permissions.
- Task creator and assignee permissions.
- Task comment access according to the associated project's visibility and the user's permissions.
- Notification recipient isolation.
- Protection against unauthorized role changes.
- Protection against unauthorized ownership transfers.

Use carefully designed helper functions when necessary to avoid recursive RLS evaluation.

Any `SECURITY DEFINER` function must:

- Use a controlled `search_path`.
- Validate the authenticated user.
- Avoid exposing unnecessary privileges.
- Be granted only to the required roles.

The complete database definitions and security policies belong in `02-database-schema.md`.

---

# 13. Data Fetching and Mutations

## 13.1 Data Fetching

- Prefer Server Components for initial page rendering.
- Use authenticated server-side Supabase clients.
- Fetch only the data required by each route.
- Apply authorization before returning sensitive data.
- Avoid unnecessary client-side fetching.

## 13.2 Mutations

Use Next.js Server Actions for application mutations.

Each mutation must:

1. Validate its input using Zod.
2. Verify the authenticated user.
3. Check the user's permissions.
4. Perform the operation through the appropriate Supabase client.
5. Handle errors consistently.
6. Revalidate affected routes or data when necessary.

Sensitive operations must never rely solely on UI-level permission checks.

## 13.3 Real-Time Operations

Supabase Realtime is used for notification updates.

Realtime complements normal server-side data fetching and does not replace:

- Database persistence.
- RLS.
- Server-side authorization.
- Initial data loading.

---

# 14. Security Requirements

Security is a core requirement of the MVP.

The application must:

- Enable RLS on all relevant tables.
- Use Supabase SSR correctly.
- Keep service-role credentials server-only.
- Validate all external input.
- Verify authentication in protected operations.
- Enforce authorization in database policies.
- Prevent unauthorized role escalation.
- Protect ownership transfer operations.
- Restrict private project data to authorized members.
- Keep public projects read-only for non-members.
- Restrict task edits according to creator, assignee, and project role.
- Restrict task comment operations according to project visibility, author identity, and project role.
- Restrict notification access to the intended recipient.
- Avoid exposing sensitive information in error messages.
- Protect secrets through environment variables.

Security must be tested at the database level as well as at the application level.

The database foundation and its initial RLS policies have been implemented and tested against the dedicated test Supabase project. Application-level authorization and feature-specific security checks remain part of the subsequent implementation work.

---

# 15. Proposed Project Folder Structure

The project uses a localized Next.js App Router structure.

The following represents the intended organization as features are implemented. It distinguishes the existing foundation from feature modules that will be added during development.

```text
tanaghum/
│
├── messages/
│   ├── en.json
│   └── ar.json
│
├── public/
│
├── src/
│   │
│   ├── app/
│   │   ├── [locale]/
│   │   │   ├── (marketing)/
│   │   │   │   └── page.tsx
│   │   │   │
│   │   │   ├── (auth)/
│   │   │   │   ├── login/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── register/
│   │   │   │       └── page.tsx
│   │   │   │
│   │   │   ├── (dashboard)/
│   │   │   │   ├── dashboard/
│   │   │   │   │   └── page.tsx
│   │   │   │   ├── projects/
│   │   │   │   │   ├── page.tsx
│   │   │   │   │   └── [projectId]/
│   │   │   │   │       └── page.tsx
│   │   │   │   ├── notifications/
│   │   │   │   │   └── page.tsx
│   │   │   │   └── settings/
│   │   │   │       └── page.tsx
│   │   │   │
│   │   │   ├── layout.tsx
│   │   │   └── page.tsx
│   │   │
│   │   └── globals.css
│   │
│   ├── components/
│   │   ├── ui/
│   │   └── shared/
│   │
│   ├── features/
│   │   ├── auth/
│   │   │   ├── components/
│   │   │   ├── actions/
│   │   │   ├── schemas/
│   │   │   └── lib/
│   │   │
│   │   ├── projects/
│   │   │   ├── components/
│   │   │   ├── actions/
│   │   │   ├── schemas/
│   │   │   └── lib/
│   │   │
│   │   ├── tasks/
│   │   │   ├── components/
│   │   │   ├── actions/
│   │   │   ├── schemas/
│   │   │   └── lib/
│   │   │
│   │   ├── comments/
│   │   │   ├── components/
│   │   │   ├── actions/
│   │   │   ├── schemas/
│   │   │   └── lib/
│   │   │
│   │   └── notifications/
│   │       ├── components/
│   │       ├── actions/
│   │       ├── schemas/
│   │       └── lib/
│   │
│   ├── lib/
│   │   ├── supabase/
│   │   └── utils/
│   │
│   ├── i18n/
│   │
│   └── proxy.ts
│
├── supabase/
│   ├── migrations/
│   └── seed.sql
│
├── .env.example
├── .gitignore
├── next.config.ts
├── package.json
└── tsconfig.json
```

The current foundation includes:

- `src/app/[locale]/layout.tsx`
- `src/app/[locale]/page.tsx`
- `src/app/globals.css`
- `src/components/providers.tsx`
- `src/components/locale-preference-sync.tsx`
- `src/i18n/`
- `src/proxy.ts`
- `messages/en.json`
- `messages/ar.json`
- `supabase/migrations/`

Feature modules, route groups, and additional infrastructure files will be introduced as justified by implementation needs.

This structure is an organizational baseline, not a requirement to create every listed directory in advance.

---

# 16. Environment Configuration

The application uses environment variables for external service configuration.

The environment example file must document required variables without containing actual secrets.

Supabase configuration must distinguish between:

- Public Supabase URL.
- Public Supabase anonymous/publishable key.
- Server-only privileged credentials, if required by a controlled provisioning task.

Never expose server-only credentials through `NEXT_PUBLIC_` variables.

The exact environment variables are documented in `.env.example` and `README.md`.

---

# 17. MVP Scope and Exclusions

## 17.1 Included in MVP

| Feature                           | Included |
| --------------------------------- | -------- |
| Public landing page               | Yes      |
| User registration and login       | Yes      |
| User profiles                     | Yes      |
| Dashboard                         | Yes      |
| Independent projects              | Yes      |
| Public/private project visibility | Yes      |
| Public default project visibility | Yes      |
| Project membership                | Yes      |
| Owner/Admin/Member roles          | Yes      |
| Ownership transfer                | Yes      |
| Task creation and management      | Yes      |
| Task assignment                   | Yes      |
| Task permissions                  | Yes      |
| Task comments                     | Yes      |
| Kanban-style presentation         | Yes      |
| Task filters                      | Yes      |
| In-app notifications              | Yes      |
| Persistent notification history   | Yes      |
| Supabase Realtime notifications   | Yes      |
| Notification read/unread state    | Yes      |
| User settings                     | Yes      |
| Arabic and English                | Yes      |
| RTL and LTR                       | Yes      |
| Light and dark themes             | Yes      |
| Responsive UI                     | Yes      |
| Database RLS                      | Yes      |

The table describes the agreed MVP scope. It does not indicate that every listed feature has already been implemented.

## 17.2 Explicitly Out of Scope

The following are not part of the MVP:

- Workspace layer.
- Email notifications.
- Push notifications.
- Drag-and-drop Kanban.
- Advanced analytics.
- Audit logs.
- Due-date reminders and scheduled notifications.
- Advanced reporting.
- Complex automation workflows.
- Advanced collaboration features beyond the defined project and task workflows.

These may be considered in future releases without compromising the MVP scope.

---

# 18. Quality and Development Standards

## 18.1 Code Quality

- Use TypeScript strictly.
- Keep components focused and reusable.
- Prefer clear naming conventions.
- Avoid unnecessary duplication.
- Validate external data.
- Keep business logic separate from presentation.
- Avoid premature abstractions.
- Follow consistent formatting and linting rules.

## 18.2 Testing and Verification

Testing must cover more than whether the interface renders.

At minimum, verify:

- Authentication flows.
- Protected routes.
- Project creation and access.
- Public/private visibility.
- Role-based project operations.
- Task creator and assignee permissions.
- Comment visibility for public and private projects.
- Comment creation restrictions for public non-members.
- Comment author editing and deletion permissions.
- Owner/admin comment deletion permissions.
- Unauthorized access attempts.
- Notification isolation.
- Real-time notification updates.
- Arabic and English layouts.
- Light and dark themes.
- Responsive behavior.

Security-critical operations require explicit negative tests to verify that unauthorized actions fail.

## 18.3 Git and Milestone Workflow

Development is divided into five documented stages aligned with the five project documents.

Each completed feature or milestone must include:

1. Implementation.
2. Verification.
3. Documentation updates where necessary.
4. Code review.
5. Conventional Commit messages.
6. Git push to the remote repository.

Do not postpone all commits until the end of the project.

Keep implementation commits separate from documentation commits when practical, and ensure each commit accurately represents the work it contains.

---

# 19. Deployment Architecture

The application will be deployed through Vercel.

The production environment uses:

- Next.js application hosted on Vercel.
- Supabase PostgreSQL database.
- Supabase Auth.
- Supabase Realtime.
- Environment variables configured through Vercel.

Deployment requirements include:

- Production environment variables.
- Correct Supabase authentication URL configuration.
- Correct redirect URLs.
- Database migrations applied to the intended Supabase project.
- RLS verification in the production environment.
- Successful production build.
- Verification of public and protected routes.

Development migrations and database verification must target the explicitly selected test Supabase project.

Never apply database migrations to a different Supabase project than the one explicitly selected for the operation.

Production database changes require explicit approval before execution.

---

# 20. Future Roadmap

Potential improvements after the MVP include:

- Email notifications.
- Push notifications.
- Drag-and-drop Kanban.
- Due dates and reminders.
- Audit logs.
- Advanced analytics.
- Realtime collaboration features.
- Advanced task filtering and reporting.
- Additional project management capabilities.

These features must be evaluated independently and should not delay the defined MVP.

---

# 21. Architecture Decisions Summary

| Decision                   | Final Choice                                  |
| -------------------------- | --------------------------------------------- |
| Product name               | Tanaghum                                      |
| Product tagline            | Where teams work in harmony                   |
| Application model          | Independent projects                          |
| Workspace layer            | Not included                                  |
| Architecture               | Feature-Based                                 |
| Rendering approach         | Server-First                                  |
| Framework                  | Next.js App Router                            |
| Language                   | TypeScript                                    |
| Database                   | Supabase PostgreSQL                           |
| Authentication             | Supabase Auth                                 |
| Authorization              | RLS + server-side checks                      |
| Project visibility         | Public / Private                              |
| Default project visibility | Public                                        |
| Project creator role       | Owner                                         |
| Project roles              | Owner / Admin / Member                        |
| Ownership transfer         | Supported                                     |
| Project deletion           | Owner-only through `delete_project`           |
| Member task editing        | Assigned tasks or tasks created by the member |
| Task statuses              | todo / in_progress / done                     |
| Task priorities            | low / medium / high                           |
| Task board                 | Kanban-style, without drag-and-drop           |
| Task comments              | Dedicated comments feature                    |
| Notifications              | Persistent in-app notifications               |
| Real-time updates          | Supabase Realtime                             |
| Email notifications        | Not included                                  |
| Landing page               | Concise and professional                      |
| Settings                   | Included                                      |
| Languages                  | English / Arabic                              |
| Default locale             | English                                       |
| Text direction             | LTR / RTL                                     |
| Themes                     | Light / Dark (System mode not confirmed)      |
| Theme provider             | @teispace/next-themes                         |
| Deployment                 | Vercel + Supabase                             |

---

# 22. Document Review and Completion Criteria

This architecture document is ready for final approval when:

- The product scope is clearly defined.
- The absence of a Workspace layer is explicit.
- Project visibility rules and the Public default are documented.
- Project roles and their permissions are defined.
- Task creator and assignee permissions are defined.
- Task comments and their architectural permissions are documented.
- Notification persistence and Realtime behavior are documented.
- Landing Page and Settings are included.
- Authentication, internationalization, and theming are specified.
- Database responsibilities and RLS requirements are established.
- The proposed project structure reflects the current foundation and intended feature organization.
- MVP inclusions and exclusions are explicit.
- The document is reviewed and approved.

---

**Next Document:** `02-database-schema.md`

**Document Status:** Approved

**Architecture Principle:** The implementation must follow this document. Any change to the agreed scope, data model, or permissions must be documented and approved before it is introduced.

## 23. Repository Implementation Snapshot (12 December 2026)

This section records observed repository evidence, not a claim that every workflow has passed functional testing.

- Git branch: `main`; working tree clean; local `HEAD` and `origin/main` both point to `c3157c73f6efabd07b8612b17bc34bdb8d5efa74` at the time of inspection.
- Application uses Next.js `16.4.6`, React `19.3.0`, Supabase JS `^2.120.0`, `next-intl` `^4.16.2`, and `@teispace/next-themes` `^3.1.1`.
- The repository is organized under `src/features` for account, auth, notifications, profile, projects, and tasks; localized routes are under `src/app/[locale]`.
- Account deletion, project deletion, ownership transfer, leaving projects, project join requests, public member profiles, task comments, and the three task filters have implementation files/actions present.
- The task board implements priority, assignee, and creator filters; keyword search is not evidenced by the inspected component.
- The repository contains 24 migration files through `20261211235402_grant_service_role_member_lookup.sql`.
- No `*.test.*` or `*.spec.*` files were found by the supplied repository scan. This does not rule out manual testing or other verification methods.
- The supplied inspection did not run `npm run lint`, `npx tsc --noEmit`, `npm run build`, browser tests, or database policy tests. Their current pass/fail state is therefore unknown.

### Evidence labels

- **Spec approved:** a product or architecture decision has been agreed.
- **Implementation present:** relevant code or migration files are present in the inspected repository.
- **Migration file present:** a SQL migration exists in the repository; this alone does not prove it has been applied.
- **Applied to test database:** record only when supported by an explicit successful apply result or database migration history.
- **Verified:** record only when a reproducible test or explicit verification result is available.

