/**
 * Роли и права портала. Имена должны совпадать с сервером (Web/Auth/AppAccess.cs) и с тем,
 * что заведено в базе.
 *
 * Добавляя сущность или процесс, впишите его права сюда — и больше нигде на клиенте
 * строковых имён прав быть не должно.
 */
export const AppRoles = {
  /** Доступ на просмотр: минимум, чтобы войти в портал. */
  Reader: 'TPReader',
  /** Право менять данные. */
  Writer: 'TPWriter',
  /** Администрирование портала. */
  Admin: 'TPAdmin',
} as const;

export type AppRole = (typeof AppRoles)[keyof typeof AppRoles];

export const AppPermissions = {
  AuditRead: 'TPAuditRead',
  DealRead: 'TPDealRead',

  // Блок «Цінні папери»: по паре прав на каждый пункт меню
  SecurityRead: 'TPSecurityRead',
  SecurityWrite: 'TPSecurityWrite',
  SecurityDealRead: 'TPSecurityDealRead',
  SecurityDealWrite: 'TPSecurityDealWrite',
  SecurityDictionaryRead: 'TPSecurityDictionaryRead',
  SecurityDictionaryWrite: 'TPSecurityDictionaryWrite',

  // Блок «Ліміти»
  LimitRead: 'TPLimitRead',
  LimitWrite: 'TPLimitWrite',
  LimitParameterRead: 'TPLimitParameterRead',
  LimitParameterWrite: 'TPLimitParameterWrite',
  LimitDictionaryRead: 'TPLimitDictionaryRead',
  LimitDictionaryWrite: 'TPLimitDictionaryWrite',

  // Пример для сущности:
  // PaymentOrderRead: 'TPPaymentOrderRead',
  // PaymentOrderWrite: 'TPPaymentOrderWrite',
} as const;

export type AppPermission = (typeof AppPermissions)[keyof typeof AppPermissions];

/**
 * Пара прав одного пункта меню: read — смотреть, write — ещё и менять. Смотреть пускает любое
 * из двух: писатель видит то же, что читатель, даже если права чтения ему отдельно не выдали.
 * Так же решает сервер: [AuthorizePerm(Read, Write)] на контроллере, [AuthorizePerm(Write)]
 * на изменяющем действии.
 */
export interface AccessPair {
  readonly read: AppPermission;
  readonly write: AppPermission;
}

/** Права, с которыми видно пункт или пускает маршрут: любое из пар. */
export function viewPermissions(...pairs: AccessPair[]): AppPermission[] {
  return pairs.flatMap(pair => [pair.read, pair.write]);
}

/** Пункты блока «Цінні папери». */
export const SecuritiesAccess = {
  Catalog: { read: AppPermissions.SecurityRead, write: AppPermissions.SecurityWrite },
  Deals: { read: AppPermissions.SecurityDealRead, write: AppPermissions.SecurityDealWrite },
  Dictionaries: {
    read: AppPermissions.SecurityDictionaryRead,
    write: AppPermissions.SecurityDictionaryWrite,
  },
} as const satisfies Record<string, AccessPair>;

/** Пункты блока «Ліміти». */
export const LimitsAccess = {
  Trees: { read: AppPermissions.LimitRead, write: AppPermissions.LimitWrite },
  Parameters: { read: AppPermissions.LimitParameterRead, write: AppPermissions.LimitParameterWrite },
  Dictionaries: { read: AppPermissions.LimitDictionaryRead, write: AppPermissions.LimitDictionaryWrite },
} as const satisfies Record<string, AccessPair>;

/** Ответ GET api/auth/me. */
export interface CurrentUser {
  /** DOMAIN\login */
  name: string;
  login: string;
  domain: string | null;
  fullName: string | null;
  /** Kerberos или NTLM — каким пакетом браузер реально прошёл аутентификацию. */
  authenticationType: string;
  roles: string[];
  permissions: string[];
  /** true — роли и права подменены секцией Auth:Dev (только Development). */
  devAccess: boolean;
}

export const EMPTY_USER: CurrentUser = {
  name: '',
  login: '',
  domain: null,
  fullName: null,
  authenticationType: '',
  roles: [],
  permissions: [],
  devAccess: false,
};
