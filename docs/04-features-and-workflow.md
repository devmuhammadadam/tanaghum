# 04. Features & Core Workflows — Tanaghum (تناغم)

> **Status:** Approved  
> **Project:** Tanaghum (تناغم)  
> **Scope:** MVP Features & Core User Workflows

## 1. Landing Page

### 1.1 Purpose

- Introduce Tanaghum as a project and task management platform.
- Communicate the product's core idea and key advantages clearly.
- Help visitors understand how Tanaghum supports organized teamwork.
- Guide visitors toward registration or logging in.

### 1.2 Page Structure

The landing page should be concise, attractive, and professional. It consists of the following sections:

**Hero Section**

- Display the product name: Tanaghum (تناغم).
- Present the tagline: "Where teams work in harmony".
- Provide a short introduction explaining the product's purpose.
- Include a primary call to action for registration.
- Include a secondary call to action for logging in.
- Do not provide links to browse public projects from the landing page.

**Problem & Solution**

- Briefly introduce common challenges in organizing projects, tasks, and team collaboration.
- Explain how Tanaghum brings project organization and task management together in one place.
- Keep the content focused and easy to understand.

**Key Features**
Highlight the application's main capabilities, including:

- Independent project creation and management.
- Project visibility and access control (public and private).
- Project team membership and role-based permissions.
- Kanban task management and progress tracking.
- Task comments and in-app notifications.

**How It Works**
Present a brief explanation of the basic workflow:

1. Create an account and access the application.
2. Create or join a project.
3. Organize tasks and assign responsibilities.
4. Track progress and communicate through task comments and notifications.

**Call to Action**

- Encourage visitors to create an account.
- Provide a clear path for existing users to log in.
- Do not present a demo account or demo experience.
- Do not include public project listings or public project browsing on the landing page.

**Footer**

- Include relevant application navigation links.
- Display product information and copyright information.
- Provide links to the appropriate application pages.

### 1.3 Landing Page Requirements

- Responsive across desktop, tablet, and mobile.
- Support English and Arabic.
- Respect LTR and RTL layout direction.
- Follow the application's light and dark theme behavior.
- Use clear navigation and accessible call-to-action controls.
- Keep content concise and avoid unnecessary sections or repetitive marketing text.

## 2. Authentication

### 2.1 Email/Password Authentication

- **Authentication Provider:** Supabase Auth.
- **Form Validation:** Zod is used to validate authentication inputs.
- **Supported Flows:** User registration, login, and logout.
- **Profile Initialization:** Each authenticated user must have a corresponding profile record in the `profiles` table.
- **Session Handling:** Authentication state and protected data access are handled through the Supabase SSR integration and server-side authorization.

## 3. Project & Team Management

### 3.1 Project Creation

- **Project Creation:** An authenticated user can create an independent project.
- **Ownership:** The creator automatically becomes the project's `owner`.
- **Database Records:** Creating a project inserts a record into `projects` and a corresponding membership record into `project_members`.
- **Ownership Reference:** The creator's user ID is stored in `projects.owner_id`.
- **Atomicity:** Project creation and owner membership assignment must happen atomically to preserve the ownership invariant.
- **Default Visibility:** Newly created projects are `public` by default.
- **Visibility Options:** A project can be `public` or `private`.

### 3.2 Project Visibility & Access

**Public Projects**

- Visitors, including unauthenticated users and authenticated non-members, can view public project content.
- Read access includes project information, tasks, and task comments.
- Non-members have read-only access.
- Public visibility never grants permission to create, edit, delete, or otherwise modify project data.
- Membership management remains restricted to authorized project members.
- Public project browsing is not part of the landing page; public projects may be accessed through their appropriate application routes.

**Private Projects**

- Private projects are visible only to authorized project members.
- Non-members cannot access the project or its associated tasks and comments.
- Private project content must not be exposed through application queries or database access policies.

**Visibility Invariant**

- Project visibility is enforced at the database level through Row Level Security (RLS), in addition to application-level authorization.
- A public project grants read access only; it does not grant membership or write permissions.

### 3.3 Project Roles & Permissions

Each project has three membership roles:

| Role     | Responsibilities                                                                                                  |
| -------- | ----------------------------------------------------------------------------------------------------------------- |
| `owner`  | Full project authority, including project ownership and member administration within the defined role boundaries. |
| `admin`  | Project administration, including managing members and tasks within the defined authorization rules.              |
| `member` | Regular project participation, with permissions limited to the member's own authorized actions.                   |

**Role Rules**

- The project creator is assigned the `owner` role.
- Each project has an owner represented by `projects.owner_id`.
- Owner and admin can manage project membership subject to role boundaries.
- Members cannot grant themselves elevated roles or modify other members' roles.
- Ownership transfer is supported and must preserve the consistency between `projects.owner_id` and project membership roles.
- Project deletion is implemented through `delete_project`; the database migration restricts deletion to the project owner. Admins do not have project deletion permission.

### 3.4 Member Invitation & Management

- Project owners and admins can add existing registered users to a project.
- User lookup is based on email.
- The selected user's `user_id` is added to the relevant project's `project_members` records.
- Membership operations must enforce the actor's project role and authorization rules.
- Email lookup must be handled through an authorized server-side operation and must not expose the profiles directory or unnecessary personal information.
- Adding a member to one project does not automatically add them to any other project.

**Member Removal**

- Project owners and admins can remove project members, subject to role and ownership boundaries.
- When a member is removed, all task assignments belonging to that member within the same project are automatically cleared.
- The affected tasks remain in the project; they are not deleted.
- Task creator information remains unchanged.
- Membership removal and clearing the member's task assignments must happen atomically to prevent inconsistent project state.
- Removing a member from one project does not affect their membership or task assignments in other projects.

## 4. Kanban Board & Task Lifecycle

### 4.1 Task Organization

Tasks belong to an independent project and are organized into three workflow statuses:

| Status        | Description                      |
| ------------- | -------------------------------- |
| `todo`        | Tasks that have not started.     |
| `in_progress` | Tasks currently being worked on. |
| `done`        | Completed tasks.                 |

Tasks also support three priority levels:

- `low`
- `medium`
- `high`

### 4.2 Kanban Board

- Tasks are displayed in three status-based columns.
- The board provides a clear overview of task progress within the project.
- Drag-and-drop interactions are excluded from the MVP.
- Each task card provides an accessible status selector and quick-move controls.
- Status transitions must work reliably in both RTL and LTR layouts.
- Keyboard accessibility and mobile responsiveness are required.

### 4.3 Task Permissions

- Project owners and admins can edit any task in their project.
- A regular member can edit a task only if they are its creator or assignee.
- Members cannot edit tasks created by other users when they are neither the creator nor the assignee.
- Public-project non-members have read-only access to tasks.
- Private-project non-members cannot access tasks.
- Task operations must be validated on the server and enforced by RLS; hiding UI controls alone is not an authorization mechanism.

### 4.4 Task Filtering

- Initial board data is fetched on the server.
- Filtering is performed client-side against the already-loaded board data.
- Supported filters in the inspected task board:
  - Priority (`low`, `medium`, `high`).
  - Assignee, including unassigned tasks.
  - Creator, including historical creators where available.
- Keyword search is not evidenced in the inspected implementation.
- Filtering should happen in memory without unnecessary database roundtrips.
- Filtering must not bypass project visibility or membership authorization rules.

## 5. Task Comments

- Tasks support comments to facilitate discussion and context sharing.
- Authorized project members can create comments.
- Members can edit and delete their own comments.
- Project owners and admins can delete comments created by any member.
- Public-project non-members can read comments but cannot create, edit, or delete them.
- Private-project non-members cannot access comments.
- Comment permissions are enforced through RLS and server-side validation.

## 6. Notifications

### 6.1 Notification Management

- Notifications are stored persistently in the `notifications` table.
- Users can access their notification center.
- Notifications support read/unread state.
- Users must only be able to access and update their own notifications.

### 6.2 Realtime Delivery

- Supabase Realtime is used to deliver new notifications without requiring manual page refresh.
- Realtime delivery supplements persistent database storage; it does not replace it.
- Notification visibility and access remain protected by RLS.

### 6.3 MVP Scope

- In-app notifications are included in the MVP.
- Email notifications are excluded from the MVP.
- Realtime collaboration on every task or project change is not implied by realtime notification delivery and remains outside the current MVP scope.

## 7. User Profile & Settings

The repository includes profile settings for username, full name, avatar, bio, contact email, phone, and external links. Username validation requires lowercase letters, digits, and underscores, with a length of 3–20 characters. External links are validated as HTTP/HTTPS URLs and limited to 10 entries. Bio is limited to 500 characters and phone to 30 characters.

A public member profile route is implemented using username lookup. The presence of contact email and phone in profile data types does not establish independent public visibility controls for those fields.

The account deletion flow requires explicit checkbox confirmation and blocks deletion when the user still owns projects. The user must transfer ownership before account deletion can proceed. The action uses the server-side admin client to delete the authenticated user and then signs out locally. Database cleanup and contribution preservation are described by the migration/code comments; end-to-end behavior still requires verification.




## 8. Project Join Requests

The repository includes user-facing request submission/cancellation and manager-side accept/reject flows, backed by database RPCs. Additional migrations provide request-status lookup and Realtime support. Treat the code path as implemented in the repository; do not label the full workflow tested without test evidence.

## 9. Contribution History on Account Deletion

The repository includes project-scoped historical contributor records and references from task creators and comment authors. This supports retaining attribution after an account is deleted. The migration file and application queries are present; complete database application and end-to-end verification status must be tracked separately.

## 10. Internationalization & Theming

### 10.1 Languages & Direction

- Supported languages: English (`en`) and Arabic (`ar`).
- Internationalization is implemented using `next-intl`.
- English uses left-to-right (`LTR`) direction.
- Arabic uses right-to-left (`RTL`) direction.
- Language routing and document direction must remain synchronized.

### 10.2 Theme Modes

The inspected provider configuration sets Light as the default theme and uses hybrid storage. Light and Dark are available visual themes; System mode is not confirmed by the supplied provider code.

### 10.3 Responsive Design

- The application must work across desktop, tablet, and mobile screen sizes.
- Layouts and interactive controls must support both RTL and LTR.
- Components should use logical CSS properties where appropriate to avoid direction-specific layout bugs.

## 11. Data Access & Security Principles

- Supabase Row Level Security (RLS) is the primary database-level authorization boundary.
- Server-side validation and authorization must complement RLS.
- Client-side UI restrictions are not a substitute for database permissions.
- Public project access is read-only.
- Private project data is restricted to authorized members.
- Users must not access another user's private notifications.
- Role-based operations must respect the project's `owner`, `admin`, and `member` hierarchy.
- Sensitive profile information, particularly email addresses, must not be exposed through unrestricted profile queries.
- All mutations must preserve database integrity and the defined project membership invariants.
- Member removal must clear that member's task assignments within the affected project atomically.

## 12. MVP Feature Summary

The MVP includes the following functional areas:

1. Public landing page introducing Tanaghum and its core capabilities.
2. Authentication with Supabase Auth.
3. User profiles.
4. Independent project creation and management.
5. Public and private project visibility.
6. Project membership and role management.
7. Automatic task unassignment when a project member is removed.
8. Kanban task board with three statuses.
9. Task priorities and client-side filtering.
10. Task comments.
11. Persistent in-app notifications with Realtime delivery.
12. User profile settings and public member profile.
13. Project join requests.
14. Account deletion with ownership guard and historical contribution support.
15. English and Arabic localization.
16. RTL and LTR layouts.
17. Light and dark themes (System mode requires confirmation).
18. Responsive application interface.

## 13. Explicitly Excluded from MVP

The following capabilities are not part of the current MVP scope:

- Public project listings or public project browsing on the landing page.
- Drag-and-drop Kanban interactions.
- Email notifications.
- Realtime collaborative editing or synchronization of all task and project changes.
- Automatic membership propagation between projects.
- Workspace entities or Workspace-level membership management.

These exclusions may be reconsidered in future development phases.
