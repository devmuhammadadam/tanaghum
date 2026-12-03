# 05. Deployment & Post-MVP Roadmap — Tanaghum (تناغم)

## 1. Deployment Strategy

**Tanaghum** is planned to be deployed on **Vercel**, with **Supabase** providing the backend infrastructure, including PostgreSQL database, authentication, and Realtime services.

The deployment workflow follows these principles:

- GitHub is the source-control and code-hosting platform.
- Vercel is the application hosting and deployment platform.
- Supabase provides the database and backend services.
- Production configuration must remain separate from test configuration.
- Every deployment must pass the required quality checks.

## 2. Pre-Deployment Checklist

Before deploying a new version:

1. Ensure the intended changes are committed using Conventional Commits.
2. Push the changes to GitHub.
3. Verify that the local `main` branch is synchronized with `origin/main`.
4. Run the TypeScript check:
   ```bash
   npx tsc --noEmit
   ```
5. Run ESLint:
   ```bash
   npm run lint
   ```
6. Run the production build:
   ```bash
   npm run build
   ```
7. When database-related changes are included, run the relevant database security and functionality tests against the test Supabase project.
8. Confirm that the required production environment variables are configured correctly.

A deployment should not proceed while critical checks are failing.

## 3. Vercel Deployment Workflow

The planned deployment process is:

1. Push the Tanaghum repository to GitHub.
2. Import the repository into Vercel.
3. Configure the required environment variables in the Vercel project settings.

The current documented Supabase environment variables are:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

The variable names must be verified against the application's actual configuration before deployment. Never expose secret service-role keys through client-side environment variables.

4. Configure the production domain and deployment settings.
5. Deploy the application.
6. Verify that the deployed application works correctly.

## 4. Supabase Production Configuration

After configuring the Vercel deployment:

1. Open **Supabase → Authentication → URL Configuration**.
2. Set the production application URL as the **Site URL**.
3. Add the required production authentication callback URLs to **Redirect URLs**.
4. Verify registration, login, logout, and authentication redirect flows.

### Test and Production Separation

Tanaghum maintains separate Supabase projects:

- **Test project:** `tanaghum-test`
  - Reference: `istaaxublqgtaqqrppgt`
  - Used for migrations, database experiments, and security verification.

- **Production project:** `tanaghum`
  - Reference: `qmrnpgcivglqeqyxaack`
  - Reserved for production use.

The following rules are mandatory:

- Database migrations and experiments must be tested against the test project first.
- Production must remain untouched during development and testing.
- No migration may be applied to the production project without explicit approval.
- Vercel environment variables must point to the intended Supabase project.
- Database changes must be accompanied by appropriate security and functionality verification.

## 5. Post-Deployment Verification

After each production deployment, verify the following:

### Application

- [ ] The application loads without critical errors.
- [ ] The main landing page is accessible.
- [ ] Arabic and English routes work correctly.
- [ ] RTL and LTR layouts render correctly.
- [ ] Light, dark, and system theme behavior works correctly.
- [ ] Responsive layouts work on desktop and mobile.

### Authentication and Authorization

- [ ] Registration and login work.
- [ ] Logout works correctly.
- [ ] Authentication redirects behave correctly.
- [ ] Protected routes remain protected.
- [ ] Public and private project visibility rules are enforced.
- [ ] Project roles and permissions behave correctly.

### Core Features

- [ ] Project creation and membership management work.
- [ ] Task creation, editing, and status updates work.
- [ ] Task assignments and membership-removal behavior work correctly.
- [ ] Comments follow the intended authorization rules.
- [ ] Notifications are delivered and displayed correctly.
- [ ] User settings and profile functionality work.

### Security and Stability

- [ ] No critical browser-console errors are present.
- [ ] No sensitive credentials are exposed.
- [ ] Database access remains protected by RLS.
- [ ] No unexpected production database changes occurred.

## 6. GitHub Commit History Convention

The repository follows **Conventional Commits** to keep the development history readable and organized.

Common commit prefixes:

- `feat:` — New functionality.
- `fix:` — Bug fixes.
- `docs:` — Documentation changes.
- `refactor:` — Code restructuring without changing intended behavior.
- `style:` — Formatting and styling changes.
- `test:` — Tests and verification.
- `chore:` — Maintenance and configuration tasks.

### Completed Milestones

The following commits represent the project's current development history:

| Commit    | Description                                                             |
| --------- | ----------------------------------------------------------------------- |
| `72ef225` | `chore(init): scaffold Tanaghum project`                                |
| `a75325e` | `feat(db): add initial schema, RLS policies, and security verification` |
| `2ad7e78` | `feat(i18n): add Arabic/English routing and system theme support`       |
| `2577f84` | `docs: finalize architecture database and i18n documentation`           |

Future completed features should be committed and pushed independently rather than accumulating unrelated changes into one large commit.

## 7. Post-MVP Roadmap (Future Enhancements)

The following features are planned for future development and are not part of the current MVP scope.

- [ ] **Real-Time Collaboration:** Extend Supabase Realtime to synchronize task and project changes across connected team members' screens. This is separate from the persistent realtime notification delivery included in the MVP.
- [ ] **Activity Audit Log:** Track task history, including who created, moved, or updated a task and when.
- [ ] **Due Dates & Reminders:** Add task deadlines, overdue indicators, and reminder functionality.
- [ ] **Drag-and-Drop Support:** Integrate `@dnd-kit` to support Kanban drag-and-drop interactions, with proper RTL support and collision detection.

## 8. Roadmap and Release Principles

Future enhancements must not delay completion of the agreed MVP scope.

Each future feature should have:

- A clearly defined scope and expected behavior.
- Acceptance criteria before implementation.
- Appropriate database and authorization considerations.
- Required tests and verification.
- A dedicated implementation milestone and GitHub commit.

Database changes must follow the test-first migration workflow and security verification requirements.

Production deployments and database modifications must be handled carefully, with explicit verification before release.
