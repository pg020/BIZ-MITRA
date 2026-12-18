-- Biz AI chats, project blueprints, and row level security.
-- Safe to run more than once, so it can also be pasted into the Supabase SQL editor
-- (production runs with FLYWAY_ENABLED=false, see docs/UPGRADE_NOTES.md).

create table if not exists ai_chats (
    id          uuid primary key,
    user_id     uuid         not null references founder_profiles (id) on delete cascade,
    title       varchar(120) not null,
    language    varchar(8),                      -- only set when the founder asked for a language
    created_at  timestamptz  not null default now(),
    updated_at  timestamptz  not null default now()
);
create index if not exists idx_ai_chats_user on ai_chats (user_id, updated_at desc);

create table if not exists ai_chat_messages (
    id                 uuid primary key,
    chat_id            uuid         not null references ai_chats (id) on delete cascade,
    sender             varchar(16)  not null,
    content            text         not null,
    detected_language  varchar(8),
    file_name          varchar(120),
    created_at         timestamptz  not null default now()
);
create index if not exists idx_ai_chat_messages_chat on ai_chat_messages (chat_id, created_at);

create table if not exists project_blueprints (
    id          uuid primary key,
    project_id  uuid         not null unique references business_projects (id) on delete cascade,
    content     jsonb        not null,
    language    varchar(8)   not null,
    created_at  timestamptz  not null default now(),
    updated_at  timestamptz  not null default now()
);

-- Supabase publishes every table in "public" through its REST API, and the anon key is public by design.
-- With row level security on and no policies, that API returns nothing. The backend connects as the table
-- owner, which row level security does not apply to, so it keeps working.
alter table founder_profiles   enable row level security;
alter table business_projects  enable row level security;
alter table mentor_messages    enable row level security;
alter table business_plans     enable row level security;
alter table project_tasks      enable row level security;
alter table suppliers          enable row level security;
alter table supplier_prices    enable row level security;
alter table loan_products      enable row level security;
alter table legal_requirements enable row level security;
alter table ai_chats           enable row level security;
alter table ai_chat_messages   enable row level security;
alter table project_blueprints enable row level security;
