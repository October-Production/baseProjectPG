-- =============================================================================================
-- ЛІМІТИ: справочники, из которых бизнес выбирает значения в условиях лимитов, — підрозділи,
-- групи контрагентів, країни (db/README.md, разделы 3 и 8).
--
-- Все три СТАНДАРТНЫЕ: код, название, «діє» — и устроены одинаково: своя таблица и четыре функции,
-- _list, _create, _update и _set_active. Остальные справочники лимиты берут готовыми у блока
-- «Цінні папери» (security-dictionaries.sql): типи ЦП, типи угод, портфелі, валюти, контрагенти.
--
-- Это костяк: значения — для примера, свои поля и правила добавляются по мере надобности. Лимиты
-- от этого не зависят: им нужны только code, name и is_active, и берут они их в одном месте —
-- в представлении limit_dictionary_value (limits.sql). Туда же подключают уже существующую таблицу
-- вместо этой.
--
-- Код — то, по чему условие лимита сравнят с угодой, поэтому он должен быть тем же, что придёт
-- в угоде. У существующего значения он не меняется.
--
-- Запускать до limits.sql. Ничего не заменяет: без OR REPLACE и в одной транзакции; если таблица
-- или функция уже есть, скрипт остановится с ошибкой и не создаст ничего.
-- Право TPLimitDictionaryWrite проверяет каждая функция записи.
-- =============================================================================================

begin;

-- Внутренняя, портал её не вызывает: своё право приложение уже проверило, но база доверяет только себе
create function csen.limit_dictionary_require(user_data jsonb)
returns void
language plpgsql
stable
as $$
begin
    if not coalesce(user_data->'permissions', '[]'::jsonb) ? 'TPLimitDictionaryWrite' then
        raise exception 'limit dictionaries: TPLimitDictionaryWrite is required'
            using hint = 'Немає права змінювати довідники лімітів';
    end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- Підрозділи: csen.department — параметр «Підрозділ» (department), чья угода
-- ---------------------------------------------------------------------------------------------

create table csen.department (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

-- {} — только действующие; {"includeInactive": true} — все, для экрана правки
create function csen.department_list(user_data jsonb, request jsonb)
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
      from csen.department t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "MARKETS", "name": "Ринки капіталів"}  →  {"res": {"result": 1, "id": 1}}
create function csen.department_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    perform csen.limit_dictionary_require(user_data);

    -- on conflict: два одновременных добавления одного кода не дадут дубля (раздел 6)
    insert into csen.department (code, name, changed_by)
    values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'department_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- {"id": 1, "name": "Ринки капіталів", "version": 3}  →  {"res": {"result": 1, "id": 1}}
create function csen.department_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_dictionary_require(user_data);

    -- Версия: если запись успели изменить, чужая правка не затирается (раздел 6)
    update csen.department
       set name = trim(request->>'name'),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'department_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

-- Деактивация или возврат. Лимит, в условии которого такое значение уже стоит, работает дальше,
-- а проверка дерева об этом подскажет.
--   {"id": 1, "isActive": false}  →  {"res": {"result": 1, "id": 1}}
create function csen.department_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_dictionary_require(user_data);

    update csen.department
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'department_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.department (code, name) values
    ('MARKETS', 'Ринки капіталів'),
    ('ALM',     'ALM');

-- ---------------------------------------------------------------------------------------------
-- Групи контрагентів: csen.counterparty_group — параметр «Група контрагента» (counterpartyGroup).
-- К какой группе относится сам контрагент, здесь не хранится: это придёт вместе с угодами.
-- ---------------------------------------------------------------------------------------------

create table csen.counterparty_group (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

create function csen.counterparty_group_list(user_data jsonb, request jsonb)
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
      from csen.counterparty_group t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "BANK", "name": "Банк"}
create function csen.counterparty_group_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    perform csen.limit_dictionary_require(user_data);

    insert into csen.counterparty_group (code, name, changed_by)
    values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'counterparty_group_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

create function csen.counterparty_group_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_dictionary_require(user_data);

    update csen.counterparty_group
       set name = trim(request->>'name'),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'counterparty_group_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

create function csen.counterparty_group_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_dictionary_require(user_data);

    update csen.counterparty_group
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'counterparty_group_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.counterparty_group (code, name) values
    ('BANK',       'Банк'),
    ('LEGAL',      'Юридична особа (не банк)'),
    ('INDIVIDUAL', 'Фізична особа');

-- ---------------------------------------------------------------------------------------------
-- Країни: csen.country — параметр «Країна емітента» (issuerCountry). Коды в примере — ISO 3166-1
-- из двух букв; если угода отдаст другие, завести надо их.
-- ---------------------------------------------------------------------------------------------

create table csen.country (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

create function csen.country_list(user_data jsonb, request jsonb)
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
      from csen.country t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- {"code": "PL", "name": "Польща"}
create function csen.country_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    perform csen.limit_dictionary_require(user_data);

    insert into csen.country (code, name, changed_by)
    values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
    on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'country_create: duplicate code'
            using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

create function csen.country_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_dictionary_require(user_data);

    update csen.country
       set name = trim(request->>'name'),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint
       and (request->>'version' is null or version = (request->>'version')::integer);

    if not found then
        raise exception 'country_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

create function csen.country_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_dictionary_require(user_data);

    update csen.country
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'country_set_active: not found' using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

insert into csen.country (code, name) values
    ('UA', 'Україна'),
    ('US', 'США'),
    ('GB', 'Велика Британія'),
    ('DE', 'Німеччина'),
    ('FR', 'Франція'),
    ('IT', 'Італія'),
    ('CA', 'Канада'),
    ('JP', 'Японія');

commit;
