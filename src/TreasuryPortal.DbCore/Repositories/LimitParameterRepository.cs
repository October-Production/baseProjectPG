using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="ILimitParameterRepository"/>
internal sealed class LimitParameterRepository(PgDataSource dataSource, ISystemLog log)
    : DeactivatableDictionaryRepository<LimitParameterDraft>(dataSource, log, "limit_parameter"), ILimitParameterRepository
{
    public Task<JsonElement> GetDictionariesAsync(
        IUserCredential user, CancellationToken cancellationToken = default) =>
        GetListAsync(user, function: "limit_dictionary_list", cancellationToken: cancellationToken);
}
