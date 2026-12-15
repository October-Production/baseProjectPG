-- =============================================================================================
-- ОБРАЗЕЦ ДЛЯ МАКЕТА: справочники блока «Цінні папери» (db/README.md, раздел 3).
--
-- Каждый справочник — в своей таблице со своими функциями <справочник>_list, _save и _set_active.
-- Общего списка справочников и доступа по имени нет. Сейчас эти справочники ведёт блок
-- «Цінні папери»; понадобятся другой части портала — она возьмёт эти же таблицы и функции.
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
-- Типи цінних паперів: csen.security_type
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

-- {"includeInactive": false} — только действующие, для выпадающих списков;
-- {"includeInactive": true} — все, для экрана правки
create function csen.security_type_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id, 'code', t.code, 'name', t.name, 'isActive', t.is_active, 'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.security_type t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- Добавление (id пустой) или правка названия; код у существующего значения не меняется.
--   {"id": null, "code": "OVDP", "name": "ОВДП", "version": null}  →  {"res": {"result": 1, "id": 1}}
create function csen.security_type_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    if _id is null then
        -- on conflict: два одновременных добавления одного кода не дадут дубля (раздел 6)
        insert into csen.security_type (code, name, changed_by)
        values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
        on conflict (code) do nothing
        returning id into _id;

        if _id is null then
            raise exception 'security_type_save: duplicate code'
                using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
        end if;
    else
        -- Версия: если запись успели изменить, чужая правка не затирается
        update csen.security_type
           set name = trim(request->>'name'), version = version + 1,
               changed_by = user_data->>'name', changed_at = now()
         where id = _id
           and (request->>'version' is null or version = (request->>'version')::integer);

        if not found then
            raise exception 'security_type_save: stale version'
                using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
        end if;
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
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
-- Типи угод: csen.security_deal_type — те же три функции
-- ---------------------------------------------------------------------------------------------

create table csen.security_deal_type (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

create function csen.security_deal_type_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id, 'code', t.code, 'name', t.name, 'isActive', t.is_active, 'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.security_deal_type t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

create function csen.security_deal_type_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    if _id is null then
        insert into csen.security_deal_type (code, name, changed_by)
        values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
        on conflict (code) do nothing
        returning id into _id;

        if _id is null then
            raise exception 'security_deal_type_save: duplicate code'
                using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
        end if;
    else
        update csen.security_deal_type
           set name = trim(request->>'name'), version = version + 1,
               changed_by = user_data->>'name', changed_at = now()
         where id = _id
           and (request->>'version' is null or version = (request->>'version')::integer);

        if not found then
            raise exception 'security_deal_type_save: stale version'
                using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
        end if;
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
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

insert into csen.security_deal_type (code, name) values
    ('BUY',   'Купівля'),
    ('SELL',  'Продаж'),
    ('REPO',  'Пряме РЕПО'),
    ('RREPO', 'Зворотне РЕПО');

-- ---------------------------------------------------------------------------------------------
-- Контрагенти: csen.counterparty — те же три функции. Контрагенты выдуманы
-- ---------------------------------------------------------------------------------------------

create table csen.counterparty (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

create function csen.counterparty_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id, 'code', t.code, 'name', t.name, 'isActive', t.is_active, 'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.counterparty t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

create function csen.counterparty_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    if _id is null then
        insert into csen.counterparty (code, name, changed_by)
        values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
        on conflict (code) do nothing
        returning id into _id;

        if _id is null then
            raise exception 'counterparty_save: duplicate code'
                using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
        end if;
    else
        update csen.counterparty
           set name = trim(request->>'name'), version = version + 1,
               changed_by = user_data->>'name', changed_at = now()
         where id = _id
           and (request->>'version' is null or version = (request->>'version')::integer);

        if not found then
            raise exception 'counterparty_save: stale version'
                using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
        end if;
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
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

insert into csen.counterparty (code, name) values
    ('30000001', 'АТ «Перший приклад банк»'),
    ('30000002', 'ТОВ «Демо Капітал»'),
    ('30000003', 'ПрАТ «Тест Брокер»');

-- ---------------------------------------------------------------------------------------------
-- Валюти: csen.currency — те же три функции
-- ---------------------------------------------------------------------------------------------

create table csen.currency (
    id         bigint      generated always as identity primary key,
    code       text        not null unique,
    name       text        not null,
    is_active  boolean     not null default true,
    version    integer     not null default 1,
    changed_by text,
    changed_at timestamptz not null default now()
);

create function csen.currency_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', t.id, 'code', t.code, 'name', t.name, 'isActive', t.is_active, 'version', t.version)
               order by t.code),
               '[]'::json)
      from csen.currency t
     where t.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

create function csen.currency_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    if _id is null then
        insert into csen.currency (code, name, changed_by)
        values (trim(request->>'code'), trim(request->>'name'), user_data->>'name')
        on conflict (code) do nothing
        returning id into _id;

        if _id is null then
            raise exception 'currency_save: duplicate code'
                using hint = format('Код «%s» вже є в довіднику', trim(request->>'code'));
        end if;
    else
        update csen.currency
           set name = trim(request->>'name'), version = version + 1,
               changed_by = user_data->>'name', changed_at = now()
         where id = _id
           and (request->>'version' is null or version = (request->>'version')::integer);

        if not found then
            raise exception 'currency_save: stale version'
                using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
        end if;
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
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

insert into csen.currency (code, name) values
    ('UAH', 'Гривня'),
    ('USD', 'Долар США'),
    ('EUR', 'Євро');

commit;
