-- =============================================================================================
-- ЛІМІТИ: дерева лимитов, которые бизнес собирает сам (db/README.md, раздел 8).
--
-- Что здесь: таблицы, функции для экранов «Дерева лімітів» и «Параметри», стартовый набор
-- параметров. Примеры деревьев — отдельно, в limits-demo.sql. Расчёта загрузки здесь нет: он
-- придёт вместе с угодами и прочитает эти же таблицы.
--
-- Три правила, на которых всё держится:
--   1. Параметр — строка, а не колонка. По чему сужают лимит (портфель, валюта, строк…),
--      перечислено в limit_parameter; новый параметр не меняет ни таблиц, ни функций.
--   2. Структуру правят только в чернетці. Чернетку вводят в действие с даты, и дальше её узлы
--      и условия не меняются: нужна другая структура — делают новую редакцию. Поэтому видно, по
--      какой структуре лимит считался в любой прошлый день.
--   3. Суммы не перезаписывают: новая сумма — новая строка с датой начала, ошибочную отменяют
--      с причиной. История сумм — сама таблица.
--
-- Запускать после security-dictionaries.sql: часть параметров берёт значения из его справочников.
-- Ничего не заменяет: без OR REPLACE и в одной транзакции; если объект уже есть, не создаст ничего.
-- Право TPLimitWrite или TPLimitParameterWrite проверяет каждая функция записи.
-- =============================================================================================

begin;

-- ---------------------------------------------------------------------------------------------
-- 1. Параметри: по чему можно сузить лимит
-- ---------------------------------------------------------------------------------------------

create table csen.limit_parameter (
    id          bigint      generated always as identity primary key,
    -- Имя поля, под которым этот признак отдаёт угода: portfolio, daysToMaturity
    code        text        not null unique check (code ~ '^[a-z][A-Za-z0-9]{0,49}$'),
    name        text        not null,
    -- LIST — значения из перечня, RANGE — целое «від — до», TEXT — коды, которые вводят руками
    value_type  text        not null check (value_type in ('LIST', 'RANGE', 'TEXT')),
    -- Откуда значения у LIST: справочник портала (limit_dictionary_value); пусто — свой перечень
    -- в limit_parameter_value
    dictionary  text,
    -- Единица у RANGE: «дн.»
    unit        text,
    description text,
    sort_order  integer     not null default 0,
    is_active   boolean     not null default true,
    version     integer     not null default 1,
    changed_by  text,
    changed_at  timestamptz not null default now(),
    constraint limit_parameter_dictionary_chk check (dictionary is null or value_type = 'LIST')
);

-- Свой перечень значений параметра, у которого нет готового справочника: підрозділи, джерела угод
create table csen.limit_parameter_value (
    parameter_id bigint  not null references csen.limit_parameter,
    code         text    not null,
    name         text    not null,
    sort_order   integer not null default 0,
    is_active    boolean not null default true,
    primary key (parameter_id, code)
);

-- Справочники портала, из которых параметр может брать значения. Подключить ещё один — добавить
-- сюда одну ветку: в окне параметра он появится сам
create view csen.limit_dictionary_value as
    select 'security_type' as dictionary, 'Типи цінних паперів' as dictionary_name, code, name, is_active
      from csen.security_type
    union all
    select 'security_deal_type', 'Типи угод', code, name, is_active from csen.security_deal_type
    union all
    select 'security_portfolio', 'Портфелі', code, name, true from csen.security_portfolio
    union all
    select 'currency', 'Валюти', code, name, is_active from csen.currency
    union all
    select 'counterparty', 'Контрагенти', code, name, is_active from csen.counterparty;

-- Все значения параметров LIST, откуда бы они ни брались
create view csen.limit_parameter_option as
    select v.parameter_id, v.code, v.name, v.is_active, v.sort_order
      from csen.limit_parameter_value v
      join csen.limit_parameter p on p.id = v.parameter_id and p.dictionary is null
    union all
    select p.id, d.code, d.name, d.is_active, 0
      from csen.limit_parameter p
      join csen.limit_dictionary_value d on d.dictionary = p.dictionary;

-- ---------------------------------------------------------------------------------------------
-- 2. Дерева: редакція → вузли → умови і суми
-- ---------------------------------------------------------------------------------------------

-- Одна строка — одна редакция дерева. Редакции одного лимита узнают друг друга по коду
create table csen.limit_tree (
    id           bigint      generated always as identity primary key,
    code         text        not null check (code ~ '^[A-Z0-9_]{1,30}$'),
    name         text        not null,
    description  text,
    -- Валюта сумм дерева: в неё переводится загрузка
    currency     text        not null,
    -- Что суммировать: NOMINAL — номинал бумаг, DEAL_AMOUNT — сумму угоди
    measure      text        not null default 'NOMINAL' check (measure in ('NOMINAL', 'DEAL_AMOUNT')),
    -- По какому курсу: CURRENT — на дату расчёта, PURCHASE — на дату покупки бумаги
    rate_mode    text        not null default 'CURRENT' check (rate_mode in ('CURRENT', 'PURCHASE')),
    -- Пусто — чернетка. Введённая редакция действует, пока не начнётся следующая с тем же кодом
    valid_from   date,
    -- Последний день, если лимит закрыли без замены
    valid_to     date,
    created_by   text        not null,
    created_at   timestamptz not null default now(),
    activated_by text,
    activated_at timestamptz,
    -- Растёт при любой правке дерева, узлов и сумм: ввести в действие можно только то, что видел
    version      integer     not null default 1,
    changed_by   text,
    changed_at   timestamptz not null default now(),
    constraint limit_tree_activated_chk check ((valid_from is null) = (activated_at is null)),
    constraint limit_tree_period_chk check (valid_to is null or coalesce(valid_to >= valid_from, false))
);

-- Чернетка у лимита одна: двое не правят две разные копии
create unique index limit_tree_draft_uq on csen.limit_tree (code) where valid_from is null;

create table csen.limit_node (
    id               bigint      generated always as identity primary key,
    tree_id          bigint      not null references csen.limit_tree on delete cascade,
    -- Пусто — корень: общий лимит дерева
    parent_id        bigint,
    name             text        not null,
    sort_order       integer     not null default 0,
    -- Заполнен — сумма действует отдельно на каждое значение параметра: на каждого контрагента,
    -- на каждую страну, на каждый ISIN. Пусто — одна сумма на весь узел
    per_parameter_id bigint      references csen.limit_parameter,
    -- «Враховувати / не враховувати» в лимитах выше
    counts_in_parent boolean     not null default true,
    comment          text,
    version          integer     not null default 1,
    changed_by       text,
    changed_at       timestamptz not null default now(),
    unique (id, tree_id),
    -- Родитель — из того же дерева
    foreign key (parent_id, tree_id) references csen.limit_node (id, tree_id) on delete cascade
);

create unique index limit_node_root_uq on csen.limit_node (tree_id) where parent_id is null;
create index limit_node_tree_ix on csen.limit_node (tree_id);
create index limit_node_parent_ix on csen.limit_node (parent_id);

-- Условие узла: один параметр — одно условие. Условия узла и всех, кто выше, действуют вместе (И),
-- поэтому дочерний узел только сужает родителя
create table csen.limit_node_condition (
    node_id      bigint  not null references csen.limit_node on delete cascade,
    parameter_id bigint  not null references csen.limit_parameter,
    -- true — все значения, КРОМЕ перечисленных: «іноземна валюта» — это всё, кроме UAH
    is_excluded  boolean not null default false,
    -- LIST и TEXT: подходит любое из значений
    value_codes  text[],
    -- RANGE: границы включительно, пустая граница — без ограничения с этой стороны
    number_from  integer,
    number_to    integer,
    primary key (node_id, parameter_id),
    constraint limit_node_condition_value_chk check (
        case when value_codes is null
             then not is_excluded
                  and (number_from is not null or number_to is not null)
                  and coalesce(number_from <= number_to, true)
             else cardinality(value_codes) > 0 and number_from is null and number_to is null
        end)
);

create index limit_node_condition_parameter_ix on csen.limit_node_condition (parameter_id);

-- Суммы узла. Какая действует на дату — решает limit_amount_at
create table csen.limit_amount (
    id               bigint         generated always as identity primary key,
    node_id          bigint         not null references csen.limit_node on delete cascade,
    -- Индивидуальная сумма у узла «окремо на кожного»: код контрагента, ISIN. Пусто — общая
    member_code      text,
    -- Ноль — запрет: ничего нельзя
    amount           numeric(20, 2) not null check (amount >= 0),
    valid_from       date           not null,
    -- Пусто — основная сумма: действует до следующей. Заполнен — тимчасова: на период и важнее основной
    valid_to         date,
    -- Индивидуальную сумму можно не учитывать в лимитах выше
    counts_in_parent boolean        not null default true,
    -- Решение, по которому введена сумма: номер и дата
    basis            text           not null,
    created_by       text           not null,
    -- Время самой вставки, а не начала транзакции: по нему limit_tree_check узнаёт, что сумму
    -- поменяли после того, как с дерева сняли чернетку
    created_at       timestamptz    not null default clock_timestamp(),
    cancelled_by     text,
    cancelled_at     timestamptz,
    cancel_reason    text,
    constraint limit_amount_period_chk check (valid_to is null or valid_to >= valid_from),
    constraint limit_amount_cancel_chk check (
        (cancelled_at is null) = (cancelled_by is null) and (cancelled_at is null) = (cancel_reason is null))
);

create index limit_amount_node_ix on csen.limit_amount (node_id);

-- Стан редакции на сегодня. valid_to — фактический последний день: свой или накануне следующей
-- редакции. Из двух редакций с одной даты действует введённая позже
create view csen.limit_tree_state as
    select t.id,
           e.valid_to,
           case
               when t.valid_from is null then 'DRAFT'
               when e.valid_to < greatest(t.valid_from, current_date) then 'CLOSED'
               when t.valid_from > current_date then 'PLANNED'
               else 'ACTIVE'
           end as status,
           -- На какую дату показывать суммы: чернетку и действующую — на сегодня
           case
               when e.valid_to < current_date then greatest(e.valid_to, t.valid_from)
               else greatest(t.valid_from, current_date)
           end as on_date
      from csen.limit_tree t
     cross join lateral (
           select least(t.valid_to, min(n.valid_from) - 1) as valid_to
             from csen.limit_tree n
            where n.code = t.code
              and (n.valid_from, n.activated_at) > (t.valid_from, t.activated_at)
     ) e;

-- ---------------------------------------------------------------------------------------------
-- 3. Внутренние функции: портал их не вызывает
-- ---------------------------------------------------------------------------------------------

create function csen.limit_require(user_data jsonb, _permission text)
returns void
language plpgsql
stable
as $$
begin
    if not coalesce(user_data->'permissions', '[]'::jsonb) ? _permission then
        raise exception 'limits: % is required', _permission using hint = 'Немає права змінювати ліміти';
    end if;
end;
$$;

-- Дерево на правку структуры: строка блокируется, поэтому правки одного дерева идут по одной
create function csen.limit_tree_lock_draft(_tree_id bigint)
returns void
language plpgsql
as $$
declare
    _valid_from date;
begin
    select t.valid_from into _valid_from from csen.limit_tree t where t.id = _tree_id for update;

    if not found then
        raise exception 'limit_tree: not found' using hint = 'Дерево лімітів не знайдено';
    end if;

    if _valid_from is not null then
        raise exception 'limit_tree: not a draft'
            using hint = 'Дерево вже введено в дію, його структуру не змінюють. Створіть нову редакцію';
    end if;
end;
$$;

-- После любой правки дерева: новая версия и сигнал открытым экранам (db/README.md, раздел 7)
create function csen.limit_tree_touch(_tree_id bigint, user_data jsonb)
returns void
language plpgsql
as $$
begin
    update csen.limit_tree
       set version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = _tree_id;

    perform pg_notify('tp_events', jsonb_build_object('all', true, 'entity', 'limit_tree', 'entityId', _tree_id)::text);
end;
$$;

-- Сумма, которая действует на дату: общая (_member_code пуст) или индивидуальная.
-- Тимчасова важнее основной; из нескольких действует начавшаяся последней, а из начавшихся
-- в один день — введённая позже. Отменённая перестаёт действовать со дня отмены
create function csen.limit_amount_at(_node_id bigint, _member_code text, _on date)
returns setof csen.limit_amount
language sql
stable
as $$
    select a.*
      from csen.limit_amount a
     where a.node_id = _node_id
       and a.member_code is not distinct from _member_code
       and a.valid_from <= _on
       and (a.valid_to is null or a.valid_to >= _on)
       and (a.cancelled_at is null or a.cancelled_at::date > _on)
     order by (a.valid_to is not null) desc, a.valid_from desc, a.id desc
     limit 1;
$$;

-- Проверка дерева на дату: [{"level": "error" | "warning", "nodeId": 5, "message": "…"}].
-- С error дерево не вводят в действие, warning — подсказка: структура законная, но похожа на ошибку
create function csen.limit_tree_check(_tree_id bigint, _on date)
returns json
language sql
stable
as $$
    with recursive node as (
        select n.id, n.parent_id, n.name, n.per_parameter_id, array[n.sort_order, n.id]::bigint[] as path
          from csen.limit_node n
         where n.tree_id = _tree_id and n.parent_id is null
        union all
        select n.id, n.parent_id, n.name, n.per_parameter_id, p.path || array[n.sort_order, n.id]::bigint[]
          from csen.limit_node n
          join node p on p.id = n.parent_id
    ),
    -- Все, кто выше узла. counted — доходит ли сумма узла до этого предка
    above as (
        select n.id as node_id, n.parent_id as ancestor_id, 1 as distance, n.counts_in_parent as counted
          from csen.limit_node n
         where n.tree_id = _tree_id and n.parent_id is not null
        union all
        select a.node_id, n.parent_id, a.distance + 1, a.counted and n.counts_in_parent
          from above a
          join csen.limit_node n on n.id = a.ancestor_id and n.parent_id is not null
    ),
    -- Суммы, действующие на дату: общие и индивидуальные
    current_amount as (
        select a.node_id, a.member_code, a.amount, a.counts_in_parent
          from (select distinct x.node_id, x.member_code
                  from csen.limit_amount x
                  join csen.limit_node n on n.id = x.node_id and n.tree_id = _tree_id) m
         cross join lateral csen.limit_amount_at(m.node_id, m.member_code, _on) a
    ),
    -- Соседние диапазоны одного параметра. Сравнимы только узлы, у которых остальное одинаково:
    -- «гривня, 1–365» и «валюта, 1–730» друг другу не соседи
    range_neighbour as (
        select r.*,
               lag(r.node_id) over w as prev_id,
               lag(r.from_number) over w as prev_from,
               lag(r.to_number) over w as prev_to,
               max(r.to_number) over (w rows between unbounded preceding and 1 preceding) as covered_to
          from (select n.parent_id, n.id as node_id, k.parameter_id,
                       coalesce(k.number_from, -2147483648)::bigint as from_number,
                       coalesce(k.number_to, 2147483647)::bigint as to_number,
                       concat(n.per_parameter_id, '/', (
                           select string_agg(concat_ws(':', o.parameter_id, o.is_excluded, o.value_codes::text,
                                                       o.number_from, o.number_to), ';' order by o.parameter_id)
                             from csen.limit_node_condition o
                            where o.node_id = n.id and o.parameter_id <> k.parameter_id)) as others
                  from csen.limit_node n
                  join csen.limit_node_condition k on k.node_id = n.id and k.value_codes is null
                 where n.tree_id = _tree_id and n.parent_id is not null) r
        window w as (partition by r.parent_id, r.parameter_id, r.others order by r.from_number, r.to_number)
    ),
    issue as (
        select 'error' as level, n.id as node_id, n.path,
               format('На %s у дереві не діє жодна сума — воно нічого не обмежує', to_char(_on, 'DD.MM.YYYY')) as message
          from node n
         where n.parent_id is null and not exists (select 1 from current_amount)

        union all
        select 'error', n.id, n.path,
               format('«%s»: умова «%s» суперечить вузлу «%s» — сюди не потрапить жодна угода', n.name, p.name, up.name)
          from node n
          join above a on a.node_id = n.id
          join node up on up.id = a.ancestor_id
          join csen.limit_node_condition k on k.node_id = n.id
          join csen.limit_node_condition u on u.node_id = up.id and u.parameter_id = k.parameter_id
          join csen.limit_parameter p on p.id = k.parameter_id
         where case
                   when k.value_codes is null
                       then coalesce(k.number_from > u.number_to, false) or coalesce(k.number_to < u.number_from, false)
                   when not k.is_excluded and not u.is_excluded then not k.value_codes && u.value_codes
                   when not k.is_excluded and u.is_excluded then k.value_codes <@ u.value_codes
                   when k.is_excluded and not u.is_excluded then u.value_codes <@ k.value_codes
                   else false
               end

        union all
        select 'warning', n.id, n.path,
               case when n.parent_id is null
                    then format('«%s»: немає умов — у ліміт потраплять усі угоди', n.name)
                    else format('«%s»: немає умов — рахує те саме, що й вузол над ним', n.name)
               end
          from node n
         where n.per_parameter_id is null
           and not exists (select 1 from csen.limit_node_condition k where k.node_id = n.id)

        union all
        select 'warning', n.id, n.path,
               format(case when exists (select 1 from current_amount a where a.node_id = n.id)
                           then '«%s»: на %s є лише індивідуальні суми — решту вузол не обмежує'
                           else '«%s»: на %s немає суми — вузол нічого не обмежує'
                      end, n.name, to_char(_on, 'DD.MM.YYYY'))
          from node n
         where exists (select 1 from current_amount)
           and not exists (select 1 from csen.limit_node c where c.parent_id = n.id)
           and not exists (select 1 from current_amount a where a.node_id = n.id and a.member_code is null)

        union all
        select 'warning', n.id, n.path,
               format('«%s»: %s %s%s не потрапляє в жоден вузол', up.name, p.name,
                      case when r.from_number - r.covered_to = 2
                           then (r.covered_to + 1)::text
                           else format('%s–%s', r.covered_to + 1, r.from_number - 1)
                      end,
                      ' ' || p.unit)
          from range_neighbour r
          join node n on n.id = r.node_id
          join node up on up.id = r.parent_id
          join csen.limit_parameter p on p.id = r.parameter_id
         where r.from_number > r.covered_to + 1

        -- Вложенные диапазоны (до 31 дня внутри «до 92 днів») — законный накопительный лимит
        union all
        select 'warning', n.id, n.path,
               format('«%s» і «%s» перетинаються: %s %s–%s%s', prev.name, n.name, p.name,
                      r.from_number, r.prev_to, ' ' || p.unit)
          from range_neighbour r
          join node n on n.id = r.node_id
          join node prev on prev.id = r.prev_id
          join csen.limit_parameter p on p.id = r.parameter_id
         where r.prev_from < r.from_number and r.from_number <= r.prev_to and r.prev_to < r.to_number

        union all
        select 'warning', n.id, n.path,
               format('Сума «%s»%s більша за суму «%s», до якої входить', n.name,
                      ' для ' || coalesce(o.name, a.member_code), up.name)
          from current_amount a
          join node n on n.id = a.node_id
          join lateral (
               -- Ближайший вышестоящий узел с суммой, до которого загрузка доходит
               select x.ancestor_id, c.amount
                 from above x
                 join current_amount c on c.node_id = x.ancestor_id and c.member_code is null
                where x.node_id = a.node_id and x.counted
                order by x.distance
                limit 1) x on x.amount < a.amount
          join node up on up.id = x.ancestor_id
          left join csen.limit_parameter_option o on o.parameter_id = n.per_parameter_id and o.code = a.member_code
         where a.counts_in_parent

        union all
        select 'warning', n.id, n.path,
               format('«%s»: значення «%s» параметра «%s» деактивовано', n.name, o.name, p.name)
          from node n
          join csen.limit_node_condition k on k.node_id = n.id
          join csen.limit_parameter p on p.id = k.parameter_id
          join csen.limit_parameter_option o on o.parameter_id = p.id and o.code = any (k.value_codes) and not o.is_active

        -- Новая редакция копирует суммы один раз. Поменяли их потом в действующей — сюда изменение само
        -- не попадёт, и со сменой редакции вернулась бы старая сумма
        union all
        select 'warning', n.id, n.path,
               format('%s, %s змінили суми: %s. Звірте їх',
                      case when d.valid_from is null then 'Поки готували чернетку'
                           else 'Відколи цю редакцію запланували' end,
                      x.place, x.names)
          from node n
          join csen.limit_tree d on d.id = _tree_id and (d.valid_from is null or d.valid_from > current_date)
         cross join lateral (
               select string_agg(distinct format('«%s»', an.name), ', ') as names,
                      case when bool_or(s.status = 'ACTIVE') then 'у діючій редакції'
                           else 'у запланованій редакції' end as place
                 from csen.limit_tree t
                 join csen.limit_tree_state s on s.id = t.id and s.status in ('ACTIVE', 'PLANNED')
                 join csen.limit_node an on an.tree_id = t.id
                 join csen.limit_amount aa on aa.node_id = an.id
                where t.code = d.code
                  and t.id <> d.id
                  and greatest(aa.created_at, aa.cancelled_at) > coalesce(d.activated_at, d.created_at)) x
         where n.parent_id is null and x.names is not null
    )
    select coalesce(
               json_agg(json_build_object('level', i.level, 'nodeId', i.node_id, 'message', i.message)
                        order by i.level, i.path, i.message),
               '[]'::json)
      from issue i;
$$;

-- Копия узлов и условий; с _with_amounts — и сумм, которые ещё действуют или начнут действовать.
-- Кто и когда ввёл сумму, сохраняется: копия — та же сумма, а не новое решение
create function csen.limit_tree_copy(_source_id bigint, _target_id bigint, _with_amounts boolean, user_data jsonb)
returns void
language plpgsql
as $$
declare
    _node record;
    _new_id bigint;
    _ids jsonb := '{}';
begin
    -- Сверху вниз: к узлу всегда приходим, когда его родитель уже скопирован
    for _node in
        with recursive t as (
            select n.*, 0 as depth
              from csen.limit_node n
             where n.tree_id = _source_id and n.parent_id is null
            union all
            select n.*, t.depth + 1 from csen.limit_node n join t on t.id = n.parent_id
        )
        select * from t order by depth, id
    loop
        insert into csen.limit_node (
            tree_id, parent_id, name, sort_order, per_parameter_id, counts_in_parent, comment, changed_by)
        values (
            _target_id, (_ids->>(_node.parent_id::text))::bigint, _node.name, _node.sort_order,
            _node.per_parameter_id, _node.counts_in_parent, _node.comment, user_data->>'name')
        returning id into _new_id;

        _ids := _ids || jsonb_build_object(_node.id::text, _new_id);

        insert into csen.limit_node_condition (node_id, parameter_id, is_excluded, value_codes, number_from, number_to)
        select _new_id, k.parameter_id, k.is_excluded, k.value_codes, k.number_from, k.number_to
          from csen.limit_node_condition k
         where k.node_id = _node.id;

        if _with_amounts then
            insert into csen.limit_amount (
                node_id, member_code, amount, valid_from, valid_to, counts_in_parent, basis, created_by, created_at)
            select _new_id, a.member_code, a.amount, a.valid_from, a.valid_to, a.counts_in_parent, a.basis,
                   a.created_by, a.created_at
              from csen.limit_amount a
             where a.node_id = _node.id
               and a.cancelled_at is null
               and coalesce(a.valid_to >= current_date, true)
               -- Из уже начавшихся основных нужна только последняя
               and not exists (
                   select 1
                     from csen.limit_amount b
                    where a.valid_to is null and b.valid_to is null
                      and b.node_id = a.node_id
                      and b.member_code is not distinct from a.member_code
                      and b.cancelled_at is null
                      and b.valid_from <= current_date
                      and (b.valid_from, b.id) > (a.valid_from, a.id))
             order by a.id;
        end if;
    end loop;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Параметри: экран «Параметри» и окно узла
-- ---------------------------------------------------------------------------------------------

-- {} — действующие, для окна узла; {"includeInactive": true} — все, для экрана «Параметри».
-- values — все значения вместе с неактивными: старое условие могло остаться с таким значением
create function csen.limit_parameter_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(
               json_agg(json_build_object(
                   'id', p.id,
                   'code', p.code,
                   'name', p.name,
                   'valueType', p.value_type,
                   'dictionary', p.dictionary,
                   'dictionaryName', (select min(d.dictionary_name) from csen.limit_dictionary_value d where d.dictionary = p.dictionary),
                   'unit', p.unit,
                   'description', p.description,
                   'isUsed', exists (select 1 from csen.limit_node_condition k where k.parameter_id = p.id)
                             or exists (select 1 from csen.limit_node n where n.per_parameter_id = p.id),
                   'values', (select coalesce(json_agg(json_build_object('code', o.code, 'name', o.name, 'isActive', o.is_active)
                                                       order by o.sort_order, o.name), '[]'::json)
                                from csen.limit_parameter_option o
                               where o.parameter_id = p.id),
                   'isActive', p.is_active,
                   'version', p.version)
               order by p.sort_order, p.id),
               '[]'::json)
      from csen.limit_parameter p
     where p.is_active or coalesce((request->>'includeInactive')::boolean, false);
$$;

-- Справочники, которые можно подключить к параметру: [{"code": "currency", "name": "Валюти"}]
create function csen.limit_dictionary_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(json_agg(json_build_object('code', d.dictionary, 'name', d.dictionary_name) order by d.dictionary_name), '[]'::json)
      from (select distinct dictionary, dictionary_name from csen.limit_dictionary_value) d;
$$;

-- Свои значения параметра: добавить новые, поправить названия и «діє». Удаления нет — на значение
-- могут ссылаться условия, поэтому ненужное деактивируют
create function csen.limit_parameter_save_values(_parameter_id bigint, _values jsonb)
returns void
language sql
as $$
    insert into csen.limit_parameter_value (parameter_id, code, name, sort_order, is_active)
    select _parameter_id, trim(v.item->>'code'), trim(v.item->>'name'), v.position,
           coalesce((v.item->>'isActive')::boolean, true)
      from jsonb_array_elements(coalesce(nullif(_values, 'null'::jsonb), '[]'::jsonb)) with ordinality v (item, position)
      join csen.limit_parameter p on p.id = _parameter_id and p.value_type = 'LIST' and p.dictionary is null
        on conflict (parameter_id, code) do update
       set name = excluded.name, sort_order = excluded.sort_order, is_active = excluded.is_active;
$$;

-- {"code": "issuerCountry", "name": "Країна емітента", "valueType": "LIST", "dictionary": null,
--  "unit": null, "description": null, "values": [{"code": "UA", "name": "Україна", "isActive": true}]}
create function csen.limit_parameter_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitParameterWrite');

    insert into csen.limit_parameter (code, name, value_type, dictionary, unit, description, sort_order, changed_by)
    values (trim(request->>'code'),
            trim(request->>'name'),
            request->>'valueType',
            nullif(trim(request->>'dictionary'), ''),
            nullif(trim(request->>'unit'), ''),
            nullif(trim(request->>'description'), ''),
            (select coalesce(max(sort_order), 0) + 10 from csen.limit_parameter),
            user_data->>'name')
        on conflict (code) do nothing
    returning id into _id;

    if _id is null then
        raise exception 'limit_parameter_create: duplicate code'
            using hint = format('Параметр з кодом «%s» вже є', trim(request->>'code'));
    end if;

    perform csen.limit_parameter_save_values(_id, request->'values');

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Код не меняется никогда, а вид и источник значений — пока параметр не попал ни в одно дерево:
-- иначе условия узлов остались бы со значениями, которых у параметра больше нет
create function csen.limit_parameter_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id         bigint := (request->>'id')::bigint;
    _dictionary text := nullif(trim(request->>'dictionary'), '');
    _parameter  csen.limit_parameter;
begin
    perform csen.limit_require(user_data, 'TPLimitParameterWrite');

    select * into _parameter from csen.limit_parameter where id = _id for update;

    if not found or (request->>'version' is not null and _parameter.version <> (request->>'version')::integer) then
        raise exception 'limit_parameter_update: stale version'
            using hint = 'Запис змінено іншим користувачем, оновіть сторінку';
    end if;

    if (_parameter.value_type, _parameter.dictionary) is distinct from (request->>'valueType', _dictionary)
       and (exists (select 1 from csen.limit_node_condition where parameter_id = _id)
            or exists (select 1 from csen.limit_node where per_parameter_id = _id)) then
        raise exception 'limit_parameter_update: in use'
            using hint = 'Параметр уже є в деревах лімітів: його вид і джерело значень змінити не можна';
    end if;

    update csen.limit_parameter
       set name = trim(request->>'name'),
           value_type = request->>'valueType',
           dictionary = _dictionary,
           unit = nullif(trim(request->>'unit'), ''),
           description = nullif(trim(request->>'description'), ''),
           version = version + 1, changed_by = user_data->>'name', changed_at = now()
     where id = _id;

    perform csen.limit_parameter_save_values(_id, request->'values');

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Неактивный параметр не предлагают для новых условий, а в деревьях, где он уже есть, он работает
create function csen.limit_parameter_set_active(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
begin
    perform csen.limit_require(user_data, 'TPLimitParameterWrite');

    update csen.limit_parameter
       set is_active = (request->>'isActive')::boolean, version = version + 1,
           changed_by = user_data->>'name', changed_at = now()
     where id = (request->>'id')::bigint;

    if not found then
        raise exception 'limit_parameter_set_active: not found' using hint = 'Параметр не знайдено';
    end if;

    return json_build_object('res', json_build_object('result', 1, 'id', (request->>'id')::bigint));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 5. Дерева
-- ---------------------------------------------------------------------------------------------

-- {} — чернетки, действующие и запланированные; {"includeClosed": true} — и прошлые редакции.
-- amount — общий лимит: сумма корня
create function csen.limit_tree_list(user_data jsonb, request jsonb)
returns json
language sql
stable
as $$
    select coalesce(json_agg(row_to_json(r) order by r.name, r.code, r."validFrom" desc nulls first, r.id desc), '[]'::json)
      from (
        select t.id,
               t.code,
               t.name,
               t.currency,
               coalesce(c.minor_units, 2) as "currencyMinorUnits",
               s.status,
               t.valid_from as "validFrom",
               s.valid_to as "validTo",
               a.amount,
               (select count(*) from csen.limit_node n where n.tree_id = t.id) as "nodeCount",
               t.changed_by as "changedBy",
               t.changed_at as "changedAt"
          from csen.limit_tree t
          join csen.limit_tree_state s on s.id = t.id
          join csen.limit_node root on root.tree_id = t.id and root.parent_id is null
          left join csen.currency c on c.code = t.currency
          left join lateral csen.limit_amount_at(root.id, null, s.on_date) a on true
         where s.status <> 'CLOSED' or coalesce((request->>'includeClosed')::boolean, false)
      ) r;
$$;

-- Дерево целиком: {"id": 1, "onDate": "2027-02-01"}. onDate — на какую дату показать суммы и
-- проверку; пусто — на сегодня, у запланированной редакции — на день начала.
-- Узлы — плоским списком с parentId; названия значений лежат рядом с кодами
create function csen.limit_tree_item(user_data jsonb, request jsonb)
returns json
language plpgsql
stable
as $$
declare
    _id     bigint := (request->>'id')::bigint;
    _on     date;
    _result json;
begin
    select coalesce((request->>'onDate')::date, s.on_date) into _on from csen.limit_tree_state s where s.id = _id;

    if not found then
        raise exception 'limit_tree_item: not found' using hint = 'Дерево лімітів не знайдено';
    end if;

    select json_build_object(
               'id', t.id,
               'code', t.code,
               'name', t.name,
               'description', t.description,
               'currency', t.currency,
               'currencyMinorUnits', coalesce(c.minor_units, 2),
               'measure', t.measure,
               'rateMode', t.rate_mode,
               'status', s.status,
               'validFrom', t.valid_from,
               'validTo', s.valid_to,
               'onDate', _on,
               -- Все редакции этого лимита, и эта тоже: чернетка, затем от новых к старым
               'editions', (
                   select json_agg(json_build_object('id', e.id, 'status', es.status, 'validFrom', e.valid_from, 'validTo', es.valid_to)
                                   order by e.valid_from desc nulls first, e.activated_at desc)
                     from csen.limit_tree e
                     join csen.limit_tree_state es on es.id = e.id
                    where e.code = t.code),
               'createdBy', t.created_by,
               'createdAt', t.created_at,
               'activatedBy', t.activated_by,
               'activatedAt', t.activated_at,
               'changedBy', t.changed_by,
               'changedAt', t.changed_at,
               'version', t.version,
               'nodes', (
                   select json_agg(json_build_object(
                              'id', n.id,
                              'parentId', n.parent_id,
                              'name', n.name,
                              'perParameterId', n.per_parameter_id,
                              'perParameterName', pp.name,
                              'countsInParent', n.counts_in_parent,
                              'comment', n.comment,
                              'version', n.version,
                              'amount', cur.amount,
                              'amountValidTo', cur.valid_to,
                              'conditions', (
                                  select coalesce(json_agg(json_build_object(
                                             'parameterId', p.id,
                                             'parameterName', p.name,
                                             'valueType', p.value_type,
                                             'unit', p.unit,
                                             'isExcluded', k.is_excluded,
                                             'values', (select coalesce(json_agg(json_build_object('code', v.code, 'name', coalesce(o.name, v.code))
                                                                                 order by v.position), '[]'::json)
                                                          from unnest(k.value_codes) with ordinality v (code, position)
                                                          left join csen.limit_parameter_option o on o.parameter_id = p.id and o.code = v.code),
                                             'numberFrom', k.number_from,
                                             'numberTo', k.number_to)
                                         order by p.sort_order, p.id), '[]'::json)
                                    from csen.limit_node_condition k
                                    join csen.limit_parameter p on p.id = k.parameter_id
                                   where k.node_id = n.id),
                              'amounts', (
                                  select coalesce(json_agg(json_build_object(
                                             'id', a.id,
                                             'memberCode', a.member_code,
                                             'memberName', coalesce(o.name, a.member_code),
                                             'amount', a.amount,
                                             'validFrom', a.valid_from,
                                             'validTo', a.valid_to,
                                             'countsInParent', a.counts_in_parent,
                                             'basis', a.basis,
                                             'createdBy', a.created_by,
                                             'createdAt', a.created_at,
                                             'cancelledBy', a.cancelled_by,
                                             'cancelledAt', a.cancelled_at,
                                             'cancelReason', a.cancel_reason,
                                             -- CURRENT — действует, PLANNED — ещё не началась, WAITING — её сейчас
                                             -- перекрывает тимчасова, PAST — закончилась или заменена
                                             'state', case
                                                 when a.cancelled_at::date <= _on then 'CANCELLED'
                                                 when a.valid_from > _on then 'PLANNED'
                                                 when a.id = (select x.id from csen.limit_amount_at(a.node_id, a.member_code, _on) x) then 'CURRENT'
                                                 when a.valid_to >= _on then 'WAITING'
                                                 when a.valid_to is null and not exists (
                                                      select 1
                                                        from csen.limit_amount b
                                                       where b.node_id = a.node_id
                                                         and b.member_code is not distinct from a.member_code
                                                         and b.valid_to is null
                                                         and b.valid_from <= _on
                                                         and coalesce(b.cancelled_at::date > _on, true)
                                                         and (b.valid_from, b.id) > (a.valid_from, a.id)) then 'WAITING'
                                                 else 'PAST'
                                             end)
                                         order by a.member_code nulls first, a.valid_from desc, a.id desc), '[]'::json)
                                    from csen.limit_amount a
                                    left join csen.limit_parameter_option o on o.parameter_id = n.per_parameter_id and o.code = a.member_code
                                   where a.node_id = n.id))
                          order by n.sort_order, n.id)
                     from csen.limit_node n
                     left join csen.limit_parameter pp on pp.id = n.per_parameter_id
                     left join lateral csen.limit_amount_at(n.id, null, _on) cur on true
                    where n.tree_id = t.id),
               'issues', case
                   -- В другие дни действует не эта редакция: проверять в них нечего
                   when _on < t.valid_from or _on > s.valid_to then (
                       select json_agg(json_build_object(
                                  'level', 'warning',
                                  'nodeId', n.id,
                                  'message', format('На %s ця редакція не діє', to_char(_on, 'DD.MM.YYYY'))))
                         from csen.limit_node n
                        where n.tree_id = t.id and n.parent_id is null)
                   when s.status = 'CLOSED' then '[]'::json
                   else csen.limit_tree_check(t.id, _on)
               end)
      into _result
      from csen.limit_tree t
      join csen.limit_tree_state s on s.id = t.id
      left join csen.currency c on c.code = t.currency
     where t.id = _id;

    return _result;
end;
$$;

-- Новое дерево — сразу чернетка с корнем. copyFromId — взять узлы и условия другого дерева (без
-- сумм: у другого лимита они свои).
--   {"code": "OVDP", "name": "ОВДП", "description": null, "currency": "UAH", "measure": "NOMINAL",
--    "rateMode": "CURRENT", "copyFromId": null}
create function csen.limit_tree_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id        bigint;
    _code      text := upper(trim(request->>'code'));
    _source_id bigint := (request->>'copyFromId')::bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');

    if not exists (select 1 from csen.currency where code = request->>'currency' and is_active) then
        raise exception 'limit_tree_create: currency' using hint = 'Валюту не знайдено серед діючих';
    end if;

    -- Код — это сам лимит. Второе дерево с тем же кодом — это его новая редакция, а не новый лимит
    if not exists (select 1 from csen.limit_tree where code = _code) then
        insert into csen.limit_tree (code, name, description, currency, measure, rate_mode, created_by, changed_by)
        values (_code, trim(request->>'name'), nullif(trim(request->>'description'), ''), request->>'currency',
                request->>'measure', request->>'rateMode', user_data->>'name', user_data->>'name')
            on conflict (code) where valid_from is null do nothing
        returning id into _id;
    end if;

    if _id is null then
        raise exception 'limit_tree_create: duplicate code'
            using hint = format('Дерево з кодом «%s» вже є. Щоб змінити його структуру, створіть у ньому нову редакцію', _code);
    end if;

    if _source_id is null then
        insert into csen.limit_node (tree_id, name, changed_by) values (_id, 'Загальний ліміт', user_data->>'name');
    elsif exists (select 1 from csen.limit_tree where id = _source_id) then
        perform csen.limit_tree_copy(_source_id, _id, false, user_data);
    else
        raise exception 'limit_tree_create: source' using hint = 'Дерево, з якого копіюють структуру, не знайдено';
    end if;

    perform csen.limit_tree_touch(_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Правка чернетки: название и то, как считать. Код не меняется
create function csen.limit_tree_update(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform csen.limit_tree_lock_draft(_id);

    if not exists (select 1 from csen.currency where code = request->>'currency' and is_active) then
        raise exception 'limit_tree_update: currency' using hint = 'Валюту не знайдено серед діючих';
    end if;

    update csen.limit_tree
       set name = trim(request->>'name'),
           description = nullif(trim(request->>'description'), ''),
           currency = request->>'currency',
           measure = request->>'measure',
           rate_mode = request->>'rateMode'
     where id = _id and version = (request->>'version')::integer;

    if not found then
        raise exception 'limit_tree_update: stale version'
            using hint = 'Дерево змінив інший користувач, оновіть сторінку';
    end if;

    perform csen.limit_tree_touch(_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Новая редакция: чернетка с теми же узлами, условиями и суммами. Чернетка у лимита одна — если
-- она уже есть, возвращается она.  {"id": 1}  →  {"res": {"result": 1, "id": 7, "isNew": true}}
create function csen.limit_tree_revise(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _source csen.limit_tree;
    _id     bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');

    -- Блокировка — чтобы суммы не менялись, пока снимается копия
    select * into _source from csen.limit_tree where id = (request->>'id')::bigint for update;
    if not found then
        raise exception 'limit_tree_revise: not found' using hint = 'Дерево лімітів не знайдено';
    end if;

    insert into csen.limit_tree (code, name, description, currency, measure, rate_mode, created_by, changed_by)
    values (_source.code, _source.name, _source.description, _source.currency, _source.measure, _source.rate_mode,
            user_data->>'name', user_data->>'name')
        on conflict (code) where valid_from is null do nothing
    returning id into _id;

    if _id is null then
        select id into _id from csen.limit_tree where code = _source.code and valid_from is null;
        return json_build_object('res', json_build_object('result', 1, 'id', _id, 'isNew', false));
    end if;

    perform csen.limit_tree_copy(_source.id, _id, true, user_data);
    perform csen.limit_tree_touch(_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id, 'isNew', true));
end;
$$;

-- Ввод в действие. version — та, что видел пользователь: если чернетку успели поправить, её
-- сначала надо посмотреть.  {"id": 7, "validFrom": "2027-02-01", "version": 12}
create function csen.limit_tree_activate(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id    bigint := (request->>'id')::bigint;
    _from  date := (request->>'validFrom')::date;
    _error text;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform csen.limit_tree_lock_draft(_id);

    if _from is null or _from < current_date then
        raise exception 'limit_tree_activate: date' using hint = 'Дерево вводять в дію з сьогоднішньої дати або пізніше';
    end if;

    if not exists (select 1 from csen.limit_tree where id = _id and version = (request->>'version')::integer) then
        raise exception 'limit_tree_activate: stale version'
            using hint = 'Чернетку змінив інший користувач. Перегляньте її ще раз';
    end if;

    select i->>'message' into _error
      from json_array_elements(csen.limit_tree_check(_id, _from)) i
     where i->>'level' = 'error'
     limit 1;

    if found then
        raise exception 'limit_tree_activate: check failed' using hint = _error;
    end if;

    update csen.limit_tree
       set valid_from = _from, activated_by = user_data->>'name', activated_at = clock_timestamp()
     where id = _id;

    perform csen.limit_tree_touch(_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Вернуть в чернетки редакцию, которая ещё не начала действовать
create function csen.limit_tree_recall(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');

    if exists (select 1
                 from csen.limit_tree t
                 join csen.limit_tree d on d.code = t.code and d.valid_from is null
                where t.id = _id) then
        raise exception 'limit_tree_recall: draft exists' using hint = 'У цього ліміту вже є чернетка: спершу видаліть її';
    end if;

    update csen.limit_tree
       set valid_from = null, valid_to = null, activated_by = null, activated_at = null
     where id = _id and valid_from > current_date;

    if not found then
        raise exception 'limit_tree_recall: already started'
            using hint = 'Повернути в чернетку можна лише редакцію, яка ще не почала діяти';
    end if;

    perform csen.limit_tree_touch(_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Закрыть лимит без замены: {"id": 1, "validTo": "2027-01-31"} — последний день действия
create function csen.limit_tree_close(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
    _to date := (request->>'validTo')::date;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform 1 from csen.limit_tree where id = _id for update;

    if not exists (select 1 from csen.limit_tree_state where id = _id and status = 'ACTIVE') then
        raise exception 'limit_tree_close: not active' using hint = 'Припинити можна лише дерево, яке діє';
    end if;

    if _to is null or _to < current_date then
        raise exception 'limit_tree_close: date' using hint = 'Останній день дії — сьогодні або пізніше';
    end if;

    update csen.limit_tree set valid_to = _to where id = _id;
    perform csen.limit_tree_touch(_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Удаляется только чернетка: введённая редакция остаётся навсегда — по ней считали лимит
create function csen.limit_tree_delete(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id bigint := (request->>'id')::bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform csen.limit_tree_lock_draft(_id);
    perform csen.limit_tree_touch(_id, user_data);

    delete from csen.limit_tree where id = _id;

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 6. Вузли і умови: только в чернетке
-- ---------------------------------------------------------------------------------------------

-- Условие узла после проверки: {"parameterId": 5, "isExcluded": false, "values": ["UAH"],
-- "numberFrom": null, "numberTo": null}
create function csen.limit_node_add_condition(_node_id bigint, _condition jsonb)
returns void
language plpgsql
as $$
declare
    _parameter csen.limit_parameter;
    _codes     text[];
    _unknown   text;
begin
    select * into _parameter from csen.limit_parameter where id = (_condition->>'parameterId')::bigint;
    if not found then
        raise exception 'limit_node_save: parameter' using hint = 'Параметр умови не знайдено';
    end if;

    if exists (select 1 from csen.limit_node_condition where node_id = _node_id and parameter_id = _parameter.id) then
        raise exception 'limit_node_save: duplicate parameter'
            using hint = format('Параметр «%s» задано двічі: об''єднайте значення в одну умову', _parameter.name);
    end if;

    if _parameter.value_type = 'RANGE' then
        if _condition->>'numberFrom' is null and _condition->>'numberTo' is null then
            raise exception 'limit_node_save: empty range' using hint = format('«%s»: вкажіть «від» або «до»', _parameter.name);
        end if;

        if (_condition->>'numberFrom')::integer > (_condition->>'numberTo')::integer then
            raise exception 'limit_node_save: range' using hint = format('«%s»: «від» більше за «до»', _parameter.name);
        end if;

        insert into csen.limit_node_condition (node_id, parameter_id, number_from, number_to)
        values (_node_id, _parameter.id, (_condition->>'numberFrom')::integer, (_condition->>'numberTo')::integer);
        return;
    end if;

    -- Порядок значений — как выбрал пользователь, повторы убираются
    select array_agg(v.code order by v.position) into _codes
      from (select trim(c.code) as code, min(c.position) as position
              from jsonb_array_elements_text(coalesce(nullif(_condition->'values', 'null'::jsonb), '[]'::jsonb))
                   with ordinality c (code, position)
             where trim(c.code) <> ''
             group by trim(c.code)) v;

    if _codes is null then
        raise exception 'limit_node_save: no values' using hint = format('«%s»: оберіть хоча б одне значення', _parameter.name);
    end if;

    if _parameter.value_type = 'LIST' then
        select c into _unknown
          from unnest(_codes) c
         where not exists (select 1 from csen.limit_parameter_option o where o.parameter_id = _parameter.id and o.code = c)
         limit 1;

        if found then
            raise exception 'limit_node_save: unknown value'
                using hint = format('У параметра «%s» немає значення «%s»', _parameter.name, _unknown);
        end if;
    end if;

    insert into csen.limit_node_condition (node_id, parameter_id, is_excluded, value_codes)
    values (_node_id, _parameter.id, coalesce((_condition->>'isExcluded')::boolean, false), _codes);
end;
$$;

-- Новый узел (id пуст) или правка. Условия приходят целиком и заменяют прежние.
--   {"id": null, "treeId": 7, "parentId": 20, "name": "Гривня", "perParameterId": null,
--    "countsInParent": true, "comment": null, "conditions": [{…}], "version": null}
create function csen.limit_node_save(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id        bigint := (request->>'id')::bigint;
    _tree_id   bigint := (request->>'treeId')::bigint;
    _parent_id bigint := (request->>'parentId')::bigint;
    _per_id    bigint := (request->>'perParameterId')::bigint;
    _old       csen.limit_node;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform csen.limit_tree_lock_draft(_tree_id);

    if _per_id is not null
       and not exists (select 1 from csen.limit_parameter where id = _per_id and value_type in ('LIST', 'TEXT')) then
        raise exception 'limit_node_save: per parameter'
            using hint = '«Окремо на кожного» можна лише за параметром зі значеннями, а не з діапазоном';
    end if;

    if _id is not null then
        select * into _old from csen.limit_node where id = _id and tree_id = _tree_id;

        if not found or _old.version is distinct from (request->>'version')::integer then
            raise exception 'limit_node_save: stale version'
                using hint = 'Вузол змінив інший користувач, оновіть сторінку';
        end if;

        -- Корень остаётся корнем, а у остальных без parentId остаётся прежний родитель
        _parent_id := case when _old.parent_id is null then null else coalesce(_parent_id, _old.parent_id) end;

        if _old.per_parameter_id is distinct from _per_id
           and exists (select 1 from csen.limit_amount where node_id = _id and member_code is not null) then
            raise exception 'limit_node_save: member amounts'
                using hint = 'У вузла є індивідуальні суми. Видаліть їх, перш ніж міняти «окремо на кожного»';
        end if;
    end if;

    if _old.id is null or _old.parent_id is not null then
        if not exists (select 1 from csen.limit_node where id = _parent_id and tree_id = _tree_id) then
            raise exception 'limit_node_save: parent' using hint = 'Вузол, до якого входить ліміт, не знайдено';
        end if;

        -- Под собственного потомка узел не переносят: ветка оторвалась бы от дерева
        if exists (with recursive below as (
                       select _id as id
                       union all
                       select n.id from csen.limit_node n join below b on n.parent_id = b.id
                   )
                   select 1 from below where id = _parent_id) then
            raise exception 'limit_node_save: cycle' using hint = 'Вузол не можна перенести всередину самого себе';
        end if;
    end if;

    if _id is null then
        insert into csen.limit_node (
            tree_id, parent_id, name, sort_order, per_parameter_id, counts_in_parent, comment, changed_by)
        values (
            _tree_id, _parent_id, trim(request->>'name'),
            (select coalesce(max(sort_order), 0) + 1 from csen.limit_node where parent_id = _parent_id),
            _per_id, coalesce((request->>'countsInParent')::boolean, true),
            nullif(trim(request->>'comment'), ''), user_data->>'name')
        returning id into _id;
    else
        update csen.limit_node
           set name = trim(request->>'name'),
               parent_id = _parent_id,
               -- На новом месте — последним
               sort_order = case
                   when _parent_id is distinct from _old.parent_id
                       then (select coalesce(max(sort_order), 0) + 1 from csen.limit_node where parent_id = _parent_id)
                   else sort_order
               end,
               per_parameter_id = _per_id,
               counts_in_parent = coalesce((request->>'countsInParent')::boolean, true),
               comment = nullif(trim(request->>'comment'), ''),
               version = version + 1, changed_by = user_data->>'name', changed_at = now()
         where id = _id;

        delete from csen.limit_node_condition where node_id = _id;
    end if;

    perform csen.limit_node_add_condition(_id, c)
       from jsonb_array_elements(coalesce(nullif(request->'conditions', 'null'::jsonb), '[]'::jsonb)) c;

    perform csen.limit_tree_touch(_tree_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Порядок среди соседей: {"id": 21, "treeId": 7, "up": true}
create function csen.limit_node_move(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id      bigint := (request->>'id')::bigint;
    _tree_id bigint := (request->>'treeId')::bigint;
    _step    integer := case when (request->>'up')::boolean then -1 else 1 end;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform csen.limit_tree_lock_draft(_tree_id);

    -- Соседи нумеруются заново; у крайнего узла менять нечего — порядок остаётся прежним
    with sibling as (
        select n.id, row_number() over (order by n.sort_order, n.id) as position
          from csen.limit_node n
         where n.tree_id = _tree_id
           and n.parent_id = (select parent_id from csen.limit_node where id = _id and tree_id = _tree_id)
    ), moved as (
        select position, position + _step as target from sibling where id = _id
    )
    update csen.limit_node n
       set sort_order = case
               when s.position = m.position and m.target between 1 and (select count(*) from sibling) then m.target
               when s.position = m.target then m.position
               else s.position
           end
      from sibling s, moved m
     where n.id = s.id;

    perform csen.limit_tree_touch(_tree_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Узел удаляется вместе со всеми, кто под ним: {"id": 21, "treeId": 7}
create function csen.limit_node_delete(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id      bigint := (request->>'id')::bigint;
    _tree_id bigint := (request->>'treeId')::bigint;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform csen.limit_tree_lock_draft(_tree_id);

    delete from csen.limit_node where id = _id and tree_id = _tree_id and parent_id is not null;

    if not found then
        raise exception 'limit_node_delete: not found'
            using hint = 'Вузол не знайдено. Загальний ліміт видалити не можна — лише дерево цілком';
    end if;

    perform csen.limit_tree_touch(_tree_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 7. Суми: и в чернетке, и в действующем дереве
-- ---------------------------------------------------------------------------------------------

-- Новая сумма. Прежняя не трогается: она просто перестаёт быть последней.
--   {"treeId": 7, "nodeId": 21, "memberCode": null, "amount": 500000000, "validFrom": "2027-02-01",
--    "validTo": null, "countsInParent": true, "basis": "Рішення № 1 від 25.01.2027"}
create function csen.limit_amount_create(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id      bigint;
    _tree_id bigint := (request->>'treeId')::bigint;
    _member  text := nullif(trim(request->>'memberCode'), '');
    _from    date := (request->>'validFrom')::date;
    _to      date := (request->>'validTo')::date;
    _status  text;
    _node    csen.limit_node;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform 1 from csen.limit_tree where id = _tree_id for update;

    select * into _node from csen.limit_node where id = (request->>'nodeId')::bigint and tree_id = _tree_id;
    if not found then
        raise exception 'limit_amount_create: node' using hint = 'Вузол не знайдено, оновіть сторінку';
    end if;

    select status into _status from csen.limit_tree_state where id = _tree_id;
    if _status = 'CLOSED' then
        raise exception 'limit_amount_create: closed' using hint = 'Ця редакція вже не діє, суми в ній не змінюють';
    end if;

    -- Задним числом лимит не меняют: по нему уже считали
    if _status <> 'DRAFT' and _from < current_date then
        raise exception 'limit_amount_create: past date' using hint = 'У діючому дереві сума починає діяти з сьогодні або пізніше';
    end if;

    if _to < _from then
        raise exception 'limit_amount_create: period' using hint = 'Кінець періоду раніше за початок';
    end if;

    if _member is not null then
        if _node.per_parameter_id is null then
            raise exception 'limit_amount_create: member'
                using hint = 'Індивідуальна сума буває лише у вузла «окремо на кожного»';
        end if;

        if exists (select 1 from csen.limit_parameter where id = _node.per_parameter_id and value_type = 'LIST')
           and not exists (select 1 from csen.limit_parameter_option where parameter_id = _node.per_parameter_id and code = _member) then
            raise exception 'limit_amount_create: member value' using hint = format('Значення «%s» немає в переліку', _member);
        end if;
    end if;

    insert into csen.limit_amount (node_id, member_code, amount, valid_from, valid_to, counts_in_parent, basis, created_by)
    values (_node.id, _member, (request->>'amount')::numeric, _from, _to,
            -- «Не враховувати» — только у индивидуальной; у всего узла для этого свой флаг
            _member is null or coalesce((request->>'countsInParent')::boolean, true),
            trim(request->>'basis'), user_data->>'name')
    returning id into _id;

    perform csen.limit_tree_touch(_tree_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- Отмена суммы. В чернетке она просто удаляется, а в действующем дереве остаётся в истории
-- с причиной, и лимит возвращается к прежней сумме.  {"treeId": 7, "id": 30, "reason": "…"}
create function csen.limit_amount_cancel(user_data jsonb, request jsonb)
returns json
language plpgsql
as $$
declare
    _id      bigint := (request->>'id')::bigint;
    _tree_id bigint := (request->>'treeId')::bigint;
    _reason  text := nullif(trim(request->>'reason'), '');
    _status  text;
begin
    perform csen.limit_require(user_data, 'TPLimitWrite');
    perform 1 from csen.limit_tree where id = _tree_id for update;

    select status into _status from csen.limit_tree_state where id = _tree_id;

    if _status = 'DRAFT' then
        delete from csen.limit_amount a
         using csen.limit_node n
         where a.id = _id and n.id = a.node_id and n.tree_id = _tree_id;
    elsif _status in ('ACTIVE', 'PLANNED') then
        if _reason is null then
            raise exception 'limit_amount_cancel: reason' using hint = 'Вкажіть причину скасування';
        end if;

        update csen.limit_amount a
           set cancelled_by = user_data->>'name', cancelled_at = clock_timestamp(), cancel_reason = _reason
          from csen.limit_node n
         where a.id = _id and n.id = a.node_id and n.tree_id = _tree_id
           and a.cancelled_at is null
           and coalesce(a.valid_to >= current_date, true);
    else
        raise exception 'limit_amount_cancel: closed' using hint = 'Ця редакція вже не діє, суми в ній не змінюють';
    end if;

    if not found then
        raise exception 'limit_amount_cancel: not found' using hint = 'Сума вже скасована або її період закінчився';
    end if;

    perform csen.limit_tree_touch(_tree_id, user_data);

    return json_build_object('res', json_build_object('result', 1, 'id', _id));
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 8. Стартовый набор параметров. Дальше его ведут на экране «Параметри»
-- ---------------------------------------------------------------------------------------------

insert into csen.limit_parameter (sort_order, code, name, value_type, dictionary, unit, description) values
    ( 10, 'dealType',          'Тип угоди',           'LIST',  'security_deal_type', null,  'Купівля, продаж, РЕПО, погашення'),
    ( 20, 'dealSource',        'Джерело угоди',       'LIST',  null,                 null,  'Звідки прийшла угода'),
    ( 30, 'securityType',      'Вид цінного паперу',  'LIST',  'security_type',      null,  null),
    ( 40, 'department',        'Підрозділ',           'LIST',  null,                 null,  'Чия угода'),
    ( 50, 'portfolio',         'Портфель',            'LIST',  'security_portfolio', null,  null),
    ( 60, 'currency',          'Валюта номіналу',     'LIST',  'currency',           null,  '«Іноземна валюта» — це умова «усі, крім UAH»'),
    ( 70, 'daysToMaturity',    'Строк до погашення',  'RANGE', null,                 'дн.', 'Днів від дати розрахунку до погашення: папір сам переходить у коротший строк'),
    ( 80, 'counterpartyGroup', 'Група контрагента',   'LIST',  null,                 null,  null),
    ( 90, 'counterparty',      'Контрагент',          'LIST',  'counterparty',       null,  null),
    (100, 'issuerCountry',     'Країна емітента',     'LIST',  null,                 null,  null),
    (110, 'isin',              'ISIN',                'TEXT',  null,                 null,  'Папери ведуть в іншій системі, тому коди вводять вручну');

insert into csen.limit_parameter_value (parameter_id, sort_order, code, name)
select p.id, v.sort_order, v.code, v.name
  from (values
        ('dealSource',        1, 'DEALER',     'Дилерська угода'),
        ('dealSource',        2, 'BROKER',     'Брокерська заявка'),
        ('dealSource',        3, 'MOBILE',     'Мобільний застосунок'),
        ('department',        1, 'MARKETS',    'Ринки капіталів'),
        ('department',        2, 'ALM',        'ALM'),
        ('counterpartyGroup', 1, 'BANK',       'Банк'),
        ('counterpartyGroup', 2, 'LEGAL',      'Юридична особа (не банк)'),
        ('counterpartyGroup', 3, 'INDIVIDUAL', 'Фізична особа'),
        ('issuerCountry',     1, 'UA',         'Україна'),
        ('issuerCountry',     2, 'US',         'США'),
        ('issuerCountry',     3, 'GB',         'Велика Британія'),
        ('issuerCountry',     4, 'DE',         'Німеччина'),
        ('issuerCountry',     5, 'FR',         'Франція'),
        ('issuerCountry',     6, 'IT',         'Італія'),
        ('issuerCountry',     7, 'CA',         'Канада'),
        ('issuerCountry',     8, 'JP',         'Японія')
       ) v (parameter, sort_order, code, name)
  join csen.limit_parameter p on p.code = v.parameter;

commit;
