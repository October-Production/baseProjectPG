using System.ComponentModel.DataAnnotations;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Отмена суммы: тело POST api/limits/trees/{treeId}/amounts/{id}/cancel и запрос
/// csen.limit_amount_cancel.
/// </summary>
public sealed record LimitAmountCancellation
{
    /// <summary>Id из адреса, из тела запроса не читается.</summary>
    public long Id { get; internal init; }

    /// <summary>Дерево из адреса, из тела запроса не читается.</summary>
    public long TreeId { get; internal init; }

    /// <summary>
    /// Причина. Обязательна, если дерево уже введено в действие; в чернетке сумма просто
    /// удаляется. Различает эти случаи база.
    /// </summary>
    [StringLength(500, ErrorMessage = "Причина — не довше 500 символів")]
    public string? Reason { get; init; }
}
