import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Observable } from 'rxjs';

import { LimitsApi } from './limits.api';
import { LimitNodeDraft } from './limits.model';

describe('LimitsApi', () => {
  let api: LimitsApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(LimitsApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('день уходит параметром, а без него день выбирает база', () => {
    api.getTree(7, '2027-02-01').subscribe();
    const onDate = backend.expectOne(request => request.url === 'api/limits/trees/7');
    expect(onDate.request.params.get('onDate')).toBe('2027-02-01');
    onDate.flush({});

    api.getTree(7).subscribe();
    const current = backend.expectOne(request => request.url === 'api/limits/trees/7');
    expect(current.request.params.keys()).toEqual([]);
    current.flush({});
  });

  it('пустой ответ 204 — пустой список', () => {
    const found: unknown[] = [];
    api.getTrees(true).subscribe(items => found.push(items));
    api.getDictionaries().subscribe(items => found.push(items));

    const trees = backend.expectOne(request => request.url === 'api/limits/trees');
    expect(trees.request.params.get('includeClosed')).toBe('true');
    trees.flush(null, { status: 204, statusText: 'No Content' });
    backend
      .expectOne('api/limits/parameters/dictionaries')
      .flush(null, { status: 204, statusText: 'No Content' });

    expect(found).toEqual([[], []]);
  });

  it('новый узел — POST в список узлов дерева, правка — по его id', () => {
    const draft = { name: 'Гривня' } as LimitNodeDraft;
    expect(sent(api.saveNode(7, null, draft))).toEqual(['POST', 'api/limits/trees/7/nodes', draft]);
    expect(sent(api.saveNode(7, 21, draft))).toEqual(['POST', 'api/limits/trees/7/nodes/21', draft]);
  });

  it('действия над деревом, узлами и суммами — свои адреса', () => {
    expect(sent(api.activateTree(7, '2027-02-01', 12))).toEqual([
      'POST',
      'api/limits/trees/7/activate',
      { validFrom: '2027-02-01', version: 12 },
    ]);
    expect(sent(api.closeTree(7, '2027-01-31'))).toEqual([
      'POST',
      'api/limits/trees/7/close',
      { validTo: '2027-01-31' },
    ]);
    expect(sent(api.moveNode(7, 21, true))[1]).toBe('api/limits/trees/7/nodes/21/move-up');
    expect(sent(api.moveNode(7, 21, false))[1]).toBe('api/limits/trees/7/nodes/21/move-down');
    expect(sent(api.cancelAmount(7, 30, 'Помилка'))).toEqual([
      'POST',
      'api/limits/trees/7/amounts/30/cancel',
      { reason: 'Помилка' },
    ]);
  });

  function sent(call: Observable<unknown>): [string, string, unknown] {
    call.subscribe();
    const test = backend.expectOne(() => true);
    test.flush({ res: { result: 1 } });
    return [test.request.method, test.request.url, test.request.body];
  }
});
