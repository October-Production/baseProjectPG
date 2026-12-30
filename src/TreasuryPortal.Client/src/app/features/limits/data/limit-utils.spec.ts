import { condition, freezeToday, node, tree } from '../testing/limit-testing';
import {
  activationNotes,
  ancestorsOf,
  buildTree,
  conditionValueText,
  editionText,
  flattenTree,
  isPastDay,
  laterEditions,
  parseCodes,
  periodText,
} from './limit-utils';
import { LimitEdition } from './limits.model';

describe('periodText', () => {
  it('у чернетки дат нет, у действующей — начало, у закрытой — обе даты', () => {
    expect(periodText(null, null)).toBe('');
    expect(periodText('2027-02-01', null)).toBe('з 01.02.2027');
    expect(periodText('2027-02-01', '2027-02-28')).toBe('01.02.2027 – 28.02.2027');
  });

  it('редакцию заменили в день её начала — вместо «29.12 – 28.12» сказано словами', () => {
    expect(periodText('2026-12-29', '2026-12-28')).toBe('29.12.2026, замінена того ж дня');
  });
});

describe('editionText', () => {
  it('стан и период; у чернетки — только стан', () => {
    expect(editionText(edition({ status: 'ACTIVE', validFrom: '2027-02-01' }))).toBe('Діє · з 01.02.2027');
    expect(editionText(edition({ status: 'DRAFT' }))).toBe('Чернетка');
  });
});

describe('laterEditions', () => {
  const editions = [
    edition({ id: 4, status: 'DRAFT' }),
    edition({ id: 3, status: 'PLANNED', validFrom: '2027-03-01' }),
    edition({ id: 2, status: 'ACTIVE', validFrom: '2027-01-01', validTo: '2027-02-28' }),
    edition({ id: 1, status: 'CLOSED', validFrom: '2026-01-01', validTo: '2026-12-31' }),
  ];

  it('из действующей — чернетка и запланированная позже: туда сумма сама не попадёт', () => {
    const later = laterEditions(tree({ id: 2, status: 'ACTIVE', validFrom: '2027-01-01', editions }));
    expect(later.map(item => item.id)).toEqual([4, 3]);
  });

  it('запланированная себе не «позже», а из чернетки напоминать не о чем', () => {
    const planned = tree({ id: 3, status: 'PLANNED', validFrom: '2027-03-01', editions });
    expect(laterEditions(planned).map(item => item.id)).toEqual([4]);
    expect(laterEditions(tree({ id: 4, editions }))).toEqual([]);
  });
});

describe('activationNotes', () => {
  const active = edition({ id: 1, status: 'ACTIVE', validFrom: '2027-01-01' });

  it('действующая доживает до кануна новой', () => {
    expect(activationNotes([active], '2027-02-01')).toEqual([
      'Редакція, яка діє зараз, діятиме по 31.01.2027 включно.',
    ]);
  });

  it('та же дата — замена сразу', () => {
    expect(activationNotes([active], '2027-01-01')).toEqual([
      'Вона одразу замінить редакцію, яка діє зараз.',
    ]);
    const planned = edition({ id: 2, status: 'PLANNED', validFrom: '2027-03-01' });
    expect(activationNotes([planned], '2027-03-01')).toEqual([
      'Вона замінить редакцію, заплановану на цей самий день.',
    ]);
  });

  it('новая встаёт между действующей и запланированной — сказано про обе', () => {
    const planned = edition({ id: 2, status: 'PLANNED', validFrom: '2027-03-01' });
    const current = { ...active, validTo: '2027-02-28' };
    expect(activationNotes([planned, current], '2027-02-01')).toEqual([
      'Редакція, яка діє зараз, діятиме по 31.01.2027 включно.',
      'З 01.03.2027 її замінить уже запланована редакція.',
    ]);
  });

  it('новая — после запланированной: заканчивается запланированная', () => {
    const planned = edition({ id: 2, status: 'PLANNED', validFrom: '2027-03-01' });
    expect(activationNotes([planned, { ...active, validTo: '2027-02-28' }], '2027-04-01')).toEqual([
      'Редакція, запланована з 01.03.2027, діятиме по 31.03.2027 включно.',
    ]);
  });

  it('старую закрывают раньше, чем начнётся новая, — предупреждает о днях без лимита', () => {
    const closing = { ...active, validTo: '2027-01-05' };
    expect(activationNotes([closing], '2027-01-10')).toEqual([
      'Ліміт закінчиться раніше: з 06.01.2027 по 09.01.2027 його не буде.',
    ]);
    // Встык — дней без лимита нет, сказать нечего
    expect(activationNotes([closing], '2027-01-06')).toEqual([]);
  });

  it('первая редакция лимита никого не заменяет; прошлые редакции не в счёт', () => {
    const closed = edition({ status: 'CLOSED', validFrom: '2026-01-01', validTo: '2026-06-30' });
    expect(activationNotes([edition({ status: 'DRAFT' }), closed], '2027-01-10')).toEqual([]);
  });
});

describe('conditionValueText', () => {
  const values = [
    { code: 'UAH', name: 'Гривня' },
    { code: 'USD', name: 'Долар' },
  ];

  it('перечень значений и «усі, крім»', () => {
    expect(conditionValueText(condition({ values }))).toBe('Гривня, Долар');
    expect(conditionValueText(condition({ values: [values[0]], isExcluded: true }))).toBe('усі, крім Гривня');
  });

  it('диапазон: обе границы, одна или одно число', () => {
    const range = (numberFrom: number | null, numberTo: number | null, unit: string | null = 'дн.') =>
      conditionValueText(condition({ valueType: 'RANGE', unit, numberFrom, numberTo }));
    expect(range(1, 365)).toBe('1–365 дн.');
    expect(range(731, null)).toBe('від 731 дн.');
    expect(range(null, 0)).toBe('до 0 дн.');
    expect(range(7, 7, null)).toBe('7');
  });
});

describe('дерево узлов', () => {
  const nodes = tree().nodes;

  it('buildTree собирает плоский список, соседи остаются в порядке базы', () => {
    const [root] = buildTree([nodes[0], nodes[2], nodes[1], nodes[3]]);
    expect(root.children.map(child => child.id)).toEqual([3, 2]);
    expect(root.children[1].children.map(child => [child.id, child.level])).toEqual([[4, 2]]);
  });

  it('flattenTree идёт сверху вниз и пропускает ветку узла: внутрь себя его не перенести', () => {
    expect(flattenTree(buildTree(nodes)).map(item => item.id)).toEqual([1, 2, 4, 3]);
    expect(flattenTree(buildTree(nodes), 2).map(item => item.id)).toEqual([1, 3]);
  });

  it('ancestorsOf — от ближайшего к корню', () => {
    expect(ancestorsOf(nodes, node({ id: 4, parentId: 2 })).map(item => item.id)).toEqual([2, 1]);
    expect(ancestorsOf(nodes, nodes[0])).toEqual([]);
  });
});

describe('isPastDay', () => {
  beforeEach(freezeToday);
  afterEach(() => vi.useRealTimers());

  it('вчера — прошлый день, сегодня — нет', () => {
    expect(isPastDay(tree({ onDate: '2027-01-14' }))).toBe(true);
    expect(isPastDay(tree({ onDate: '2027-01-15' }))).toBe(false);
  });
});

describe('parseCodes', () => {
  it('понимает запятые, пробелы и строки из таблицы, приводит регистр и убирает повторы', () => {
    expect(parseCodes(' ua4000001,UA4000002;\r\nua4000001\tXS1 ')).toEqual(['UA4000001', 'UA4000002', 'XS1']);
    expect(parseCodes(' , \n')).toEqual([]);
  });
});

function edition(patch: Partial<LimitEdition>): LimitEdition {
  return { id: 1, status: 'DRAFT', validFrom: null, validTo: null, ...patch };
}
