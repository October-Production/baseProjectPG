-- =============================================================================================
-- ОБРАЗЕЦ ДЛЯ МАКЕТА: угоди з цінними паперами (db/README.md, раздел 4).
--
-- Не миграция: так функции проходят контракт портала на пустой базе разработки. Ничего не
-- заменяет — без OR REPLACE и в одной транзакции; если объект уже есть, не создаст ничего.
--
-- Типы угод, контрагенты, валюты и портфели — из таблиц своих справочников
-- (security-dictionaries.sql): запускайте его первым или поменяйте join'ы и проверки под свои
-- таблицы. Флаги справочников здесь работают так же, как в окне угоди: тип угоди решает,
-- нужен ли контрагент, валюта — сколько знаков после запятой у суммы.
-- Проверки прав по user_data здесь нет — добавьте её (db/README.md, раздел 4).
-- =============================================================================================

begin;

create table csen.security_deal (
    id              bigint generated always as identity primary key,
    number          text           not null unique,
    deal_date       date           not null,
    settlement_date date           not null,
    deal_type       text           not null,
    isin            text           not null,
    security_name   text,
    quantity        bigint         not null check (quantity > 0),
    price           numeric(20, 6) not null check (price > 0),
    amount          numeric(20, 4) not null,
    currency        text           not null,
    -- Пусто, если тип угоди контрагента не предусматривает (security_deal_type.requires_counterparty)
    counterparty    text,
    portfolio       text           not null,
    status          text           not null default 'NEW',
    comment         text,
    created_by      text           not null,
    created_at      timestamptz    not null default now(),
    constraint security_deal_dates_chk check (settlement_date >= deal_date)
);

create sequence csen.security_deal_number_seq;

-- Список угод. Для макета — последние 1000; фильтр по периоду добавляется полем request.
-- Названия справочных значений кладутся рядом с кодами: списку не нужно собирать их самому.
create function csen.security_deal_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(json_agg(row_to_json(t) order by t."dealDate" desc, t.id desc), '[]'::json)
    from (
        select d.id,
               d.number,
               d.deal_date       as "dealDate",
               d.settlement_date as "settlementDate",
               d.deal_type       as "dealType",
               dt.name           as "dealTypeName",
               d.isin,
               d.security_name   as "securityName",
               d.quantity,
               d.price,
               d.amount,
               d.currency,
               c.minor_units     as "currencyMinorUnits",
               d.counterparty,
               cp.name           as "counterpartyName",
               d.portfolio,
               sp.name           as "portfolioName",
               case d.status when 'NEW' then 'Нова' else d.status end as status,
               d.comment,
               d.created_by      as "createdBy"
          from csen.security_deal d
          left join csen.security_deal_type dt on dt.code = d.deal_type
          left join csen.counterparty cp on cp.code = d.counterparty
          left join csen.currency c on c.code = d.currency
          left join csen.security_portfolio sp on sp.code = d.portfolio
         order by d.deal_date desc, d.id desc
         limit 1000
    ) t;
$$;

-- Новая угода. Запрос — SecurityDealDraft из приложения (camelCase, даты yyyy-MM-dd).
-- Ответ: {"res": {"result": 1, "id": 7, "number": "2026/00007"}}
create function csen.security_deal_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id                    bigint;
    _number                text;
    _requires_counterparty boolean;
    _counterparty          text := nullif(trim(request->>'counterparty'), '');
    _minor_units           integer;
begin
    -- Справочные значения — только действующие. Портал выбирает их из списков, но база
    -- проверяет сама: запрос мог прийти не из портала
    select t.requires_counterparty into _requires_counterparty
      from csen.security_deal_type t
     where t.code = request->>'dealType' and t.is_active;

    if not found then
        raise exception 'security_deal_save: deal type' using hint = 'Тип угоди не знайдено серед діючих';
    end if;

    -- Нужен ли контрагент, решает флаг типа угоди — тот же, что прячет поле в окне угоди
    if _requires_counterparty then
        if _counterparty is null then
            raise exception 'security_deal_save: counterparty required'
                using hint = 'Для цього типу угоди потрібен контрагент';
        end if;

        if not exists (select 1 from csen.counterparty where code = _counterparty and is_active) then
            raise exception 'security_deal_save: counterparty' using hint = 'Контрагента не знайдено серед діючих';
        end if;
    else
        _counterparty := null;
    end if;

    select c.minor_units into _minor_units
      from csen.currency c
     where c.code = request->>'currency' and c.is_active;

    if not found then
        raise exception 'security_deal_save: currency' using hint = 'Валюту не знайдено серед діючих';
    end if;

    -- У портфелей деактивации нет: достаточно, что такой есть
    if not exists (select 1 from csen.security_portfolio where code = request->>'portfolio') then
        raise exception 'security_deal_save: portfolio' using hint = 'Портфель не знайдено в довіднику';
    end if;

    _number := to_char(current_date, 'YYYY') || '/' || lpad(nextval('csen.security_deal_number_seq')::text, 5, '0');

    insert into csen.security_deal (
        number, deal_date, settlement_date, deal_type, isin, security_name,
        quantity, price, amount, currency, counterparty, portfolio, comment, created_by)
    values (
        _number,
        (request->>'dealDate')::date,
        (request->>'settlementDate')::date,
        request->>'dealType',
        request->>'isin',
        request->>'securityName',
        (request->>'quantity')::bigint,
        (request->>'price')::numeric,
        -- Сумма — со знаками после запятой валюты угоди: у гривни 2, у єни 0
        round((request->>'quantity')::bigint * (request->>'price')::numeric, _minor_units),
        request->>'currency',
        _counterparty,
        request->>'portfolio',
        nullif(trim(request->>'comment'), ''),
        user_data->>'name')
    returning id into _id;

    -- У кого открыт список угод — перечитают его (db/README.md, раздел 7). Без title: это сигнал
    -- экрану, а не уведомление; данных угоды в событии нет. Канал — Configuration:Events:Channel
    perform pg_notify('tp_events', jsonb_build_object('all', true, 'entity', 'security_deal', 'entityId', _id)::text);

    return json_build_object('res', json_build_object('result', 1, 'id', _id, 'number', _number));
end;
$$;

commit;
