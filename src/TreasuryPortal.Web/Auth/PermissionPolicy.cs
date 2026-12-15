using Microsoft.AspNetCore.Authorization;
using Microsoft.Extensions.Options;

namespace TreasuryPortal.Web.Auth;

/// <summary>Требование «у пользователя есть хотя бы одно из этих прав».</summary>
public sealed class PermissionRequirement(IReadOnlyList<string> permissions) : IAuthorizationRequirement
{
    public IReadOnlyList<string> Permissions { get; } = permissions;
}

/// <summary>
/// Проверка права. В базу не ходит: права уже лежат в claim'ах, их положил
/// <see cref="AccessClaimsTransformation"/> при входе.
///
/// Так изменилось по сравнению с прежними проектами: раньше AuthorizePermAttribute на каждое
/// действие вызывал хранимую процедуру, и открытие экрана стоило десятков обращений к базе.
/// </summary>
public sealed class PermissionAuthorizationHandler : AuthorizationHandler<PermissionRequirement>
{
    protected override Task HandleRequirementAsync(
        AuthorizationHandlerContext context, PermissionRequirement requirement)
    {
        if (requirement.Permissions.Any(permission => context.User.HasClaim(AppClaimTypes.Permission, permission)))
        {
            context.Succeed(requirement);
        }

        return Task.CompletedTask;
    }
}

/// <summary>
/// Собирает политику «нужно право X» (или «X либо Y») при первом обращении к ней, поэтому новое
/// право не нужно регистрировать в Program.cs — достаточно константы в <see cref="AppPermissions"/>
/// и атрибута <see cref="AuthorizePermAttribute"/> на контроллере или действии.
/// </summary>
public sealed class PermissionPolicyProvider(IOptions<AuthorizationOptions> options)
    : DefaultAuthorizationPolicyProvider(options)
{
    public override async Task<AuthorizationPolicy?> GetPolicyAsync(string policyName)
    {
        if (!policyName.StartsWith(AppPolicies.PermissionPrefix, StringComparison.Ordinal))
        {
            return await base.GetPolicyAsync(policyName);
        }

        var permissions = policyName[AppPolicies.PermissionPrefix.Length..].Split(
            AppPolicies.PermissionSeparator, StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

        // Политика без прав никого бы не пустила; null — та же ошибка «политика не найдена»,
        // что и у опечатки в имени обычной политики
        if (permissions.Length == 0)
        {
            return null;
        }

        return new AuthorizationPolicyBuilder()
            .RequireAuthenticatedUser()
            .AddRequirements(new PermissionRequirement(permissions))
            .Build();
    }
}
