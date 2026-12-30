using System.Text.Json;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Суми узлов: функции csen.limit_amount_*. В отличие от структуры меняются и в действующем
/// дереве. Правки нет: вводят новую сумму или отменяют ошибочную.
/// </summary>
public interface ILimitAmountRepository
{
    /// <summary>Новая сумма: основная, тимчасова или индивидуальная.</summary>
    Task<JsonElement> CreateAsync(
        IUserCredential user, long treeId, LimitAmountDraft amount, CancellationToken cancellationToken = default);

    /// <summary>Отмена: лимит возвращается к прежней сумме, отменённая остаётся в истории.</summary>
    Task<JsonElement> CancelAsync(
        IUserCredential user,
        long treeId,
        long id,
        LimitAmountCancellation cancellation,
        CancellationToken cancellationToken = default);
}
