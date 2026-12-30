-- =============================================================================================
-- ДЛЯ МАКЕТА: три примера деревьев лимитов — посмотреть экраны и увидеть, как разные лимиты
-- ложатся на одни и те же таблицы. Названия условные, суммы вымышленные.
--
--   GOV_BONDS     діє        уровни: підрозділ → портфель → валюта → строк
--   REVERSE_REPO  діє        сумма «на кожного» контрагента, индивидуальные и тимчасова суммы
--   FOREIGN_BONDS чернетка   одни и те же бумаги в двух разрезах: на країну и на ISIN
--
-- Запускать после limits.sql и security-dictionaries.sql. Деревья создаются теми же функциями,
-- что и на экране, поэтому скрипт заодно показывает их запросы.
-- =============================================================================================

begin;

-- Умова узла коротко: {"currency": ["UAH"]} — одно из; {"currency": {"except": ["UAH"]}} — кроме;
-- {"daysToMaturity": {"from": 1, "to": 365}} — диапазон
create function pg_temp.conditions(_where jsonb) returns jsonb
language sql
as $$
    select coalesce(jsonb_agg(jsonb_build_object(
               'parameterId', p.id,
               'isExcluded', coalesce(w.value ? 'except', false) and jsonb_typeof(w.value) = 'object',
               'values', case when jsonb_typeof(w.value) = 'array' then w.value else w.value->'except' end,
               'numberFrom', case when jsonb_typeof(w.value) = 'object' then w.value->'from' end,
               'numberTo', case when jsonb_typeof(w.value) = 'object' then w.value->'to' end)), '[]')
      from jsonb_each(coalesce(_where, '{}')) w
      join csen.limit_parameter p on p.code = w.key;
$$;

create function pg_temp.amount(_user jsonb, _tree bigint, _node bigint, _amount jsonb) returns void
language sql
as $$
    select csen.limit_amount_create(_user, jsonb_build_object(
        'treeId', _tree, 'nodeId', _node,
        'memberCode', _amount->'member',
        'amount', _amount->'amount',
        'validFrom', current_date,
        'validTo', current_date + (_amount->>'days')::integer,
        'countsInParent', _amount->'counts',
        'basis', coalesce(_amount->>'basis', 'Демонстраційне рішення № 1')));
$$;

-- Узел со всеми, кто под ним. У корня узел уже есть — его создала limit_tree_create
create function pg_temp.node(_user jsonb, _tree bigint, _parent bigint, _node jsonb) returns void
language plpgsql
as $$
declare
    _root csen.limit_node;
    _id   bigint;
begin
    if _parent is null then
        select * into _root from csen.limit_node where tree_id = _tree and parent_id is null;
    end if;

    _id := csen.limit_node_save(_user, jsonb_build_object(
        'id', _root.id, 'version', _root.version, 'treeId', _tree, 'parentId', _parent,
        'name', _node->'name',
        'perParameterId', (select id from csen.limit_parameter where code = _node->>'per'),
        'comment', _node->'comment',
        'conditions', pg_temp.conditions(_node->'where'))) #>> '{res,id}';

    if _node ? 'amount' then
        perform pg_temp.amount(_user, _tree, _id, jsonb_build_object('amount', _node->'amount'));
    end if;

    perform pg_temp.amount(_user, _tree, _id, a) from jsonb_array_elements(coalesce(_node->'amounts', '[]')) a;
    perform pg_temp.node(_user, _tree, _id, c) from jsonb_array_elements(coalesce(_node->'children', '[]')) c;
end;
$$;

create function pg_temp.tree(_tree jsonb, _activate boolean) returns void
language plpgsql
as $$
declare
    _user jsonb := '{"name": "Демо", "permissions": ["TPLimitWrite"]}';
    _id   bigint;
begin
    _id := csen.limit_tree_create(_user, _tree - 'root') #>> '{res,id}';
    perform pg_temp.node(_user, _id, null, _tree->'root');

    if _activate then
        perform csen.limit_tree_activate(_user, jsonb_build_object(
            'id', _id, 'validFrom', current_date,
            'version', (select version from csen.limit_tree where id = _id)));
    end if;
end;
$$;

select pg_temp.tree('{
  "code": "GOV_BONDS", "name": "Державні облігації", "currency": "UAH", "measure": "NOMINAL", "rateMode": "CURRENT",
  "description": "Скільки державних облігацій банк може тримати у власних портфелях",
  "root": {
    "name": "Загальний ліміт банку", "amount": 10000000000, "where": {"securityType": ["OVDP", "OVDP_FX"]},
    "children": [
      {"name": "Ринки капіталів", "amount": 4000000000, "where": {"department": ["MARKETS"]}, "children": [
        {"name": "Торговий портфель", "amount": 2500000000, "where": {"portfolio": ["TRADING"]}, "children": [
          {"name": "Гривня", "amount": 2000000000, "where": {"currency": ["UAH"]}, "children": [
            {"name": "До 1 року",        "amount": 1500000000, "where": {"daysToMaturity": {"from": 0, "to": 365}}},
            {"name": "Від 1 до 2 років", "amount": 800000000,  "where": {"daysToMaturity": {"from": 366, "to": 730}}},
            {"name": "Понад 2 роки",     "amount": 300000000,  "where": {"daysToMaturity": {"from": 731}}}
          ]},
          {"name": "Іноземна валюта", "amount": 700000000, "where": {"currency": {"except": ["UAH"]}}, "children": [
            {"name": "До 1 року",    "amount": 500000000, "where": {"daysToMaturity": {"from": 0, "to": 365}}},
            {"name": "Понад 1 рік",  "amount": 200000000, "where": {"daysToMaturity": {"from": 366}}}
          ]}
        ]},
        {"name": "Портфель ліквідності", "amount": 1500000000, "where": {"portfolio": ["LIQUIDITY"]}}
      ]},
      {"name": "ALM", "amount": 7000000000, "where": {"department": ["ALM"]}, "children": [
        {"name": "До погашення", "amount": 6000000000, "where": {"portfolio": ["HTM"]}}
      ]}
    ]
  }}', true);

select pg_temp.tree('{
  "code": "REVERSE_REPO", "name": "Зворотне РЕПО", "currency": "UAH", "measure": "NOMINAL", "rateMode": "CURRENT",
  "description": "Загальний ліміт і ліміти на одного контрагента",
  "root": {
    "name": "Загальний ліміт", "amount": 3000000000, "where": {"dealType": ["RREPO"], "dealSource": ["DEALER"]},
    "children": [
      {"name": "Банки", "amount": 2000000000, "where": {"counterpartyGroup": ["BANK"]}, "children": [
        {"name": "На один банк", "per": "counterparty", "amount": 500000000, "amounts": [
          {"member": "FIRSTBANK", "amount": 800000000, "basis": "Демонстраційне рішення № 2"},
          {"member": "FIRSTBANK", "amount": 950000000, "days": 14, "basis": "Демонстраційне рішення № 3, тимчасово"}
        ]}
      ]},
      {"name": "Юридичні особи (не банки)", "amount": 600000000, "where": {"counterpartyGroup": ["LEGAL"]}, "children": [
        {"name": "На одну юридичну особу", "per": "counterparty", "amount": 100000000, "amounts": [
          {"member": "EXAMPLESEC", "amount": 250000000, "counts": false, "basis": "Демонстраційне рішення № 4"}
        ]}
      ]},
      {"name": "Фізичні особи", "amount": 100000000, "where": {"counterpartyGroup": ["INDIVIDUAL"]}, "children": [
        {"name": "На одну фізичну особу", "per": "counterparty", "amount": 10000000}
      ]}
    ]
  }}', true);

select pg_temp.tree('{
  "code": "FOREIGN_BONDS", "name": "Облігації інших держав", "currency": "USD", "measure": "NOMINAL", "rateMode": "PURCHASE",
  "description": "Приклад чернетки: одні й ті самі папери обмежені і за країною, і за випуском",
  "root": {
    "name": "Загальний ліміт", "amount": 200000000, "where": {"issuerCountry": {"except": ["UA"]}},
    "children": [
      {"name": "На одну країну", "per": "issuerCountry", "amount": 50000000, "amounts": [
        {"member": "US", "amount": 100000000, "basis": "Демонстраційне рішення № 5"}
      ]},
      {"name": "На один випуск", "per": "isin", "amount": 20000000, "comment": "Діє одночасно з лімітом на країну"}
    ]
  }}', false);

commit;
