using Microsoft.AspNetCore.Authorization;

namespace TreasuryPortal.Web.Auth;

/// <summary>
/// Закрывает контроллер или действие правом портала:
///
///   [AuthorizePerm(AppPermissions.DictionaryRead)]
///
/// Несколько прав через запятую — «хотя бы одно из них». Так закрывается чтение раздела, у
/// которого есть пара прав: писатель видит то же, что читатель, даже если право чтения ему
/// отдельно не выдали. Само изменение закрывается на действии одним правом записи:
///
///   [AuthorizePerm(AppPermissions.SecurityDealRead, AppPermissions.SecurityDealWrite)]   // контроллер
///   [AuthorizePerm(AppPermissions.SecurityDealWrite)]                                    // POST
///
/// Атрибуты на контроллере и на действии складываются: нужны оба.
///
/// Атрибут нужен потому, что имя политики собирается методом
/// <see cref="AppPolicies.Permission"/>, а в аргумент атрибута можно положить только константу.
/// Здесь имя собирается в конструкторе, и в коде остаются сами права, а не строка политики.
///
/// В отличие от AuthorizePerm из NBC, этот атрибут сам в базу не ходит: права уже лежат
/// в claim'ах, их положил <see cref="AccessClaimsTransformation"/> при входе. Проверку делает
/// <see cref="PermissionAuthorizationHandler"/>.
/// </summary>
[AttributeUsage(AttributeTargets.Class | AttributeTargets.Method, AllowMultiple = false)]
public sealed class AuthorizePermAttribute(params string[] permissions)
    : AuthorizeAttribute(AppPolicies.Permission(permissions))
{
    /// <summary>Права, которыми закрыто действие (хватает одного) — пригодится в логах и в тестах.</summary>
    public IReadOnlyList<string> Permissions { get; } = permissions;
}
