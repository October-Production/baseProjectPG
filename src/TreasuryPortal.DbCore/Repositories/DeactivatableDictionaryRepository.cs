using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Dictionaries;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="IDeactivatableDictionaryRepository{TDraft}"/>
/// <remarks>
/// То же, что <see cref="DictionaryRepository{TDraft}"/>, плюс функция
/// csen.&lt;справочник&gt;_set_active. В журнал операция попадает как activate или deactivate.
/// </remarks>
internal sealed class DeactivatableDictionaryRepository<TDraft>(PgDataSource dataSource, ISystemLog log, string entity)
    : DictionaryRepository<TDraft>(dataSource, log, entity), IDeactivatableDictionaryRepository<TDraft>
    where TDraft : DictionaryDraft
{
    public Task<JsonElement> GetAllAsync(IUserCredential user, CancellationToken cancellationToken = default) =>
        GetListAsync(user, request: new { includeInactive = true }, cancellationToken: cancellationToken);

    public Task<JsonElement> SetActiveAsync(
        IUserCredential user, long id, bool isActive, CancellationToken cancellationToken = default) =>
        CallAsync(
            user,
            Entity,
            isActive ? "activate" : "deactivate",
            function: $"{Entity}_set_active",
            request: new { id, isActive },
            ReadItem,
            cancellationToken);
}
