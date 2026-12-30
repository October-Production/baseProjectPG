using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Ввод чернетки в действие: тело POST api/limits/trees/{id}/activate и запрос
/// csen.limit_tree_activate.
/// </summary>
public sealed record LimitTreeActivation
{
    /// <summary>Id из адреса, из тела запроса не читается.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public long? Id { get; internal init; }

    /// <summary>Первый день действия. Прежняя редакция этого лимита действует по день накануне.</summary>
    [Required(ErrorMessage = "Вкажіть дату, з якої діє дерево")]
    public DateOnly? ValidFrom { get; init; }

    /// <summary>
    /// Версия чернетки, которую пользователь проверил. Она растёт от любой правки узла или суммы,
    /// поэтому в действие не попадёт то, чего он не видел.
    /// </summary>
    [Required(ErrorMessage = "Оновіть сторінку: невідомо, яку версію чернетки ви перевірили")]
    public int? Version { get; init; }
}
