-- =============================================================================================
-- НАБРОСОК: проверка угоди по лимитам (db/README.md, раздел 8).
--
-- На входе угода, на выходе — все лимиты, в которые она попадает: сколько в каждом уже занято,
-- сколько займёт она и помещается ли. Портал эту функцию пока не вызывает.
--
-- Сама проверка (limit_node_match и limit_deal_check) — настоящая: все правила раздела 8.
-- Заглушки — две функции, для которых источника ещё нет:
--   limit_deals — угоди, которые уже занимают лимиты: сейчас шесть выдуманных, прямо в тексте;
--   limit_rate  — курсы валют: сейчас известно только, что у одной и той же валюты курс 1.
-- Появятся угоди и курсы — поменяются тела этих двух функций, а проверка останется как есть.
--
-- Запускать после limits.sql; примеры в конце файла — для деревьев из limits-demo.sql.
-- Ничего не заменяет: без OR REPLACE и в одной транзакции. На настоящую базу не ставить, пока
-- limit_deals — заглушка: выдуманные угоди заняли бы настоящие лимиты.
-- =============================================================================================

begin;

-- ---------------------------------------------------------------------------------------------
-- 1. Откуда данные
-- ---------------------------------------------------------------------------------------------

-- Угода такой, какой её видят лимиты. Сколько у угод таблиц и откуда они пришли, проверке
-- неважно: limit_deals приводит каждую к этому виду
create type csen.limit_deal as (
    -- Текст, а не число: если таблиц угод будет несколько, номера в них могут совпасть
    id               text,
    deal_date        date,
    -- Признаки под кодами параметров (limit_parameter.code): {"portfolio": "TRADING",
    -- "daysToMaturity": 200}. Если признака у угоди не бывает, ключ всё равно нужен, со значением
    -- null: «контрагента нет» и «контрагента забыли передать» — разные вещи
    attributes       jsonb,
    -- Со знаком: покупка занимает лимит (плюс), продажа освобождает (минус)
    nominal          numeric,
    nominal_currency text,
    amount           numeric,
    amount_currency  text
);

-- ЗАГЛУШКА: угоди, которые занимают лимиты на дату. В настоящей функции вместо values будет запрос
-- к угодам, а jsonb_build_object останется — он раскладывает поля угоди по кодам параметров.
-- Угоди макета (security_deal) не подошли: в них нет ни підрозділу, ни строку, ни номіналу
create function csen.limit_deals(_on date)
returns setof csen.limit_deal
language sql
stable
as $$
    select d.id,
           d.deal_date,
           jsonb_build_object(
               'dealType',          d.deal_type,
               'dealSource',        'DEALER',
               'securityType',      d.security_type,
               'department',        d.department,
               'portfolio',         d.portfolio,
               'currency',          'UAH',
               'daysToMaturity',    d.maturity_date - _on,
               'counterpartyGroup', d.counterparty_group,
               'counterparty',      d.counterparty,
               'issuerCountry',     'UA',
               'isin',              d.isin),
           d.nominal, 'UAH',
           d.nominal, 'UAH'
      from (values
           ('1', current_date - 30, 'BUY',   'OVDP', 'MARKETS', 'TRADING', current_date + 200, 'BANK',  'FIRSTBANK',  'UA0000000001', 1300000000),
           ('2', current_date - 5,  'SELL',  'OVDP', 'MARKETS', 'TRADING', current_date + 200, 'BANK',  'FIRSTBANK',  'UA0000000001', -100000000),
           ('3', current_date - 30, 'BUY',   'OVDP', 'MARKETS', 'TRADING', current_date + 500, 'BANK',  'FIRSTBANK',  'UA0000000002',  650000000),
           ('4', current_date - 30, 'BUY',   'OVDP', 'ALM',     'HTM',     current_date + 900, 'BANK',  'FIRSTBANK',  'UA0000000003', 2000000000),
           ('5', current_date - 3,  'RREPO', 'CORP', 'MARKETS', 'TRADING', current_date + 10,  'BANK',  'FIRSTBANK',  'UA0000000004',  700000000),
           ('6', current_date - 3,  'RREPO', 'CORP', 'MARKETS', 'TRADING', current_date + 10,  'LEGAL', 'EXAMPLESEC', 'UA0000000005',  180000000)
           ) d (id, deal_date, deal_type, security_type, department, portfolio, maturity_date,
                counterparty_group, counterparty, isin, nominal)
     where _on between d.deal_date and d.maturity_date;
$$;

-- ЗАГЛУШКА: курсов в портале ещё нет. Неизвестный курс — null, а не 1 и не ошибка: тогда проверка
-- ответит, что этот лимит посчитать нельзя
create function csen.limit_rate(_from text, _to text, _on date)
returns numeric
language sql
stable
as $$
    select case when _from = _to then 1 end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 2. Проверка
-- ---------------------------------------------------------------------------------------------

-- Проходит ли угода условия самого узла (узлы над ним проверяет limit_deal_check):
--   fits    — ни одно условие её не отсеяло;
--   missing — каких признаков у неё не оказалось. Тогда fits — ещё не точно
create function csen.limit_node_match(_node_id bigint, _attributes jsonb, out fits boolean, out missing text)
language sql
stable
as $$
    select coalesce(bool_and(c.fits), true),
           string_agg(distinct format('«%s»', c.name), ', ') filter (where c.fits is null)
      from (
          select p.name,
                 case
                     when not _attributes ? p.code then null
                     -- «Усі, крім»: угода без значения — тоже не из перечисленных
                     when k.value_codes is not null
                         then coalesce(_attributes->>p.code = any (k.value_codes), false) <> k.is_excluded
                     else coalesce((_attributes->>p.code)::numeric <@ numrange(k.number_from, k.number_to, '[]'), false)
                 end as fits
            from csen.limit_node_condition k
            join csen.limit_parameter p on p.id = k.parameter_id
           where k.node_id = _node_id
          union all
          -- «Окремо на кожного»: без самого значения считать не для кого
          select p.name, case when _attributes ? p.code then _attributes->>p.code is not null end
            from csen.limit_node n
            join csen.limit_parameter p on p.id = n.per_parameter_id
           where n.id = _node_id
      ) c;
$$;

-- Проверка одной угоди. Уже сохранённая — по id:
--   {"dealId": "5"}
-- новая, которой в базе ещё нет, — вся целиком:
--   {"deal": {"dealDate": "2027-02-01", "nominal": 200000000, "nominalCurrency": "UAH",
--             "amount": 198500000, "amountCurrency": "UAH", "attributes": {"portfolio": "TRADING", …}}}
-- Необязательное "date" — на какой день смотреть лимиты, по умолчанию на сегодня.
--
-- Ответ: {"status": "EXCEEDED", "limits": [
--   {"treeId": 1, "treeName": "Державні облігації", "nodeId": 4, "nodeName": "Гривня",
--    "memberCode": null, "memberName": null, "currency": "UAH",
--    "limit": 2000000000, "used": 1850000000, "deal": 200000000, "rest": -50000000,
--    "status": "EXCEEDED", "reason": null}]}
--
-- status у лимита: OK — помещается, EXCEEDED — нет, UNKNOWN — посчитать нельзя, причина в reason.
-- Общий status — худший из них; пустой список — угоду ничего не ограничивает.
--
-- Функция только считает: запретить угоду, отправить на ещё одно погодження или предупредить —
-- решит процесс угод. При сохранении угоди вызывать её нужно под блокировкой, иначе две
-- одновременные угоди увидят одно и то же свободное место и пройдут обе
create function csen.limit_deal_check(user_data jsonb, request jsonb)
returns json
language plpgsql
stable
as $$
declare
    _on   date := coalesce((request->>'date')::date, current_date);
    _new  jsonb := request->'deal';
    _deal csen.limit_deal;
begin
    if request->>'dealId' is not null then
        select * into _deal from csen.limit_deals(_on) d where d.id = request->>'dealId';

        if not found then
            raise exception 'limit_deal_check: deal' using hint = 'Угоду не знайдено';
        end if;
    else
        _deal := row('new', coalesce((_new->>'dealDate')::date, _on), coalesce(_new->'attributes', '{}'),
                     (_new->>'nominal')::numeric, _new->>'nominalCurrency',
                     (_new->>'amount')::numeric, _new->>'amountCurrency');
    end if;

    return (
        with recursive
        -- Проверяемая угода и все, кто уже занимает лимиты
        deal as (
            select _deal.*
            union all
            select d.* from csen.limit_deals(_on) d where d.id <> _deal.id
        ),
        -- Куда попадает каждая угода: сверху вниз, в узел — только через узел над ним. Не хватило
        -- признака — ниже не спускаемся: неизвестно, дошла ли угода и до этого узла
        place as (
            select d.id as deal_id, n.id as node_id, m.missing,
                   '{}'::bigint[] as above, array[n.sort_order, n.id]::bigint[] as path
              from csen.limit_tree t
              join csen.limit_tree_state s on s.id = t.id and _on between t.valid_from and coalesce(s.valid_to, _on)
              join csen.limit_node n on n.tree_id = t.id and n.parent_id is null
             cross join deal d
             cross join lateral csen.limit_node_match(n.id, d.attributes) m
             where m.fits
            union all
            select p.deal_id, n.id, m.missing, p.above || p.node_id, p.path || array[n.sort_order, n.id]::bigint[]
              from place p
              join csen.limit_node n on n.parent_id = p.node_id
              join deal d on d.id = p.deal_id
             cross join lateral csen.limit_node_match(n.id, d.attributes) m
             where p.missing is null and m.fits
        ),
        -- Сколько угода занимает в узле, в валюте дерева, и какая сумма там действует: у «окремо на
        -- кожного» — индивідуальна, а если её нет — общая. gap — почему посчитать не вышло
        load as (
            select p.deal_id, p.node_id, p.missing, p.above, p.path,
                   d.attributes->>per.code as member_code,
                   coalesce(own.amount, common.amount) as limit_amount,
                   p.missing is null and not (n.counts_in_parent and coalesce(own.counts_in_parent, true)) as is_apart,
                   case when p.missing is null then round(v.value * r.rate, 2) end as value,
                   case
                       when p.missing is not null then 'немає ознаки ' || p.missing
                       when v.value is null then 'немає суми'
                       when r.rate is null then format('немає курсу %s → %s', v.currency, t.currency)
                   end as gap
              from place p
              join deal d on d.id = p.deal_id
              join csen.limit_node n on n.id = p.node_id
              join csen.limit_tree t on t.id = n.tree_id
              left join csen.limit_parameter per on per.id = n.per_parameter_id
              left join lateral csen.limit_amount_at(n.id, d.attributes->>per.code, _on) own on per.id is not null
              left join lateral csen.limit_amount_at(n.id, null, _on) common on true
             cross join lateral (
                   select case t.measure when 'NOMINAL' then d.nominal else d.amount end as value,
                          case t.measure when 'NOMINAL' then d.nominal_currency else d.amount_currency end as currency) v
             cross join lateral (
                   select csen.limit_rate(v.currency, t.currency,
                                          case t.rate_mode when 'PURCHASE' then d.deal_date else _on end) as rate) r
        ),
        -- «Не враховувати»: угода, попавшая ниже в такой узел, выше него не считается
        counted as (
            select l.*
              from load l
             where not exists (
                   select 1
                     from load below
                    where below.deal_id = l.deal_id and below.is_apart and l.node_id = any (below.above))
        ),
        -- Лимиты проверяемой угоди и сколько в них занято другими. Нет суммы — нет и ограничения
        result as (
            select c.node_id, c.path, c.member_code, c.limit_amount, c.value as deal,
                   -- Хоть одну угоду узла посчитать нельзя — неизвестно и всё занятое
                   case when c.missing is null and count(o.deal_id) = count(o.value)
                        then coalesce(sum(o.value), 0) end as used,
                   nullif(concat_ws('; ', c.gap, 'в інших угод ' || string_agg(distinct o.gap, ', ')), '') as gap
              from counted c
              left join counted o
                on o.node_id = c.node_id
               and o.deal_id <> c.deal_id
               and (o.member_code is not distinct from c.member_code or o.missing is not null)
             where c.deal_id = _deal.id
               and (c.limit_amount is not null or c.missing is not null)
             group by c.node_id, c.path, c.member_code, c.limit_amount, c.value, c.missing, c.gap
        )
        select json_build_object(
                   'status', case
                       when bool_or(s.status = 'EXCEEDED') then 'EXCEEDED'
                       when bool_or(s.status = 'UNKNOWN') then 'UNKNOWN'
                       else 'OK'
                   end,
                   'limits', coalesce(json_agg(json_build_object(
                       'treeId', t.id,
                       'treeName', t.name,
                       'nodeId', n.id,
                       'nodeName', n.name,
                       'memberCode', r.member_code,
                       'memberName', coalesce(o.name, r.member_code),
                       'currency', t.currency,
                       'limit', r.limit_amount,
                       'used', r.used,
                       'deal', r.deal,
                       'rest', r.limit_amount - r.used - r.deal,
                       'status', s.status,
                       'reason', r.gap) order by t.name, t.id, r.path), '[]'::json))
          from result r
          join csen.limit_node n on n.id = r.node_id
          join csen.limit_tree t on t.id = n.tree_id
          left join csen.limit_parameter_option o on o.parameter_id = n.per_parameter_id and o.code = r.member_code
         cross join lateral (
               select case
                          -- Угода, которая освобождает лимит, проходит всегда, даже если он уже превышен
                          when r.deal <= 0 then 'OK'
                          when r.limit_amount - r.used - r.deal < 0 then 'EXCEEDED'
                          when r.limit_amount - r.used - r.deal >= 0 then 'OK'
                          else 'UNKNOWN'
                      end as status) s
    );
end;
$$;

commit;

-- ---------------------------------------------------------------------------------------------
-- Попробовать (нужны деревья из limits-demo.sql)
-- ---------------------------------------------------------------------------------------------
--
-- Купить ОВДП ещё на 200 млн: общий лимит выдерживает, а «Гривня» — нет, не хватает 50 млн
--
--   select l.*
--     from json_to_recordset(csen.limit_deal_check('{}', '{"deal": {
--              "nominal": 200000000, "nominalCurrency": "UAH",
--              "attributes": {"dealType": "BUY", "securityType": "OVDP", "department": "MARKETS",
--                             "portfolio": "TRADING", "currency": "UAH", "daysToMaturity": 300}}}')->'limits')
--          as l ("treeName" text, "nodeName" text, "memberName" text, "limit" numeric, used numeric,
--                deal numeric, rest numeric, status text, reason text);
--
-- Уже сохранённая угода, весь ответ целиком
--
--   select jsonb_pretty(csen.limit_deal_check('{}', '{"dealId": "5"}')::jsonb);
