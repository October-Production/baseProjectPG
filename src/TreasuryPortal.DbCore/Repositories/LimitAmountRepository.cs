using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="ILimitAmountRepository"/>
internal sealed class LimitAmountRepository(PgDataSource dataSource, ISystemLog log)
    : EntityRepositoryCore(dataSource, log, "limit_amount"), ILimitAmountRepository
{
    public Task<JsonElement> CreateAsync(
        IUserCredential user, long treeId, LimitAmountDraft amount, CancellationToken cancellationToken = default) =>
        CreateAsync(user, request: amount with { TreeId = treeId }, cancellationToken: cancellationToken);

    public Task<JsonElement> CancelAsync(
        IUserCredential user,
        long treeId,
        long id,
        LimitAmountCancellation cancellation,
        CancellationToken cancellationToken = default) =>
        CallAsync(
            user,
            Entity,
            "cancel",
            function: $"{Entity}_cancel",
            request: cancellation with { TreeId = treeId, Id = id },
            ReadItem,
            cancellationToken);
}
