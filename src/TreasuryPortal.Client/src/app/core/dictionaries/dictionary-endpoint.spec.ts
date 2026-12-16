import { HttpClient, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { DeactivatableDictionaryEndpoint, DictionaryEndpoint } from './dictionary-endpoint';
import { Deactivatable, DictionaryDraft, DictionaryEntry } from './dictionary.model';

// Модели справочников живут у своих блоков, поэтому здесь — свои, тестовые
interface Currency extends DictionaryEntry, Deactivatable {
  code: string;
  name: string;
  minorUnits: number;
}

interface CurrencyDraft extends DictionaryDraft {
  code: string;
  name: string;
  minorUnits: number;
}

/** Справочник без деактивации: поля isActive нет. */
interface Portfolio extends DictionaryEntry {
  code: string;
}

const PATH = 'securities/dictionaries/currencies';

const currency: Currency = { id: 7, code: 'PLN', name: 'Злотий', minorUnits: 2, isActive: true, version: 3 };

const draft: CurrencyDraft = { code: 'PLN', name: 'Злотий', minorUnits: 2, version: 3 };

describe('DictionaryEndpoint', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('читает значения по адресу справочника, 204 без тела — пустой справочник', () => {
    const endpoint = new DeactivatableDictionaryEndpoint<Currency, CurrencyDraft>(http, PATH);
    const got: Currency[][] = [];

    endpoint.getAll().subscribe(items => got.push(items));
    endpoint.getAll().subscribe(items => got.push(items));

    const [first, second] = backend.match(`api/${PATH}`);
    expect(first.request.method).toBe('GET');
    first.flush([currency]);
    second.flush(null, { status: 204, statusText: 'No Content' });

    expect(got).toEqual([[currency], []]);
  });

  it('добавление — POST на адрес справочника, правка — POST на …/{id}: PUT на IIS может съесть WebDAV', () => {
    const endpoint = new DeactivatableDictionaryEndpoint<Currency, CurrencyDraft>(http, PATH);

    endpoint.save(undefined, draft).subscribe();
    const create = backend.expectOne(`api/${PATH}`);
    expect(create.request.method).toBe('POST');
    expect(create.request.body).toEqual(draft);
    create.flush({ res: { result: 1, id: 8 } });

    endpoint.save(currency, draft).subscribe();
    const update = backend.expectOne(`api/${PATH}/7`);
    expect(update.request.method).toBe('POST');
    expect(update.request.body).toEqual(draft);
    update.flush({ res: { result: 1, id: 7 } });
  });

  it('деактивация и возврат в действующие — свои адреса у деактивируемого справочника', () => {
    const endpoint = new DeactivatableDictionaryEndpoint<Currency, CurrencyDraft>(http, PATH);

    endpoint.setActive(7, false).subscribe();
    backend.expectOne({ method: 'POST', url: `api/${PATH}/7/deactivate` }).flush({ res: { result: 1 } });

    endpoint.setActive(7, true).subscribe();
    backend.expectOne({ method: 'POST', url: `api/${PATH}/7/activate` }).flush({ res: { result: 1 } });
  });

  it('у справочника без деактивации её просто нет', () => {
    const endpoint = new DictionaryEndpoint<Portfolio, DictionaryDraft>(
      http,
      'securities/dictionaries/portfolios',
    );

    expect(endpoint instanceof DeactivatableDictionaryEndpoint).toBe(false);
    expect('setActive' in endpoint).toBe(false);
  });
});
