import { EnvironmentProviders, inject, provideAppInitializer } from '@angular/core';
import { EMPTY, catchError } from 'rxjs';

import { Auth } from './auth';

/**
 * Прогрев на старте — при каждой полной загрузке страницы, с какого бы роута она ни началась.
 * Начальная навигация (guard'ы, resolver'ы, компоненты) стартует после инициализаторов, поэтому
 * к первому рендеру роли и права уже известны и экран не моргает «нет доступа».
 *
 * Инициализатор — поток: Angular сам ждёт его завершения, переводить в промис не нужно.
 * Упавший прогрев старт не валит: guard'ы повторят его и при неудаче отправят на /auth-error.
 */
export function provideAuth(): EnvironmentProviders {
  return provideAppInitializer(() =>
    inject(Auth)
      .ready()
      .pipe(catchError(() => EMPTY)),
  );
}
