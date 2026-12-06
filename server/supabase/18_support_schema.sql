-- HABZAP Support system: tickets, messages, attachments, notes, templates.
create table if not exists public.support_tickets (
  id bigint generated always as identity primary key,
  number text unique not null,                -- TKT-XXXXXX
  install_id text not null,
  hab_id text not null,
  subject text not null,
  category text not null default 'other',
  priority text not null default 'normal',    -- low|normal|high
  status text not null default 'new',         -- new|queued|in_progress|waiting_user|resolved|rejected|archived
  app_version text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  last_message_at timestamptz default now(),
  last_sender text default 'user',            -- user|admin
  unread_admin integer default 0,             -- new messages from user
  unread_user integer default 0,              -- new replies from admin
  reject_reason text default ''
);
create index if not exists idx_tickets_install on support_tickets (install_id);
create index if not exists idx_tickets_status on support_tickets (status);
create index if not exists idx_tickets_hab on support_tickets (hab_id);

create table if not exists public.support_messages (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  sender text not null,                        -- user|admin
  body text not null,
  created_at timestamptz default now()
);
create index if not exists idx_messages_ticket on support_messages (ticket_id, created_at);

create table if not exists public.support_attachments (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  message_id bigint references public.support_messages(id) on delete cascade,
  name text not null,
  mime text not null,
  bytes int not null,
  data text not null,                          -- base64
  created_at timestamptz default now()
);
create index if not exists idx_attach_ticket on support_attachments (ticket_id);

create table if not exists public.support_notes (
  id bigint generated always as identity primary key,
  ticket_id bigint not null references public.support_tickets(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);

create table if not exists public.support_templates (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  created_at timestamptz default now()
);
