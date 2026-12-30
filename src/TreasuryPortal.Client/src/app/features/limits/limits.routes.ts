import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { LimitsAccess, viewPermissions } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { permissionGuard } from '@core/auth/auth.guards';

const TITLE = 'Treasury Portal';

/**
 * Блок «Ліміти»: деревья лимитов, параметры, из которых их собирают, и справочники со значениями
 * параметров. Устроен как блок «Цінні папери»: у каждого пункта своя пара прав и свой canMatch.
 */
export const LIMITS_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: firstAllowedPage },
  {
    path: 'trees',
    canMatch: [permissionGuard(...viewPermissions(LimitsAccess.Trees))],
    children: [
      {
        path: '',
        title: `Дерева лімітів · ${TITLE}`,
        loadComponent: () => import('./pages/limit-tree-list/limit-tree-list').then(m => m.LimitTreeList),
      },
      {
        path: ':id',
        title: `Дерево лімітів · ${TITLE}`,
        loadComponent: () => import('./pages/limit-tree-card/limit-tree-card').then(m => m.LimitTreeCard),
      },
    ],
  },
  {
    path: 'parameters',
    canMatch: [permissionGuard(...viewPermissions(LimitsAccess.Parameters))],
    title: `Параметри · Ліміти · ${TITLE}`,
    loadComponent: () => import('./pages/limit-parameters/limit-parameters').then(m => m.LimitParameters),
  },
  {
    path: 'dictionaries',
    canMatch: [permissionGuard(...viewPermissions(LimitsAccess.Dictionaries))],
    title: `Довідники · Ліміти · ${TITLE}`,
    loadComponent: () =>
      import('./pages/limit-dictionaries/limit-dictionaries').then(m => m.LimitDictionaries),
  },
];

/** /limits без пункта — первая страница блока, на которую у пользователя есть права. */
function firstAllowedPage(): string {
  const auth = inject(Auth);
  if (auth.can(...viewPermissions(LimitsAccess.Trees))) {
    return 'trees';
  }
  if (auth.can(...viewPermissions(LimitsAccess.Parameters))) {
    return 'parameters';
  }
  return 'dictionaries';
}
