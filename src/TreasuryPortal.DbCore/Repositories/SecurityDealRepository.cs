using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Securities;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="ISecurityDealRepository"/>
internal sealed class SecurityDealRepository(PgDataSource dataSource, ISystemLog log)
    : EntityRepositoryCore(dataSource, log, "security_deal"), ISecurityDealRepository
{
    public Task<JsonElement> GetListAsync(IUserCredential user, CancellationToken cancellationToken = default) =>
        GetListAsync(user, request: null, cancellationToken: cancellationToken);

    public Task<JsonElement> CreateAsync(
        IUserCredential user, SecurityDealDraft deal, CancellationToken cancellationToken = default) =>
        SaveAsync(user, request: deal, cancellationToken: cancellationToken);
}
