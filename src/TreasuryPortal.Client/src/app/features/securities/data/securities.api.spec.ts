import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SecuritiesApi } from './securities.api';

describe('SecuritiesApi.searchCatalog', () => {
  let api: SecuritiesApi;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(SecuritiesApi);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('коды из формы уходят параметрами запроса — ищет по ним внешняя система', () => {
    api.searchCatalog({ type: 'OVDP', currency: 'UAH', activeOnly: true }).subscribe();

    const request = backend.expectOne(r => r.url === 'api/securities/catalog');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('type')).toBe('OVDP');
    expect(request.request.params.get('currency')).toBe('UAH');
    expect(request.request.params.get('activeOnly')).toBe('true');
    request.flush([]);
  });

  it('пустое условие не отправляется и поиск не ограничивает; 204 — ничего не найдено', () => {
    const found: unknown[][] = [];
    api.searchCatalog({ type: '', currency: '', activeOnly: false }).subscribe(items => found.push(items));

    const request = backend.expectOne(r => r.url === 'api/securities/catalog');
    expect(request.request.params.keys()).toEqual(['activeOnly']);
    expect(request.request.params.get('activeOnly')).toBe('false');
    request.flush(null, { status: 204, statusText: 'No Content' });

    expect(found).toEqual([[]]);
  });
});
