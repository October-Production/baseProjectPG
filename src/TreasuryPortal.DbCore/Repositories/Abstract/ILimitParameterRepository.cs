using System.Text.Json;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Параметри лімітів: деактивируемый справочник csen.limit_parameter_* и одна выборка сверх него.
/// </summary>
public interface ILimitParameterRepository : IDeactivatableDictionaryRepository<LimitParameterDraft>
{
    /// <summary>Справочники портала, из которых параметр может брать значения: csen.limit_dictionary_list.</summary>
    Task<JsonElement> GetDictionariesAsync(IUserCredential user, CancellationToken cancellationToken = default);
}
