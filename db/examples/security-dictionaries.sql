-- =============================================================================================
-- ОБРАЗЕЦ ДЛЯ МАКЕТА: справочники блока «Цінні папери» (db/README.md, раздел 3).
--
-- У каждого справочника своя таблица и свой набор функций:
--   <справочник>_list        значения;
--   <справочник>_create      добавление;
--   <справочник>_update      правка;
--   <справочник>_set_active  деактивация и возврат в действующие — только у тех справочников,
--                            значения которых выводят из употребления. У портфелей её нет.
-- Общего списка справочников нет. Справочники бывают двух видов:
--   * стандартный — только код, название и «діє», контракт функций у всех одинаковый
--     (здесь — типи ЦП). Приложение обслуживает его общей моделью и общим редактором;
--   * со своими полями — доп. значения и флаги, по которым окно угоди решает, что показывать
--     (типи угод, контрагенти, валюти, портфелі). У такого своя модель и свой экран.
-- Поля — произвольные поля макета, у настоящих справочников они свои.
--
-- Имена: колонки — snake_case (settlement_days), ключи JSON в ответе и в запросе — camelCase
-- (settlementDays). Так же поле называют модель на сервере (SettlementDays) и на клиенте
-- (settlementDays), поэтому ни приложению, ни клиенту переименовывать ничего не нужно.
--
-- Не миграция и не обязательная схема: так функции проходят контракт портала, и макет работает
-- на пустой базе разработки. На настоящей базе функции пишутся под её таблицы и поля.
--
-- Ничего не заменяет: объекты создаются без OR REPLACE и в одной транзакции. Если такая таблица
-- или функция уже есть, скрипт остановится с ошибкой и не создаст ничего.
--
-- Проверки прав по user_data здесь нет — добавьте её: приложение своё право уже проверило,
-- но база доверяет только себе (db/README.md, раздел 4).
-- Схема csen должна уже существовать. Запускать первым — security-deals.sql читает эти таблицы.
-- =============================================================================================

begin;

-- ---------------------------------------------------------------------------------------------
-- Типи цінних паперів: csen.security_type — СТАНДАРТНЫЙ справочник: код, название, «діє».
-- Так же устроен любой стандартный справочник: другая таблица, те же поля и те же четыре функции.
-- Код — тот же, что у типа в довіднику ЦП из внешней системы: по нему довідник ЦП подписывает
-- и фильтрует бумаги.
-- ---------------------------------------------------------------------------------------------

create table csen.security_type (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

-- {} — только действующие, для выпадающих списков;
-- {"includeInactive": true} — все: для экрана правки и для подписей в довіднику ЦП
create function csen.security_type_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id,
                   'code', t.code,
                   'name', t.name,
                   'isActive', t.is_active,
                   'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.security_type t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "OVDP", "name": "ОВДП"}  →  {"res": {"result": 1, "id": 1}}
create function csen.security_type_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    -- on conflict: два одновременных добавления одного кода не дадут дубля (раздел 6)
    insert into csen.security_type (code, name, changed_by)
    values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'security_type_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Правка названия; код не меняется: по нему значение узнают довідник ЦП и соседние системы.
--   {"id": 1, "name": "ОВДП", "version": 3}  →  {"res": {"result": 1, "id": 1}}
create function csen.security_type_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    -- Версия: если запись успели изменить, чужая правка не затирается (раздел 6)
    update csen.security_type
       set name = trim(request->>'name'),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'security_type_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

-- Деактивация или возврат в действующие. Удаления у справочников нет.
--   {"id": 1, "isActive": false}  →  {"res": {"result": 1, "id": 1}}
create function csen.security_type_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.security_type
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'security_type_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.security_type (code, name) values
    ('OVDP',    'ОВДП'),
    ('OVDP_FX', 'ОВДП валютні'),
    ('CORP',    'Облігації підприємств'),
    ('MUNI',    'Облігації місцевих позик'),
    ('SHARE',   'Акції');

-- ---------------------------------------------------------------------------------------------
-- Типи угод: csen.security_deal_type — справочник со своими полями. Оба доп. поля — для окна новой угоди: settlement_days
-- подставляет дату розрахунків (T+N), requires_counterparty решает, есть ли поле контрагента.
-- Второе проверяет и security_deal_save — база правилам формы не доверяет.
-- ---------------------------------------------------------------------------------------------

create table csen.security_deal_type (
    id                    bigint      generated always as identity primary key,
    code                  text        not null unique,
    name                  text        not null,
    settlement_days       integer     not null default 0 check (settlement_days between 0 and 30),
    requires_counterparty boolean     not null default true,
    is_active             boolean     not null default true,
    version               integer     not null default 1,
    changed_by            text,
    changed_at            timestamptz not null default now()
);

create function csen.security_deal_type_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id,
                   'code', t.code,
                   'name', t.name,
                   'settlementDays', t.settlement_days,
                   'requiresCounterparty', t.requires_counterparty,
                   'isActive', t.is_active,
                   'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.security_deal_type t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "SWAP", "name": "Своп", "settlementDays": 2, "requiresCounterparty": true}
create function csen.security_deal_type_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    insert into csen.security_deal_type (code, name, settlement_days, requires_counterparty, changed_by)
    values (trim(request->>'code'),
            trim(request->>'name'),
            coalesce((request->>'settlementDays')::integer, 0),
            coalesce((request->>'requiresCounterparty')::boolean, true),
            user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'security_deal_type_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

create function csen.security_deal_type_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.security_deal_type
       set name = trim(request->>'name'),
           settlement_days = coalesce((request->>'settlementDays')::integer, 0),
           requires_counterparty = coalesce((request->>'requiresCounterparty')::boolean, true),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'security_deal_type_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

create function csen.security_deal_type_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.security_deal_type
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'security_deal_type_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

-- Погашение — от эмитента, контрагент не нужен
insert into csen.security_deal_type (code, name, settlement_days, requires_counterparty) values
    ('BUY',    'Купівля',       1, true),
    ('SELL',   'Продаж',        1, true),
    ('REPO',   'Пряме РЕПО',    0, true),
    ('RREPO',  'Зворотне РЕПО', 0, true),
    ('REDEEM', 'Погашення',     0, false);

-- ---------------------------------------------------------------------------------------------
-- Контрагенти: csen.counterparty. У резидента обязателен код ЄДРПОУ, у нерезидента его может
-- не быть — правило проверяют модель на сервере, окно правки и ограничение таблицы.
-- Контрагенты выдуманы.
-- ---------------------------------------------------------------------------------------------

create table csen.counterparty (
    id          bigint      generated always as identity primary key,
    code        text        not null unique,
    name        text        not null,
    edrpou      text        check (edrpou ~ '^[0-9]{8}$'),
    is_resident boolean     not null default true,
    is_active   boolean     not null default true,
    version     integer     not null default 1,
    changed_by  text,
    changed_at  timestamptz not null default now(),
    constraint counterparty_resident_edrpou_chk check (not is_resident or edrpou is not null)
);

create function csen.counterparty_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id,
                   'code', t.code,
                   'name', t.name,
                   'edrpou', t.edrpou,
                   'isResident', t.is_resident,
                   'isActive', t.is_active,
                   'version', t.version)
               order by t.name),
               '[]'::json)
      from csen.counterparty t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "NEWBANK", "name": "АТ «Новий банк»", "edrpou": "30000009", "isResident": true}
create function csen.counterparty_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    insert into csen.counterparty (code, name, edrpou, is_resident, changed_by)
    values (trim(request->>'code'),
            trim(request->>'name'),
            nullif(trim(request->>'edrpou'), ''),
            coalesce((request->>'isResident')::boolean, true),
            user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'counterparty_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

create function csen.counterparty_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.counterparty
       set name = trim(request->>'name'),
           edrpou = nullif(trim(request->>'edrpou'), ''),
           is_resident = coalesce((request->>'isResident')::boolean, true),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'counterparty_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

create function csen.counterparty_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.counterparty
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'counterparty_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.counterparty (code, name, edrpou, is_resident) values
    ('FIRSTBANK',  'АТ «Перший приклад банк»', '30000001', true),
    ('DEMOCAP',    'ТОВ «Демо Капітал»',       '30000002', true),
    ('TESTBROKER', 'ПрАТ «Тест Брокер»',       '30000003', true),
    ('EXAMPLESEC', 'Example Securities Ltd',   null,       false);

-- ---------------------------------------------------------------------------------------------
-- Валюти: csen.currency. Код и цифровой код — ISO 4217; minor_units — знаков после запятой:
-- по нему security_deal_save округляет суму угоди, а клиент её показывает.
-- ---------------------------------------------------------------------------------------------

create table csen.currency (
    id           bigint      generated always as identity primary key,
    code         text        not null unique check (code ~ '^[A-Z]{3}$'),
    name         text        not null,
    numeric_code text        not null check (numeric_code ~ '^[0-9]{3}$'),
    minor_units  integer     not null default 2 check (minor_units between 0 and 4),
    is_active    boolean     not null default true,
    version      integer     not null default 1,
    changed_by   text,
    changed_at   timestamptz not null default now()
);

create function csen.currency_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id,
                   'code', t.code,
                   'name', t.name,
                   'numericCode', t.numeric_code,
                   'minorUnits', t.minor_units,
                   'isActive', t.is_active,
                   'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.currency t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "PLN", "name": "Злотий", "numericCode": "985", "minorUnits": 2}
create function csen.currency_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    insert into csen.currency (code, name, numeric_code, minor_units, changed_by)
    values (upper(trim(request->>'code')),
            trim(request->>'name'),
            trim(request->>'numericCode'),
            coalesce((request->>'minorUnits')::integer, 2),
            user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'currency_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', upper(trim(request->>'code')));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

create function csen.currency_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.currency
       set name = trim(request->>'name'),
           numeric_code = trim(request->>'numericCode'),
           minor_units = coalesce((request->>'minorUnits')::integer, 2),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'currency_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

create function csen.currency_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.currency
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'currency_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.currency (code, name, numeric_code, minor_units) values
    ('UAH', 'Гривня',    '980', 2),
    ('USD', 'Долар США', '840', 2),
    ('EUR', 'Євро',      '978', 2),
    ('JPY', 'Єна',       '392', 0);

-- ---------------------------------------------------------------------------------------------
-- Портфелі: csen.security_portfolio — справочник БЕЗ деактивации: ни колонки is_active, ни
-- функции _set_active. Набор портфелей задаёт учётная политика, из употребления их не выводят.
-- ifrs_category — бізнес-модель МСФЗ 9: AC — амортизована собівартість, FVOCI — справедлива
-- вартість через інший сукупний дохід, FVTPL — справедлива вартість через прибуток або збиток.
-- ---------------------------------------------------------------------------------------------

create table csen.security_portfolio (
    id            bigint      generated always as identity primary key,
    code          text        not null unique,
    name          text        not null,
    ifrs_category text        not null check (ifrs_category in ('AC', 'FVOCI', 'FVTPL')),
    version       integer     not null default 1,
    changed_by    text,
    changed_at    timestamptz not null default now()
);

-- Неактивных нет, поэтому и параметров нет: {} — все портфели
create function csen.security_portfolio_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id,
                   'code', t.code,
                   'name', t.name,
                   'ifrsCategory', t.ifrs_category,
                   'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.security_portfolio t;
$$;

-- {"code": "TRADING", "name": "Торговий портфель", "ifrsCategory": "FVTPL"}
create function csen.security_portfolio_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    insert into csen.security_portfolio (code, name, ifrs_category, changed_by)
    values (trim(request->>'code'), trim(request->>'name'), request->>'ifrsCategory', user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'security_portfolio_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

create function csen.security_portfolio_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    update csen.security_portfolio
       set name = trim(request->>'name'),
           ifrs_category = request->>'ifrsCategory',
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'security_portfolio_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.security_portfolio (code, name, ifrs_category) values
    ('TRADING',   'Торговий портфель',     'FVTPL'),
    ('LIQUIDITY', 'Портфель ліквідності',  'FVOCI'),
    ('HTM',       'Портфель до погашення', 'AC');

commit;
