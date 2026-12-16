-- BIZ MITRA — tools schema: supplier prices, loan/scheme directory, legal checklist
create table suppliers (
    id          uuid primary key,
    name        varchar(160) not null,
    type        varchar(24)  not null,
    materials   text[]       not null default '{}',
    location    varchar(200),
    lat         double precision,
    lng         double precision,
    phone       varchar(32),
    created_by  uuid,
    created_at  timestamptz  not null default now()
);
create index idx_suppliers_location on suppliers (location);
create index idx_suppliers_materials on suppliers using gin (materials);

create table supplier_prices (
    id                uuid primary key,
    supplier_id       uuid          not null references suppliers (id) on delete cascade,
    material          varchar(120)  not null,
    unit              varchar(32)   not null,
    price             numeric(12, 2) not null,
    source_type       varchar(24)   not null,
    note              text,
    submitted_by      uuid,
    last_verified_at  timestamptz   not null,
    created_at        timestamptz   not null default now()
);
create index idx_supplier_prices_supplier on supplier_prices (supplier_id);
create index idx_supplier_prices_material on supplier_prices (lower(material));

create table loan_products (
    id                    uuid primary key,
    provider              varchar(120) not null,
    provider_type         varchar(24)  not null,
    name                  varchar(160) not null,
    scheme_tier           varchar(80),
    amount_min            numeric(14, 2),
    amount_max            numeric(14, 2),
    interest_rate_range   varchar(80),
    rate_type             varchar(40),
    tenure                varchar(80),
    fees                  text,
    collateral            text,
    eligibility           text,
    documents             text,
    apply_url             varchar(400),
    source                varchar(200),
    last_verified_date    date,
    demographic_tags      varchar(16)  not null default 'ALL',
    created_at            timestamptz  not null default now()
);
create index idx_loan_products_type on loan_products (provider_type);

create table legal_requirements (
    id                   uuid primary key,
    business_structure   varchar(40)  not null,
    business_category    varchar(40),
    state                varchar(60),
    license_name         varchar(160) not null,
    authority            varchar(160),
    applicability_rule   text,
    renewal_period       varchar(120),
    official_url         varchar(400),
    notes                text,
    created_at           timestamptz  not null default now()
);
create index idx_legal_requirements_lookup on legal_requirements (business_structure, business_category, state);
