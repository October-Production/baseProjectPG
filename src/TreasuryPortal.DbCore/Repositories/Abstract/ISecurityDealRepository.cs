using System.Text.Json;
using TreasuryPortal.DbCore.Models.Securities;
using TreasuryPortal.DbCore.Models.Abstract;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Угоди з цінними паперами — сущность портала в нашей базе (функции csen.security_deal_*,
/// db/README.md, раздел 4). Справочник самих бумаг живёт в другой системе, поэтому угода
/// хранит ISIN и название бумаги у себя.
/// </summary>
public interface ISecurityDealRepository
{
    /// <summary>Список угод: csen.security_deal_list. Сколько и за какой период — решает функция.</summary>
    Task<JsonElement> GetListAsync(IUserCredential user, CancellationToken cancellationToken = default);

    /// <summary>Новая угода: csen.security_deal_save. Ответ — { "res": { "result", "id", "number" } }.</summary>
    Task<JsonElement> CreateAsync(
        IUserCredential user, SecurityDealDraft deal, CancellationToken cancellationToken = default);
}
