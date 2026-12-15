-- =============================================================================================
-- ОБРАЗЕЦ ДЛЯ МАКЕТА: угоди з цінними паперами (db/README.md, раздел 4).
--
-- Не миграция: так функции проходят контракт портала на пустой базе разработки. Ничего не
-- заменяет — без OR REPLACE и в одной транзакции; если объект уже есть, не создаст ничего.
--
-- Названия типа угоды и контрагента берутся из csen.dictionary_item (dictionaries.sql):
-- запускайте его первым или поменяйте join'ы под свои справочники.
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
    amount          numeric(20, 2) not null,
    currency        text           not null,
    counterparty    text           not null,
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
               d.counterparty,
               cp.name           as "counterpartyName",
               case d.status when 'NEW' then 'Нова' else d.status end as status,
               d.comment,
               d.created_by      as "createdBy"
          from csen.security_deal d
          left join csen.dictionary_item dt on dt.dictionary = 'securityDealType' and dt.code = d.deal_type
          left join csen.dictionary_item cp on cp.dictionary = 'counterparty' and cp.code = d.counterparty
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
    _id     bigint;
    _number text;
begin
    -- Справочные значения — только действующие. Портал выбирает их из списков, но база
    -- проверяет сама: запрос мог прийти не из портала
    if not exists (select 1 from csen.dictionary_item
                    where dictionary = 'securityDealType' and code = request->>'dealType' and is_active) then
        raise exception 'security_deal_save: deal type' using hint = 'Тип угоди не знайдено серед діючих';
    end if;

    if not exists (select 1 from csen.dictionary_item
                    where dictionary = 'counterparty' and code = request->>'counterparty' and is_active) then
        raise exception 'security_deal_save: counterparty' using hint = 'Контрагента не знайдено серед діючих';
    end if;

    if not exists (select 1 from csen.dictionary_item
                    where dictionary = 'currency' and code = request->>'currency' and is_active) then
        raise exception 'security_deal_save: currency' using hint = 'Валюту не знайдено серед діючих';
    end if;

    _number := to_char(current_date, 'YYYY') || '/' || lpad(nextval('csen.security_deal_number_seq')::text, 5, '0');

    insert into csen.security_deal (
        number, deal_date, settlement_date, deal_type, isin, security_name,
        quantity, price, amount, currency, counterparty, comment, created_by)
    values (
        _number,
        (request->>'dealDate')::date,
        (request->>'settlementDate')::date,
        request->>'dealType',
        request->>'isin',
        request->>'securityName',
        (request->>'quantity')::bigint,
        (request->>'price')::numeric,
        round((request->>'quantity')::bigint * (request->>'price')::numeric, 2),
        request->>'currency',
        request->>'counterparty',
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
