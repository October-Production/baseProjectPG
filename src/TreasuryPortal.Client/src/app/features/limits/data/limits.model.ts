import {
  CodeName,
  Deactivatable,
  DictionaryDraft,
  DictionaryEntry,
} from '@core/dictionaries/dictionary.model';

/**
 * Модели блока «Ліміти». Имена полей — ключи JSON из функций csen.limit_* (db/README.md, раздел 8),
 * черновики (*Draft) — тела POST, их двойники на сервере лежат в DbCore/Models/Limits.
 */

/** Сущность в событиях сервера: дерево, его узлы и суммы меняются под одним именем. */
export const LIMIT_TREE_ENTITY = 'limit_tree';

/** Чернетка → запланована (дата ещё не наступила) → діє → закрита. Стан считает база. */
export type LimitTreeStatus = 'DRAFT' | 'PLANNED' | 'ACTIVE' | 'CLOSED';

/** Что суммировать: номинал бумаг или сумму угоди. */
export type LimitMeasure = 'NOMINAL' | 'DEAL_AMOUNT';

/** По какому курсу переводить в валюту дерева: на дату расчёта или на дату покупки бумаги. */
export type LimitRateMode = 'CURRENT' | 'PURCHASE';

/** Вид параметра: значения из перечня, целое «від — до», коды, которые вводят руками. */
export type LimitValueType = 'LIST' | 'RANGE' | 'TEXT';

/** WAITING — сумма в силе, но сейчас её перекрывает тимчасова. */
export type LimitAmountState = 'CURRENT' | 'WAITING' | 'PLANNED' | 'PAST' | 'CANCELLED';

// --- Дерева ---------------------------------------------------------------------------------------

/** Строка списка деревьев: одна редакция. */
export interface LimitTreeSummary {
  id: number;
  code: string;
  name: string;
  currency: string;
  currencyMinorUnits: number;
  status: LimitTreeStatus;
  validFrom: string | null;
  validTo: string | null;
  /** Общий лимит: сумма корня. */
  amount: number | null;
  nodeCount: number;
  changedBy: string | null;
  changedAt: string;
}

/** Дерево целиком: одна редакция с узлами, суммами и замечаниями проверки. */
export interface LimitTree {
  id: number;
  /** Код лимита: общий у всех его редакций. */
  code: string;
  name: string;
  description: string | null;
  currency: string;
  currencyMinorUnits: number;
  measure: LimitMeasure;
  rateMode: LimitRateMode;
  status: LimitTreeStatus;
  validFrom: string | null;
  validTo: string | null;
  /** На какой день показаны суммы и сделана проверка. */
  onDate: string;
  editions: LimitEdition[];
  createdBy: string;
  createdAt: string;
  activatedBy: string | null;
  activatedAt: string | null;
  changedBy: string | null;
  changedAt: string;
  version: number;
  /** Плоский список: родитель — parentId, соседи уже в нужном порядке. */
  nodes: LimitNode[];
  issues: LimitIssue[];
}

export interface LimitEdition {
  id: number;
  status: LimitTreeStatus;
  validFrom: string | null;
  validTo: string | null;
}

export interface LimitNode {
  id: number;
  /** null — корень: общий лимит дерева. */
  parentId: number | null;
  name: string;
  /** Заполнен — сумма действует отдельно на каждое значение этого параметра. */
  perParameterId: number | null;
  perParameterName: string | null;
  /** Учитывается ли узел в лимитах выше. */
  countsInParent: boolean;
  comment: string | null;
  version: number;
  /** Сумма, действующая на onDate дерева; у узла «окремо на кожного» — общая. */
  amount: number | null;
  /** Заполнен — эта сумма тимчасова и действует по этот день. */
  amountValidTo: string | null;
  conditions: LimitCondition[];
  /** Все суммы узла, в том числе прошлые и отменённые. */
  amounts: LimitAmount[];
}

/** Условие узла: у LIST и TEXT заполнены values, у RANGE — границы. */
export interface LimitCondition {
  parameterId: number;
  parameterName: string;
  valueType: LimitValueType;
  unit: string | null;
  /** true — подходят все значения, кроме перечисленных. */
  isExcluded: boolean;
  values: CodeName[];
  numberFrom: number | null;
  numberTo: number | null;
}

export interface LimitAmount {
  id: number;
  /** Индивидуальная сумма: для какого контрагента, ISIN… Пусто — общая. */
  memberCode: string | null;
  memberName: string | null;
  amount: number;
  validFrom: string;
  /** Пусто — основная сумма, заполнен — тимчасова. */
  validTo: string | null;
  countsInParent: boolean;
  basis: string;
  createdBy: string;
  createdAt: string;
  cancelledBy: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  state: LimitAmountState;
}

/** Замечание проверки: с error дерево не ввести в действие, warning — подсказка. */
export interface LimitIssue {
  level: 'error' | 'warning';
  nodeId: number;
  message: string;
}

/** Списки для окон блока одним запросом: GET api/limits/trees/lookups. */
export interface LimitLookups {
  /** Вместе с неактивными: старое условие могло остаться с таким параметром. */
  parameters: LimitParameter[];
  currencies: CodeName[];
}

// --- Черновики на сохранение ------------------------------------------------------------------------

export interface LimitTreeDraft {
  /** У существующего дерева не меняется. */
  code: string;
  name: string;
  description: string | null;
  currency: string;
  measure: LimitMeasure;
  rateMode: LimitRateMode;
  /** Только у нового дерева: откуда взять узлы и условия. */
  copyFromId: number | null;
  version: number | null;
}

export interface LimitNodeDraft {
  parentId: number | null;
  name: string;
  perParameterId: number | null;
  countsInParent: boolean;
  comment: string | null;
  conditions: LimitConditionDraft[];
  version: number | null;
}

export interface LimitConditionDraft {
  parameterId: number;
  isExcluded: boolean;
  values: string[] | null;
  numberFrom: number | null;
  numberTo: number | null;
}

/** Суммы не правят: новая — новая запись, ошибочную отменяют. Поэтому версии здесь нет. */
export interface LimitAmountDraft {
  nodeId: number;
  memberCode: string | null;
  amount: number;
  /** yyyy-MM-dd */
  validFrom: string;
  validTo: string | null;
  countsInParent: boolean;
  basis: string;
}

// --- Параметри ----------------------------------------------------------------------------------------

/** По какому признаку угоди можно сузить лимит. Деактивируемый справочник. */
export interface LimitParameter extends DictionaryEntry, Deactivatable {
  /** Имя поля угоди: portfolio, daysToMaturity. */
  code: string;
  name: string;
  valueType: LimitValueType;
  /** Справочник портала, откуда берутся значения; null — свой перечень. */
  dictionary: string | null;
  dictionaryName: string | null;
  unit: string | null;
  description: string | null;
  /** Уже есть в деревьях: вид и источник значений менять нельзя. */
  isUsed: boolean;
  /** Значения, откуда бы они ни брались, вместе с неактивными. */
  values: LimitParameterValue[];
}

export interface LimitParameterValue extends CodeName {
  isActive: boolean;
}

export interface LimitParameterDraft extends DictionaryDraft {
  /** У существующего параметра не меняется. */
  code: string;
  name: string;
  valueType: LimitValueType;
  dictionary: string | null;
  unit: string | null;
  description: string | null;
  /** Только у своего перечня; у остальных — пустой список. */
  values: LimitParameterValue[];
}
