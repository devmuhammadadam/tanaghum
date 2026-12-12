# 02. Database Schema & Security — Tanaghum (تناغم)

> **Status:** Approved
> **Database:** Supabase PostgreSQL
> **Scope:** MVP database model, integrity constraints, authorization, and RLS.

## 1. Scope and Core Principles

Tanaghum uses an independent project-based model. There is no Workspace entity or Workspace membership layer. Membership and roles are managed independently for each project.

The database is the source of truth for data integrity and authorization. Frontend checks are for user experience only; server-side authorization and PostgreSQL RLS must enforce access rules.

The initial schema migration creates six core application tables. Subsequent migrations extend the model; the current repository contains ten application-owned tables:

1. `profiles`
2. `projects`
3. `project_members`
4. `tasks`
5. `task_comments`
6. `notifications`
7. `project_member_history`
8. `project_join_requests`
9. `project_join_request_rejections`
10. `username_reservations`

Supabase's built-in `auth.users` remains the authentication source and is not duplicated as an application-owned table.

## 2. Relational Data Model

### 2.1 `profiles`

Extends `auth.users` with application-facing profile information.

| Column       | Purpose                                                |
| ------------ | ------------------------------------------------------ |
| `id`         | UUID primary key; references `auth.users.id`           |
| `email`      | User email synchronized from Auth; unique and not null |
| `full_name`  | User's display name                                    |
| `avatar_url` | Optional profile image URL                             |
| `created_at` | Creation timestamp                                     |
| `updated_at` | Last update timestamp                                  |

Profile creation is handled by a database trigger after a new Auth user is created.

The implementation must also keep the profile email synchronized when the corresponding Auth email changes. Trigger functions must handle nullable Auth metadata safely and use a controlled `search_path` because they run with elevated privileges.

**Profile privacy:**

- `full_name` and `avatar_url` may be visible to users who need to identify project members, task creators, assignees, and comment authors, according to the relevant project access rules.
- `email` must not be exposed indiscriminately.
- Users may read and update their own profile according to the applicable authorization rules.
- Trusted operations may access email when required for workflows such as invitations.
- Because RLS controls row access rather than individual column visibility, email protection must be enforced separately through appropriate PostgreSQL column-level privileges or a narrowly scoped trusted database operation.
- Ordinary users must not be able to read or modify another user's email through general profile queries.

### 2.2 `projects`

Stores independent projects and their visibility.

| Column        | Purpose                                     |
| ------------- | ------------------------------------------- |
| `id`          | UUID primary key                            |
| `name`        | Required project name                       |
| `description` | Optional project description                |
| `owner_id`    | Required reference to `profiles.id`         |
| `visibility`  | `public` or `private`; defaults to `public` |
| `created_at`  | Creation timestamp                          |
| `updated_at`  | Last update timestamp                       |

A project has exactly one owner. The owner must also have a corresponding `project_members` row with role `owner`.

New projects are public by default. The owner can change a project's visibility to private.

### 2.3 `project_members`

Junction table for project membership and project-scoped roles.

| Column       | Purpose                                              |
| ------------ | ---------------------------------------------------- |
| `project_id` | Project reference; part of the composite primary key |
| `user_id`    | Profile reference; part of the composite primary key |
| `role`       | `owner`, `admin`, or `member`                        |
| `created_at` | Membership creation timestamp                        |

A user can have different roles in different projects. A user's membership in one project grants no membership in another project.

**Ownership invariant:** `projects.owner_id` and the `project_members` row with role `owner` must identify the same user. Project creation and ownership transfer must preserve this invariant atomically.

The implementation must prevent clients from directly assigning or changing the `owner` role. Ownership changes must use a trusted, validated database operation.

### 2.4 `tasks`

Tasks belong to exactly one project. Creator and assignee are distinct concepts.

| Column        | Purpose                                          |
| ------------- | ------------------------------------------------ |
| `id`          | UUID primary key                                 |
| `project_id`  | Required project reference                       |
| `title`       | Required task title                              |
| `description` | Optional task description                        |
| `created_by`  | Required creator reference to `profiles.id`      |
| `assignee_id` | Optional assignee reference to `profiles.id`     |
| `status`      | `todo`, `in_progress`, or `done`; default `todo` |
| `priority`    | `low`, `medium`, or `high`; default `medium`     |
| `created_at`  | Creation timestamp                               |
| `updated_at`  | Last update timestamp                            |

The assignee, when present, must be a member of the same project.

The creator is set from the authenticated identity by a trusted database/server operation, not accepted as an arbitrary client-supplied identity.

Removing a project member must not silently leave task assignments in an invalid state. The implementation must define and enforce the appropriate behavior for tasks assigned to a removed member.

### 2.5 `task_comments`

Stores comments belonging to tasks.

| Column       | Purpose                                    |
| ------------ | ------------------------------------------ |
| `id`         | UUID primary key                           |
| `task_id`    | Required task reference                    |
| `user_id`    | Required author reference to `profiles.id` |
| `content`    | Required non-empty comment body            |
| `created_at` | Creation timestamp                         |
| `updated_at` | Last update timestamp                      |

Comment visibility follows the visibility and access rules of the task's project.

Public-project visitors may read comments but cannot create, update, or delete them. Non-members cannot access comments in private projects.

### 2.6 `notifications`

Stores persistent, user-scoped in-app notifications. PostgreSQL is the source of truth; Supabase Realtime is used to deliver updates to connected clients.

The notification table uses the following columns:

| Column         | Purpose                                                 |
| -------------- | ------------------------------------------------------- |
| `id`           | UUID primary key                                        |
| `recipient_id` | Required reference to the recipient profile             |
| `type`         | Required identifier for a known notification event type |
| `payload`      | Structured JSONB event context and display data         |
| `project_id`   | Optional reference to the related project               |
| `task_id`      | Optional reference to the related task                  |
| `read_at`      | Nullable timestamp; `NULL` means unread                 |
| `created_at`   | Creation timestamp                                      |

The `type` value must belong to the set of notification events supported by the application. The supported values must be explicitly defined and kept consistent between database validation and application logic.

The `payload` is used for presentation and event context only. It must never determine authorization or grant access.

Notification creation must occur through authorized server-side or database-controlled operations. Users may read and update their own read state only.

Notification content and payloads must not disclose private project information to unauthorized recipients.

Email notifications are outside the MVP.

## 3. Relationships and Referential Integrity

- One Auth user has one corresponding profile.
- One profile can own multiple projects.
- Each project has one owner and one or more membership rows.
- Each project membership connects one profile to one project.
- Each project can contain multiple tasks.
- Each task has one creator and may have one assignee.
- Each task can contain multiple comments.
- Each comment has one author.
- Each profile can receive multiple notifications.

Use UUID identifiers, explicit foreign keys, appropriate `ON DELETE` behavior, and constraints for role, visibility, status, and priority values.

Delete behavior must not allow deleting a profile or membership to silently violate project ownership, task assignment, task creator, comment author, or notification integrity.

Where a referenced user or membership is removed, the implementation must apply an explicit and consistent policy rather than leaving invalid references or unintentionally deleting unrelated project data.

## 4. Authorization Rules

### 4.1 Project Visibility

**Public projects**

- Visitors and authenticated non-members can read project information, tasks, and task comments.
- Non-members have read-only access and cannot create or modify project content, tasks, comments, memberships, or settings.

**Private projects**

- Only authorized project members can access project information, memberships, tasks, and comments.
- Non-members must not be able to infer private project content through related tables, counts, or references.
- Changing a project from public to private must deny non-member access on subsequent authorized database requests.

Public visibility never grants write permissions.

### 4.2 Project Roles

The project roles are `owner`, `admin`, and `member`.

- `owner`: highest project authority; can manage project information, membership within role boundaries, and all tasks. Ownership transfer is a protected atomic operation. The owner may delete the project through the owner-restricted `delete_project` operation. The owner cannot leave while still owning it; ownership must be transferred first.
- `admin`: can manage project information, members within permitted role boundaries, and all tasks. Cannot change or transfer ownership, delete the project, or override owner-only restrictions.
- `member`: can view all project tasks and create tasks. Can edit tasks they created or tasks assigned to them. Cannot manage project membership or project-level settings.

### 4.3 Task Permissions

| Operation                                                        | Owner | Admin | Member |
| ---------------------------------------------------------------- | ----- | ----- | ------ |
| View all tasks                                                   | Yes   | Yes   | Yes    |
| Create tasks                                                     | Yes   | Yes   | Yes    |
| Edit any task                                                    | Yes   | Yes   | No     |
| Edit a task created by the member                                | Yes   | Yes   | Yes    |
| Edit a task assigned to the member                               | Yes   | Yes   | Yes    |
| Delete any task                                                  | Yes   | Yes   | No     |
| Delete a task created by the member                              | Yes   | Yes   | Yes    |
| Delete a task assigned to the member but created by someone else | Yes   | Yes   | No     |

Task creator and assignee are independent fields. A member's delete permission is based on `created_by`, not `assignee_id`.

### 4.4 Comment Permissions

| Operation                                | Owner | Admin | Member | Public non-member         |
| ---------------------------------------- | ----- | ----- | ------ | ------------------------- |
| Read comments when project is accessible | Yes   | Yes   | Yes    | Yes, public projects only |
| Create comments                          | Yes   | Yes   | Yes    | No                        |
| Edit own comments                        | Yes   | Yes   | Yes    | No                        |
| Edit another user's comments             | No    | No    | No     | No                        |
| Delete own comments                      | Yes   | Yes   | Yes    | No                        |
| Delete another user's comments           | Yes   | Yes   | No     | No                        |

Comment deletion does not delete the associated task.

Comment update and delete checks must verify the author's identity and the current project role at the database layer.

### 4.5 Notifications

- A user can read only their own notifications.
- A user can update only their own notification read state.
- A user cannot create notifications for another user through client operations.
- Notification content and references must not disclose private project information to unauthorized recipients.
- Realtime subscriptions must be scoped to the authenticated user's notifications.

## 5. Row Level Security and Secure Operations

Enable RLS on every application table that is exposed to the client through Supabase.

Policies must be operation-specific (`SELECT`, `INSERT`, `UPDATE`, `DELETE`) rather than broad `FOR ALL` policies where different permissions apply.

In particular:

- `profiles`: expose `full_name` and `avatar_url` only as needed for authorized application features. Do not expose every user's email indiscriminately. Because RLS does not provide column-level privacy, use appropriate PostgreSQL column privileges or a narrowly scoped trusted operation to protect email access.
- `projects`: allow public reads for public projects and member reads for private projects; restrict writes by role.
- `project_members`: restrict visibility to the project visibility rules and restrict membership/role changes by role boundaries.
- `tasks`: enforce project visibility, membership, creator/assignee edit rules, and the approved delete rules.
- `task_comments`: enforce inherited project visibility and the approved author/role edit and delete rules.
- `notifications`: enforce recipient-only access.

Avoid recursive RLS policy dependencies. If helper functions are required, they must be narrowly scoped and carefully secured.

Any `SECURITY DEFINER` function must:

- Use a controlled `search_path`.
- Have restricted execute privileges.
- Validate the caller using `auth.uid()`.
- Avoid trusting caller-supplied user IDs or roles.
- Avoid exposing unnecessary privileges or data.

Sensitive operations that must be atomic include at least:

- Project creation with owner membership.
- Ownership transfer.
- Privileged role changes.
- Any operation that must preserve the project ownership invariant.

## 6. Indexes

Add indexes based on expected query patterns, including:

- Project membership lookup by `user_id` and by `project_id`.
- Project listing/filtering by owner and visibility where needed.
- Task listing by `project_id`, with status/priority/assignee filters as justified by query plans.
- Task comments by `task_id` and chronological order.
- Notifications by recipient and creation/read state.

Avoid adding redundant indexes already provided by primary keys or unique constraints. Confirm indexes against actual application queries.

## 7. Triggers and Timestamp Management

- Create a profile when a new Supabase Auth user is registered.
- Keep the profile email synchronized when the corresponding Auth email changes.
- Maintain `updated_at` for mutable records such as profiles, projects, tasks, and comments.
- Ensure trigger functions use safe privileges and a controlled `search_path`.
- Keep ownership and role invariants enforced through trusted, atomic database operations.

## 8. Migration and Deployment Safety

This document defines the schema and security design; it does not authorize applying migrations.

Migrations must first be reviewed and tested against the designated Supabase test project.

The production Tanaghum Supabase project must remain untouched unless the user explicitly approves a production migration.

Never place the service-role key in client-side code or expose it through a `NEXT_PUBLIC_` environment variable.

## 9. Current Repository Schema Extensions

The following extensions are evidenced by migration files in the repository. Their presence does not by itself prove application to the test database.

### 9.1 `project_member_history`

Stores a project-scoped historical identity for former contributors. The migration adds a unique project/user relationship and supporting indexes. The historical row is retained while referenced by task creator or comment author history; cleanup logic removes unused history records. The migration sets the profile reference to `NULL` when the corresponding profile is deleted and removes history with its project.

### 9.2 Historical task and comment authorship

- `tasks.creator_history_id` references the historical contributor record together with the project identifier.
- `task_comments.author_history_id` references the historical contributor record.
- Migration logic backfills historical contributor records for existing task creators and comment authors.
- Trigger functions maintain historical attribution for new/updated task and comment records.

### 9.3 Project join requests

`project_join_requests` stores requests to join projects. `project_join_request_rejections` stores rejection records. The migration set includes RPC operations for submitting, cancelling, accepting, rejecting, listing, and counting requests, plus a separate migration for the current user's request status and a Realtime-related migration.

### 9.4 Profile and username extensions

Later migrations add public member profile support, external-link validation, username storage/integration, and a public profile lookup by username. The application profile types also include `bio`, `contact_email`, `phone`, and `external_links`. Do not infer per-field public visibility controls unless a dedicated visibility field/policy is confirmed.

### 9.5 `username_reservations`

Stores temporary reservations for usernames that users have changed, preventing another account from immediately claiming a recently released username.

| Column | Purpose |
| --- | --- |
| `username` | Primary key; the reserved username. |
| `user_id` | Required reference to `auth.users.id`; cascades on Auth-user deletion. |
| `reserved_until` | Required timestamp after which the reservation expires. |
| `created_at` | Reservation creation timestamp; defaults to `now()`. |

The table enforces the username format with the constraint `username_reservations_format`, using the pattern `^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$` (3–20 lowercase letters, digits, or underscores, with an alphanumeric first and last character).

RLS is enabled. All table privileges are revoked from `PUBLIC`, `anon`, `authenticated`, and `service_role`; the migration explicitly documents that there is no direct API access to this table. Username reservation and release are handled through controlled database functions in the username migration. The migration describes the previous username as reserved for 30 days; the reservation is considered active while `reserved_until > now()`.

The table's presence in migration `20261210120000_usernames.sql` establishes that its schema is present in the repository. It does not, by itself, establish that this migration was applied to the test database or that the reservation lifecycle has been fully tested.

### 9.6 Service-role lookup permissions

Migration `20261211235402_grant_service_role_member_lookup.sql` grants `service_role` column-level `SELECT` on `profiles(id, email)` and `project_members(project_id, user_id)`. Its stated purpose is server-only lookup. It does not grant these permissions to `anon` or `authenticated`.

## 10. Approval Checklist

- [x] Six-table initial core model approved; later migrations extend it with four application tables, bringing the repository schema to ten application-owned tables.
- [x] Project ownership invariant approved.
- [x] Public/private project visibility rules approved.
- [x] Default project visibility (`public`) approved.
- [x] Owner/admin/member task permissions approved.
- [x] Task deletion rules approved: owner/admin may delete any task; member may delete only tasks they created.
- [x] Task comment permissions approved: owner/admin may delete any comment but may edit only their own; members may edit/delete only their own; public non-members are read-only.
- [x] Profile privacy rules approved.
- [x] Structured notification columns (`type` and `payload`) approved.
- [x] Notification recipient isolation approved.
- [x] RLS, constraints, indexes, and secure database operations approved.

**Approval:** The user approved this database schema and security design on 2 December 2026. The default project visibility, profile privacy rules, and notification structure have been resolved through the subsequent decisions documented above.

**Implementation status:** The repository contains migration files for the initial schema and later extensions. On 12 December 2026, the user supplied a successful remote-application result for migration `20261211235402_grant_service_role_member_lookup.sql`; the supplied context does not establish the complete applied-migration state for all 24 files. The migration target reported for that recent operation was the test project. Production remains protected and must not receive migrations without explicit approval.

**Verification status:** No complete database test report was supplied in the current inspection. Do not label all schema constraints, RLS policies, RPCs, or triggers as verified solely because migration files exist.
