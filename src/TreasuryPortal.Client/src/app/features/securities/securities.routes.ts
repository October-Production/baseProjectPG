import { inject } from '@angular/core';
import { Routes } from '@angular/router';

import { SecuritiesAccess, viewPermissions } from '@core/auth/access.model';
import { Auth } from '@core/auth/auth';
import { permissionGuard } from '@core/auth/auth.guards';

const TITLE = 'Treasury Portal';

/**
 * Блок «Цінні папери». У каждой страницы своя пара прав, и каждая закрыта своим canMatch:
 * блок в целом пускает любого, у кого есть хоть одна из них (app.routes.ts), а дальше
 * решает страница.
 */
export const SECURITIES_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: firstAllowedPage },
  {
    path: 'catalog',
    canMatch: [permissionGuard(...viewPermissions(SecuritiesAccess.Catalog))],
    children: [
      {
        path: '',
        title: `Довідник цінних паперів · ${TITLE}`,
        loadComponent: () => import('./pages/security-catalog/security-catalog').then(m => m.SecurityCatalog),
      },
      {
        path: ':isin',
        title: `Цінний папір · ${TITLE}`,
        loadComponent: () => import('./pages/security-card/security-card').then(m => m.SecurityCardPage),
      },
    ],
  },
  {
    path: 'deals',
    canMatch: [permissionGuard(...viewPermissions(SecuritiesAccess.Deals))],
    title: `Угоди · ${TITLE}`,
    loadComponent: () => import('./pages/deal-list/deal-list').then(m => m.DealList),
  },
  {
    path: 'dictionaries',
    canMatch: [permissionGuard(...viewPermissions(SecuritiesAccess.Dictionaries))],
    title: `Довідники · Цінні папери · ${TITLE}`,
    loadComponent: () =>
      import('./pages/security-dictionaries/security-dictionaries').then(m => m.SecurityDictionaries),
  },
];

/** /securities без пункта — первая страница блока, на которую у пользователя есть права. */
function firstAllowedPage(): string {
  const auth = inject(Auth);
  if (auth.can(...viewPermissions(SecuritiesAccess.Catalog))) {
    return 'catalog';
  }
  if (auth.can(...viewPermissions(SecuritiesAccess.Deals))) {
    return 'deals';
  }
  return 'dictionaries';
}
