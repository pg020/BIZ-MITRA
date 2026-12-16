-- BIZ MITRA — core MVP schema (PostgreSQL / Supabase)
create table founder_profiles (
    id                    uuid primary key,
    supabase_user_id      varchar(64)  not null unique,
    full_name             varchar(120),
    email                 varchar(320),
    preferred_language    varchar(8)   not null default 'en',
    auto_detect_language  boolean      not null default true,
    age                   integer,
    gender                varchar(24),
    assistance_mode       varchar(16)  not null default 'MANUAL',
    created_at            timestamptz  not null default now(),
    updated_at            timestamptz  not null default now()
);

create table business_projects (
    id                 uuid primary key,
    user_id            uuid          not null references founder_profiles (id) on delete cascade,
    name               varchar(120)  not null,
    category           varchar(80),
    description        text,
    location           varchar(160),
    estimated_budget   numeric(14, 2),
    project_language   varchar(8)    not null default 'en',
    stage              varchar(32)   not null default 'IDEA',
    archived           boolean       not null default false,
    created_at         timestamptz   not null default now(),
    updated_at         timestamptz   not null default now()
);
create index idx_business_projects_user on business_projects (user_id);

create table mentor_messages (
    id                 uuid primary key,
    project_id         uuid         not null references business_projects (id) on delete cascade,
    sender             varchar(16)  not null,
    content            text         not null,
    detected_language  varchar(8),
    input_mode         varchar(16)  not null default 'TEXT',
    source             varchar(24)  not null default 'LOCAL_FALLBACK',
    created_at         timestamptz  not null default now()
);
create index idx_mentor_messages_project on mentor_messages (project_id, created_at);

create table business_plans (
    id                        uuid primary key,
    project_id                uuid         not null unique references business_projects (id) on delete cascade,
    executive_summary         text,
    target_customers          text,
    revenue_model             text,
    capital_recommended       text,
    capital_over_investment   text,
    capital_under_investment  text,
    risks                     text,
    non_risks                 text,
    section_labels            jsonb        not null default '{}'::jsonb,
    confirmed_facts           jsonb        not null default '{}'::jsonb,
    version_number            integer      not null default 1,
    created_at                timestamptz  not null default now(),
    updated_at                timestamptz  not null default now()
);

create table project_tasks (
    id          uuid primary key,
    project_id  uuid         not null references business_projects (id) on delete cascade,
    title       varchar(200) not null,
    description text,
    status      varchar(16)  not null default 'TODO',
    due_date    date,
    created_at  timestamptz  not null default now(),
    updated_at  timestamptz  not null default now()
);
create index idx_project_tasks_project on project_tasks (project_id, status);
