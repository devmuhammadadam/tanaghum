begin;

-- Notify the new assignee when a task is created already assigned
-- to another user. Do not notify when the creator assigns the task
-- to themselves.

create or replace function public.notify_task_created()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.assignee_id is not null
     and new.assignee_id is distinct from new.created_by then

    insert into public.notifications (
      recipient_id,
      type,
      payload,
      project_id,
      task_id
    )
    values (
      new.assignee_id,
      'task_assigned',
      jsonb_build_object(
        'actor_id', new.created_by
      ),
      new.project_id,
      new.id
    );
  end if;

  return new;
end;
$$;

create trigger notifications_task_created
after insert on public.tasks
for each row
execute function public.notify_task_created();

revoke all on function public.notify_task_created()
from public, anon, authenticated;


-- Allow authenticated users to delete only their own notifications.

grant delete on public.notifications to authenticated;

create policy notifications_delete_own
on public.notifications
for delete
to authenticated
using (recipient_id = (select auth.uid()));

commit;
