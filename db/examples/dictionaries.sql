-- =============================================================================================
-- ОБРАЗЕЦ ДЛЯ МАКЕТА: простые справочники (db/README.md, раздел 3).
--
-- Не миграция и не обязательная схема. Показывает, как функции проходят контракт портала, и даёт
-- макету заработать на пустой базе разработки. На настоящей базе функции пишутся под её таблицы.
--
-- Ничего не заменяет: объекты создаются без OR REPLACE и в одной транзакции. Если такая таблица
-- или функция уже есть, скрипт остановится с ошибкой и не создаст ничего.
--
-- Проверки прав по user_data здесь нет — добавьте её: приложение своё право уже проверило,
-- но база доверяет только себе (db/README.md, раздел 4).
-- Схема csen должна уже существовать. Запускать первым — security-deals.sql читает эту таблицу.
-- =============================================================================================

begin;

create table csen.dictionary_item (
    id          bigint generated always as identity primary key,
    dictionary  text        not null,
    code        text        not null,
    name        text        not null,
    is_active   boolean     not null default true,
    version     integer     not null default 1,
    changed_by  text,
    changed_at  timestamptz not null default now(),
    constraint dictionary_item_code_uq unique (dictionary, code)
);

-- Значения одного справочника.
--   {"name": "currency"}                          — только действующие: для выпадающих списков
--   {"name": "currency", "includeInactive": true} — все: для экрана правки
create function csen.dictionary_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', d.id,
                   'code', d.code,
                   'name', d.name,
                   'isActive', d.is_active,
                   'version', d.version)
               order by d.code),
               '[]'::json)
    from csen.dictionary_item d
    where d.dictionary = request->>'name'
      and (d.is_active or coalesce((request->>'includeInactive')::boolean, false));
$$;

-- Несколько справочников одним вызовом, только действующие значения:
--   {"names": ["currency", "counterparty"]}  →  {"currency": [...], "counterparty": [...]}
create function csen.dictionary_lists(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_object_agg(n.name, csen.dictionary_list(user_data, jsonb_build_object('name', n.name))),
               '{}'::json)
    from jsonb_array_elements_text(coalesce(request->'names', '[]'::jsonb)) as n(name);
$$;

-- Добавление (id пустой) или правка значения. Код у существующего значения не меняется.
--   {"name": "currency", "item": {"id": null, "code": "PLN", "name": "Злотий", "version": null}}
-- Ответ: {"res": {"result": 1, "id": 42}}
create function csen.dictionary_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _item jsonb  := request->'item';
    _id   bigint := (_item->>'id')::bigint;
begin
    if _id is null then
        -- on conflict: два одновременных добавления одного кода не дадут дубля (раздел 6)
        insert into csen.dictionary_item (dictionary, code, name, changed_by)
        values (request->>'name', trim(_item->>'code'), trim(_item->>'name'), user_data->>'name')
        on conflict (dictionary, code) do nothing
        returning id into _id;

        if _id is null then
            raise exception 'dictionary_save: duplicate code'
                using hint = format('Код «%s» вже є в довіднику', trim(_item->>'code'));
        end if;
    else
        -- Версия: если запись успели изменить, чужая правка не затирается
        update csen.dictionary_item
           set name       = trim(_item->>'name'),
               version    = version + 1,
               changed_by = user_data->>'name',
               changed_at = now()
         where id = _id
           and dictionary = request->>'name'
           and (_item->>'version' is null or version = (_item->>'version')::integer);

        if not found then
            raise exception 'dictionary_save: stale version'
                using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
        end if;
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Деактивация или возврат в действующие. Удаления у справочников нет.
--   {"name": "currency", "id": 42, "isActive": false}
-- Ответ: {"res": {"result": 1, "id": 42}}
create function csen.dictionary_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    update csen.dictionary_item
       set is_active  = (request->>'isActive')::boolean,
           version    = version + 1,
           changed_by = user_data->>'name',
           changed_at = now()
     where id = _id
       and dictionary = request->>'name';

    if not found then
        raise exception 'dictionary_set_active: not found'
            using hint = 'Значення не знайдено в довіднику';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Стартовые значения справочников блока «Цінні папери». Контрагенты выдуманы.
insert into csen.dictionary_item (dictionary, code, name) values
    ('currency',         'UAH',      'Гривня'),
    ('currency',         'USD',      'Долар США'),
    ('currency',         'EUR',      'Євро'),
    ('securityType',     'OVDP',     'ОВДП'),
    ('securityType',     'OVDP_FX',  'ОВДП валютні'),
    ('securityType',     'CORP',     'Облігації підприємств'),
    ('securityType',     'MUNI',     'Облігації місцевих позик'),
    ('securityType',     'SHARE',    'Акції'),
    ('securityDealType', 'BUY',      'Купівля'),
    ('securityDealType', 'SELL',     'Продаж'),
    ('securityDealType', 'REPO',     'Пряме РЕПО'),
    ('securityDealType', 'RREPO',    'Зворотне РЕПО'),
    ('counterparty',     '30000001', 'АТ «Перший приклад банк»'),
    ('counterparty',     '30000002', 'ТОВ «Демо Капітал»'),
    ('counterparty',     '30000003', 'ПрАТ «Тест Брокер»');

commit;
