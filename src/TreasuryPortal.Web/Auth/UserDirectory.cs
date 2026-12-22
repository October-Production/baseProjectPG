using System.Security.Claims;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Options;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Infrastructure;

namespace TreasuryPortal.Web.Auth;

/// <summary>
/// Кто вошёл и что ему можно. Здесь сходятся два дорогих источника — AD (имена групп) и база
/// (веб-роли и права), — и оба кэшируются: экран открывает залп запросов, и платить за каждый
/// обращением к домену и к базе нельзя.
///
/// Время кэша берётся из <see cref="ISettingsStore.AccessCacheSeconds"/> в момент записи
/// в кэш, поэтому новое значение из Vault действует сразу для следующих пользователей.
/// </summary>
public sealed class UserDirectory(
    ITreasuryUow uow,
    IMemoryCache cache,
    ClientHostResolver hostResolver,
    ISettingsHolder settings,
    IOptionsMonitor<AuthOptions> options,
    IHostEnvironment environment,
    ILogger<UserDirectory> logger)
{
    /// <summary>
    /// Учётные данные запроса: имя, домен, машина и имена AD-групп. Если запрос уже прошёл
    /// <see cref="AccessClaimsTransformation"/>, к ним добавлены роли и права, с которыми портал его
    /// пустил, — из базы или из подмены Auth:Dev. Ровно они и уходят в user_data каждой функции.
    /// </summary>
    public IUserCredential GetCredential(ClaimsPrincipal principal, HttpContext? httpContext)
    {
        var credential = GetDomainCredential(principal, httpContext);

        // Доступ берётся из принципала этого запроса, а не из кэша: так он совпадает с тем,
        // что проверили политики, и не зависит от того, чья запись в кэше старше
        var access = principal.Identities.FirstOrDefault(
            identity => identity.AuthenticationType == AccessClaimsTransformation.IdentityType);

        return access is null
            ? credential
            : credential.WithAccess(ClaimValues(access, access.RoleClaimType), ClaimValues(access, AppClaimTypes.Permission));
    }

    /// <summary>
    /// Роли и права пользователя. Один поход в базу на пользователя за окно кэша.
    ///
    /// Поход общий для всех запросов пользователя, поэтому токен отмены запроса, который его
    /// начал, в него не передаётся: иначе оборванный запрос оставил бы в кэше отменённый поход,
    /// и до конца окна пользователь входил бы без ролей. Токен вызывающего прерывает только
    /// его собственное ожидание.
    /// </summary>
    public Task<AccessResult> GetAccessAsync(IUserCredential user, CancellationToken cancellationToken = default)
    {
        if (GetDevAccess() is { } dev)
        {
            return Task.FromResult(dev);
        }

        var key = $"access:{user.Name}";
        if (cache.TryGetValue<Task<AccessResult>>(key, out var cached) && cached is not null)
        {
            return cached.WaitAsync(cancellationToken);
        }

        var pending = LoadAccessAsync(user);

        var seconds = settings.Store.AccessCacheSeconds;
        if (seconds > 0)
        {
            cache.Set(key, pending, TimeSpan.FromSeconds(seconds));

            // Неудачный поход — упавший или отменённый — не должен остаться в кэше: иначе одна
            // заминка закрывает пользователю доступ на всё время жизни записи
            _ = pending.ContinueWith(
                _ => cache.Remove(key),
                CancellationToken.None,
                TaskContinuationOptions.NotOnRanToCompletion | TaskContinuationOptions.ExecuteSynchronously,
                TaskScheduler.Default);
        }

        return pending.WaitAsync(cancellationToken);
    }

    private async Task<AccessResult> LoadAccessAsync(IUserCredential user)
    {
        // Отпускаем вызывающий поток: эта задача кладётся в кэш и её ждут все параллельные запросы
        await Task.Yield();

        try
        {
            // PostgreSQL отдаёт сразу все выданные роли и права — перебирать их по одному,
            // как это делала версия под MS SQL, больше не нужно. Без токена запроса
            // (см. GetAccessAsync): зависнуть не дадут тайм-ауты подключения и команды
            var access = await uow.Authorization.GetUserAccessAsync(user);

            return new AccessResult(access.Roles, access.Permissions, FromDev: false);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Не удалось получить роли и права пользователя {User}", user.Name);
            throw;
        }
    }

    /// <summary>
    /// ТОЛЬКО ДЛЯ ОТЛАДКИ (Development): подмена выдачи, чтобы работать без базы и без доменных
    /// групп. Вне Development всегда возвращает null, даже если секция Auth:Dev задана.
    /// </summary>
    private AccessResult? GetDevAccess()
    {
        if (!environment.IsDevelopment() || options.CurrentValue.Dev is not { } dev)
        {
            return null;
        }

        var permissions = dev.AllPermissions ? AppPermissions.All : dev.Permissions;
        return new AccessResult(dev.Roles, permissions, FromDev: true);
    }

    /// <summary>Доменная часть пользователя, без ролей и прав: собирается раз за окно кэша.</summary>
    private UserCredential GetDomainCredential(ClaimsPrincipal principal, HttpContext? httpContext)
    {
        var host = hostResolver.Resolve(httpContext?.Connection);
        var name = principal.Identity?.Name ?? "";
        var key = $"credential:{name}|{host}";

        if (cache.TryGetValue<UserCredential>(key, out var cached) && cached is not null)
        {
            return cached;
        }

        // Внутри AdHelper имена групп и профиль уже кэшируются на весь процесс,
        // здесь кэшируется сам готовый объект — чтобы не собирать его на каждый запрос
        var credential = new UserCredential(principal, host);

        var seconds = settings.Store.AccessCacheSeconds;
        if (seconds > 0)
        {
            cache.Set(key, credential, TimeSpan.FromSeconds(seconds));
        }

        return credential;
    }

    private static string[] ClaimValues(ClaimsIdentity identity, string type) =>
        [.. identity.FindAll(type).Select(claim => claim.Value).Distinct(StringComparer.Ordinal)];
}

/// <param name="FromDev">true — выдача подменена секцией Auth:Dev, в базу не ходили.</param>
public sealed record AccessResult(IReadOnlyList<string> Roles, IReadOnlyList<string> Permissions, bool FromDev);
