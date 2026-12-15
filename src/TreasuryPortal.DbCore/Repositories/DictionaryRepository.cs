using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="IDictionaryRepository"/>
/// <remarks>
/// Образец репозитория сущности: смотрите на него, когда добавляете свою. Всё, что он делает, —
/// называет функцию и передаёт запрос; вызов, журнал и разбор ответа берёт на себя
/// <see cref="EntityRepositoryCore"/>.
/// </remarks>
internal sealed class DictionaryRepository(PgDataSource dataSource, ISystemLog log)
    : EntityRepositoryCore(dataSource, log, "dictionary"), IDictionaryRepository
{
    public Task<JsonElement> GetListAsync(
        IUserCredential user, string dictionaryName, CancellationToken cancellationToken = default) =>
        GetListAsync(
            user,
            request: new { name = dictionaryName },
            cancellationToken: cancellationToken);

    public Task<JsonElement> GetListsAsync(
        IUserCredential user, IEnumerable<string> dictionaryNames, CancellationToken cancellationToken = default) =>
        CallAsync(
            user,
            Entity,
            "lists",
            function: "dictionary_lists",
            request: new { names = (dictionaryNames ?? []).Distinct(StringComparer.OrdinalIgnoreCase).ToArray() },
            ReadItem,
            cancellationToken);

    public Task<JsonElement> GetAllAsync(
        IUserCredential user, string dictionaryName, CancellationToken cancellationToken = default) =>
        GetListAsync(
            user,
            request: new { name = dictionaryName, includeInactive = true },
            cancellationToken: cancellationToken);

    public Task<JsonElement> SaveAsync(
        IUserCredential user, string dictionaryName, DictionaryItemDraft item, CancellationToken cancellationToken = default) =>
        SaveAsync(
            user,
            request: new { name = dictionaryName, item },
            cancellationToken: cancellationToken);

    public Task<JsonElement> SetActiveAsync(
        IUserCredential user, string dictionaryName, long id, bool isActive, CancellationToken cancellationToken = default) =>
        CallAsync(
            user,
            Entity,
            isActive ? "activate" : "deactivate",
            function: "dictionary_set_active",
            request: new { name = dictionaryName, id, isActive },
            ReadItem,
            cancellationToken);
}
