using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="ILimitTreeRepository"/>
internal sealed class LimitTreeRepository(PgDataSource dataSource, ISystemLog log)
    : EntityRepositoryCore(dataSource, log, "limit_tree"), ILimitTreeRepository
{
    public Task<JsonElement> GetListAsync(
        IUserCredential user, bool includeClosed, CancellationToken cancellationToken = default) =>
        GetListAsync(user, request: new { includeClosed }, cancellationToken: cancellationToken);

    public Task<JsonElement> GetAsync(
        IUserCredential user, long id, DateOnly? onDate, CancellationToken cancellationToken = default) =>
        GetItemAsync(user, request: new { id, onDate }, cancellationToken: cancellationToken);

    public Task<JsonElement> CreateAsync(
        IUserCredential user, LimitTreeDraft tree, CancellationToken cancellationToken = default) =>
        CreateAsync(user, request: tree, cancellationToken: cancellationToken);

    public Task<JsonElement> UpdateAsync(
        IUserCredential user, long id, LimitTreeDraft tree, CancellationToken cancellationToken = default) =>
        UpdateAsync(user, request: tree with { Id = id }, cancellationToken: cancellationToken);

    public Task<JsonElement> ReviseAsync(
        IUserCredential user, long id, CancellationToken cancellationToken = default) =>
        CallOwnAsync(user, "revise", new { id }, cancellationToken);

    public Task<JsonElement> ActivateAsync(
        IUserCredential user, long id, LimitTreeActivation activation, CancellationToken cancellationToken = default) =>
        CallOwnAsync(user, "activate", activation with { Id = id }, cancellationToken);

    public Task<JsonElement> RecallAsync(
        IUserCredential user, long id, CancellationToken cancellationToken = default) =>
        CallOwnAsync(user, "recall", new { id }, cancellationToken);

    public Task<JsonElement> CloseAsync(
        IUserCredential user, long id, LimitTreeClosing closing, CancellationToken cancellationToken = default) =>
        CallOwnAsync(user, "close", closing with { Id = id }, cancellationToken);

    public Task<JsonElement> DeleteAsync(
        IUserCredential user, long id, CancellationToken cancellationToken = default) =>
        DeleteAsync(user, request: new { id }, cancellationToken: cancellationToken);

    /// <summary>Операции, которых нет у обычной сущности: функция — csen.limit_tree_&lt;операция&gt;.</summary>
    private Task<JsonElement> CallOwnAsync(
        IUserCredential user, string operation, object request, CancellationToken cancellationToken) =>
        CallAsync(user, Entity, operation, $"{Entity}_{operation}", request, ReadItem, cancellationToken);
}
