namespace TreasuryPortal.Web.Auth;

/// <summary>
/// Веб-роли портала — те же имена, что заведены в базе. Роль отвечает на вопрос «пускать ли
/// пользователя в систему вообще», право — «что именно ему здесь можно».
///
/// Должны совпадать с AppRoles в клиенте (core/auth/access.model.ts).
/// </summary>
public static class AppRoles
{
    /// <summary>Доступ на просмотр: минимум, чтобы войти в портал.</summary>
    public const string Reader = "TPReader";

    /// <summary>Право менять данные.</summary>
    public const string Writer = "TPWriter";

    /// <summary>Администрирование портала.</summary>
    public const string Admin = "TPAdmin";

    /// <summary>Роли, которые спрашиваются у базы при входе. Новая роль добавляется сюда.</summary>
    public static readonly IReadOnlyList<string> All = [Reader, Writer, Admin];
}

/// <summary>
/// Права портала — имена из базы (таблица веб-прав). Список растёт вместе с процессами и
/// сущностями: добавили сущность — добавили её права сюда и в <see cref="All"/>.
///
/// У каждого пункта меню пара прав: Read — только смотреть, Write — ещё и менять. Write
/// пускает и туда, куда пускает Read (см. <see cref="AuthorizePermAttribute"/>), поэтому
/// писателю право чтения отдельно выдавать не нужно.
///
/// Должны совпадать с AppPermissions в клиенте (core/auth/access.model.ts).
/// </summary>
public static class AppPermissions
{
    /// <summary>
    /// Действующие значения справочников для выпадающих списков (GET api/dictionaries): нужно
    /// любому экрану, где есть выбор из справочника. Правка справочников — правами блока,
    /// в котором они лежат, например <see cref="SecurityDictionaryWrite"/>.
    /// </summary>
    public const string DictionaryRead = "TPDictionaryRead";

    /// <summary>Просмотр журнала операций портала.</summary>
    public const string AuditRead = "TPAuditRead";

    /// <summary>Поиск угод в B2 — образец права на данные внешнего сервиса.</summary>
    public const string DealRead = "TPDealRead";

    // --- Блок «Цінні папери» ------------------------------------------------------------------

    /// <summary>Довідник цінних паперів (приходит из другой системы): список и карточка.</summary>
    public const string SecurityRead = "TPSecurityRead";

    /// <summary>
    /// Довідник цінних паперів: изменения. Справочник ведёт другая система, и сейчас портал
    /// его только читает — право заведено, чтобы пункт меню жил по общему правилу пары прав.
    /// </summary>
    public const string SecurityWrite = "TPSecurityWrite";

    /// <summary>Угоди з цінними паперами: список.</summary>
    public const string SecurityDealRead = "TPSecurityDealRead";

    /// <summary>Угоди з цінними паперами: создание.</summary>
    public const string SecurityDealWrite = "TPSecurityDealWrite";

    /// <summary>Довідники блоку «Цінні папери»: просмотр всех значений, включая неактивные.</summary>
    public const string SecurityDictionaryRead = "TPSecurityDictionaryRead";

    /// <summary>Довідники блоку «Цінні папери»: добавление, правка, деактивация.</summary>
    public const string SecurityDictionaryWrite = "TPSecurityDictionaryWrite";

    // Пример для сущности: добавляя её, заводите пару Read/Write и вписывайте в All.
    // public const string PaymentOrderRead = "TPPaymentOrderRead";
    // public const string PaymentOrderWrite = "TPPaymentOrderWrite";

    /// <summary>Права, которые спрашиваются у базы при входе.</summary>
    public static readonly IReadOnlyList<string> All =
    [
        DictionaryRead,
        AuditRead,
        DealRead,
        SecurityRead,
        SecurityWrite,
        SecurityDealRead,
        SecurityDealWrite,
        SecurityDictionaryRead,
        SecurityDictionaryWrite,
    ];
}

public static class AppPolicies
{
    /// <summary>Любая роль приложения: доменный пользователь без ролей в API не допускается.</summary>
    public const string User = "User";

    /// <summary>Роль администратора.</summary>
    public const string Admin = "Admin";

    /// <summary>Роль с правом записи.</summary>
    public const string Writer = "Writer";

    /// <summary>Префикс политик, которые создаются на лету под конкретное право.</summary>
    public const string PermissionPrefix = "perm:";

    /// <summary>Разделитель прав в имени политики «хотя бы одно из».</summary>
    public const char PermissionSeparator = '|';

    /// <summary>
    /// Политика «нужно хотя бы одно из этих прав». Регистрировать её заранее не нужно: её
    /// собирает <see cref="PermissionPolicyProvider"/> при первом обращении.
    ///
    /// В контроллерах имя политики подставляет <see cref="AuthorizePermAttribute"/>:
    /// [AuthorizePerm(AppPermissions.DictionaryRead)]. Напрямую метод нужен там, где атрибут
    /// не поставить: .RequireAuthorization(AppPolicies.Permission(...)) у хаба или
    /// минимального эндпоинта.
    /// </summary>
    public static string Permission(params string[] permissions)
    {
        if (permissions.Length == 0 || permissions.Any(string.IsNullOrWhiteSpace))
        {
            throw new ArgumentException("Укажите хотя бы одно право, и без пустых имён", nameof(permissions));
        }

        return PermissionPrefix + string.Join(PermissionSeparator, permissions);
    }
}

public static class AppClaimTypes
{
    /// <summary>Одно право пользователя. Таких claim столько, сколько прав ему выдала база.</summary>
    public const string Permission = "treasury/permission";

    /// <summary>"db" — роли и права пришли из базы, "dev" — подменены секцией Auth:Dev.</summary>
    public const string AccessSource = "treasury/access_source";
}

internal static class AuthHeaders
{
    /// <summary>Метка «этот 400 — сбой handshake»: по ней гейт в Angular перепрогревается и повторяет запрос.</summary>
    public const string Retry = "X-Auth-Retry";
}
