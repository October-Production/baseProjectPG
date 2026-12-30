using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="ILimitNodeRepository"/>
/// <remarks>Добавление и правка — одна функция csen.limit_node_save: их различает id.</remarks>
internal sealed class LimitNodeRepository(PgDataSource dataSource, ISystemLog log)
    : EntityRepositoryCore(dataSource, log, "limit_node"), ILimitNodeRepository
{
    public Task<JsonElement> CreateAsync(
        IUserCredential user, long treeId, LimitNodeDraft node, CancellationToken cancellationToken = default) =>
        SaveAsync(user, request: node with { TreeId = treeId }, cancellationToken: cancellationToken);

    public Task<JsonElement> UpdateAsync(
        IUserCredential user, long treeId, long id, LimitNodeDraft node, CancellationToken cancellationToken = default) =>
        SaveAsync(user, request: node with { TreeId = treeId, Id = id }, cancellationToken: cancellationToken);

    public Task<JsonElement> MoveAsync(
        IUserCredential user, long treeId, long id, bool up, CancellationToken cancellationToken = default) =>
        CallAsync(
            user,
            Entity,
            "move",
            function: $"{Entity}_move",
            request: new { treeId, id, up },
            ReadItem,
            cancellationToken);

    public Task<JsonElement> DeleteAsync(
        IUserCredential user, long treeId, long id, CancellationToken cancellationToken = default) =>
        DeleteAsync(user, request: new { treeId, id }, cancellationToken: cancellationToken);
}
