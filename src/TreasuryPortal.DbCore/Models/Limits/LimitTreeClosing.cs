using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Закрытие лимита без замены: тело POST api/limits/trees/{id}/close и запрос csen.limit_tree_close.
/// </summary>
public sealed record LimitTreeClosing
{
    /// <summary>Id из адреса, из тела запроса не читается.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public long? Id { get; internal init; }

    /// <summary>Последний день, когда лимит ещё действует.</summary>
    [Required(ErrorMessage = "Вкажіть останній день дії")]
    public DateOnly? ValidTo { get; init; }
}
