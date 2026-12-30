import { addDays, formatDate, toDate, toIsoDate } from '@shared/utils/date-utils';
import {
  LimitAmount,
  LimitAmountState,
  LimitCondition,
  LimitEdition,
  LimitMeasure,
  LimitNode,
  LimitParameter,
  LimitRateMode,
  LimitTree,
  LimitTreeStatus,
  LimitValueType,
} from './limits.model';

// --- Подписи --------------------------------------------------------------------------------------

export const TREE_STATUS: Readonly<Record<LimitTreeStatus, string>> = {
  DRAFT: 'Чернетка',
  PLANNED: 'Запланована',
  ACTIVE: 'Діє',
  CLOSED: 'Закрита',
};

export const MEASURE: Readonly<Record<LimitMeasure, string>> = {
  NOMINAL: 'Номінал паперів',
  DEAL_AMOUNT: 'Сума угоди',
};

export const RATE_MODE: Readonly<Record<LimitRateMode, string>> = {
  CURRENT: 'Поточний курс',
  PURCHASE: 'Курс на дату купівлі',
};

export const VALUE_TYPE: Readonly<Record<LimitValueType, string>> = {
  LIST: 'Перелік значень',
  RANGE: 'Числовий діапазон',
  TEXT: 'Довільні коди',
};

export const AMOUNT_STATE: Readonly<Record<LimitAmountState, string>> = {
  CURRENT: 'Діє',
  WAITING: 'Перекрита тимчасовою',
  PLANNED: 'Запланована',
  PAST: 'Минула',
  CANCELLED: 'Скасована',
};

/** Подпись → пункты выпадающего списка. */
export function optionsOf<T extends string>(
  labels: Readonly<Record<T, string>>,
): { code: T; name: string }[] {
  return (Object.keys(labels) as T[]).map(code => ({ code, name: labels[code] }));
}

/**
 * Период: «з 01.02.2027», «01.02.2027 – 28.02.2027»; у чернетки дат нет. Редакцию, которую заменили
 * другой с той же даты, база отдаёт с концом раньше начала: ни одного полного дня она не действовала.
 */
export function periodText(from: string | null, to: string | null): string {
  if (!from) {
    return '';
  }
  if (to && to < from) {
    return `${formatDate(from)}, замінена того ж дня`;
  }
  return to ? `${formatDate(from)} – ${formatDate(to)}` : `з ${formatDate(from)}`;
}

/** Редакция в списке редакций: «Чернетка», «Діє · з 01.02.2027». */
export function editionText(edition: LimitEdition): string {
  const period = periodText(edition.validFrom, edition.validTo);
  return period ? `${TREE_STATUS[edition.status]} · ${period}` : TREE_STATUS[edition.status];
}

/** Редакции, в которые изменение суммы само не попадёт: чернетка и те, что начнутся позже этой. */
export function laterEditions(tree: LimitTree): LimitEdition[] {
  return tree.status === 'DRAFT'
    ? []
    : tree.editions.filter(
        edition =>
          edition.status === 'DRAFT' ||
          (edition.status === 'PLANNED' && edition.validFrom! > tree.validFrom!),
      );
}

/**
 * Что станет с остальными редакциями, если ввести чернетку в действие с этого дня. Редакция действует,
 * пока не началась следующая; из двух с одной даты — та, которую ввели позже (limit_tree_state).
 */
export function activationNotes(editions: readonly LimitEdition[], validFrom: string): string[] {
  const live = editions
    .filter(edition => edition.status === 'ACTIVE' || edition.status === 'PLANNED')
    .sort((a, b) => a.validFrom!.localeCompare(b.validFrom!));
  const previous = live.filter(edition => edition.validFrom! <= validFrom).at(-1);
  const next = live.find(edition => edition.validFrom! > validFrom);
  const eve = addDays(toDate(validFrom)!, -1);
  const notes: string[] = [];

  if (previous?.validFrom === validFrom) {
    notes.push(
      previous.status === 'ACTIVE'
        ? 'Вона одразу замінить редакцію, яка діє зараз.'
        : 'Вона замінить редакцію, заплановану на цей самий день.',
    );
  } else if (previous && (!previous.validTo || previous.validTo >= validFrom)) {
    const name =
      previous.status === 'ACTIVE'
        ? 'Редакція, яка діє зараз,'
        : `Редакція, запланована з ${formatDate(previous.validFrom)},`;
    notes.push(`${name} діятиме по ${formatDate(eve)} включно.`);
  } else if (previous && previous.validTo! < toIsoDate(eve)!) {
    const gapFrom = addDays(toDate(previous.validTo)!, 1);
    notes.push(`Ліміт закінчиться раніше: з ${formatDate(gapFrom)} по ${formatDate(eve)} його не буде.`);
  }
  if (next) {
    notes.push(`З ${formatDate(next.validFrom)} її замінить уже запланована редакція.`);
  }
  return notes;
}

/** Условие без названия параметра: «UAH, USD», «усі, крім UAH», «1–365 дн.», «від 731 дн.». */
export function conditionValueText(condition: LimitCondition): string {
  if (condition.valueType === 'RANGE') {
    return rangeText(condition.numberFrom, condition.numberTo, condition.unit);
  }
  const names = condition.values.map(value => value.name).join(', ');
  return condition.isExcluded ? `усі, крім ${names}` : names;
}

export function conditionText(condition: LimitCondition): string {
  return `${condition.parameterName}: ${conditionValueText(condition)}`;
}

function rangeText(from: number | null, to: number | null, unit: string | null): string {
  const suffix = unit ? ` ${unit}` : '';
  if (from != null && to != null) {
    return `${from === to ? from : `${from}–${to}`}${suffix}`;
  }
  return from != null ? `від ${from}${suffix}` : `до ${to}${suffix}`;
}

// --- Дерево -----------------------------------------------------------------------------------------

/** Узел вместе с дочерними — то, что рисует mat-tree. */
export interface LimitTreeNode extends LimitNode {
  level: number;
  children: LimitTreeNode[];
}

/** Из плоского списка — дерево. Соседи остаются в том порядке, в котором их отдала база. */
export function buildTree(nodes: readonly LimitNode[]): LimitTreeNode[] {
  const byParent = new Map<number | null, LimitNode[]>();
  for (const node of nodes) {
    byParent.set(node.parentId, [...(byParent.get(node.parentId) ?? []), node]);
  }
  const childrenOf = (parentId: number | null, level: number): LimitTreeNode[] =>
    (byParent.get(parentId) ?? []).map(node => ({
      ...node,
      level,
      children: childrenOf(node.id, level + 1),
    }));
  return childrenOf(null, 0);
}

/**
 * Узлы сверху вниз — для списка «Входить до». Ветка exceptId пропускается: внутрь самого себя узел
 * не перенести.
 */
export function flattenTree(tree: readonly LimitTreeNode[], exceptId?: number): LimitTreeNode[] {
  return tree
    .filter(node => node.id !== exceptId)
    .flatMap(node => [node, ...flattenTree(node.children, exceptId)]);
}

/** Все, кто выше узла: от ближайшего к корню. */
export function ancestorsOf(nodes: readonly LimitNode[], node: LimitNode): LimitNode[] {
  const parent = nodes.find(item => item.id === node.parentId);
  return parent ? [parent, ...ancestorsOf(nodes, parent)] : [];
}

/** Дерево показано за прошлый день. Такие суммы только смотрят: задним числом лимит не меняют. */
export function isPastDay(tree: LimitTree): boolean {
  return tree.onDate < toIsoDate(new Date())!;
}

/** Сумма, которую ещё можно отменить: действует, ждёт или только начнётся. */
export function isLiveAmount(amount: LimitAmount): boolean {
  return amount.state === 'CURRENT' || amount.state === 'WAITING' || amount.state === 'PLANNED';
}

// --- Параметри ---------------------------------------------------------------------------------------

/** «Окремо на кожного» бывает только у параметра со значениями: на каждый «день» суммы нет. */
export function canBePerMember(parameter: LimitParameter): boolean {
  return parameter.valueType !== 'RANGE';
}

/**
 * Коды из текста, который ввели или вставили из таблицы: через запятую, пробел или с новой
 * строки. Регистр приводится к верхнему, повторы убираются.
 */
export function parseCodes(text: string): string[] {
  return [
    ...new Set(
      text
        .toUpperCase()
        .split(/[\s,;]+/)
        .filter(code => code),
    ),
  ];
}
