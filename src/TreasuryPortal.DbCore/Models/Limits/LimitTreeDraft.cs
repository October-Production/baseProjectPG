using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Дерево лімітів: тело POST api/limits/trees[/{id}] и запрос csen.limit_tree_create / _update.
///
/// Это только «шапка»: что дерево считает и в какой валюте. Узлы с условиями и суммы сохраняются
/// отдельно — <see cref="LimitNodeDraft"/> и <see cref="LimitAmountDraft"/>.
/// </summary>
public sealed record LimitTreeDraft
{
    /// <summary>Id из адреса …/{id}, из тела запроса не читается. У нового дерева пуст.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public long? Id { get; internal init; }

    /// <summary>Код лимита, общий для всех его редакций. У существующего дерева не меняется.</summary>
    [Required(ErrorMessage = "Вкажіть код")]
    [RegularExpression("^[A-Z0-9_]{1,30}$", ErrorMessage = "Код — до 30 великих латинських літер, цифр або _")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    [StringLength(500, ErrorMessage = "Опис — не довше 500 символів")]
    public string? Description { get; init; }

    /// <summary>Код из справочника currency: в этой валюте заданы все суммы дерева.</summary>
    [Required(ErrorMessage = "Оберіть валюту")]
    [StringLength(3, MinimumLength = 3, ErrorMessage = "Валюта — трилітерний код")]
    public string Currency { get; init; } = "";

    /// <summary>Что суммировать: NOMINAL — номинал бумаг, DEAL_AMOUNT — сумму угоди.</summary>
    [AllowedValues("NOMINAL", "DEAL_AMOUNT", ErrorMessage = "Оберіть, що рахувати: номінал або суму угоди")]
    public string Measure { get; init; } = "";

    /// <summary>По какому курсу переводить: CURRENT — на дату расчёта, PURCHASE — на дату покупки.</summary>
    [AllowedValues("CURRENT", "PURCHASE", ErrorMessage = "Оберіть курс: поточний або на дату купівлі")]
    public string RateMode { get; init; } = "";

    /// <summary>Только у нового дерева: откуда взять узлы и условия. Суммы не копируются.</summary>
    public long? CopyFromId { get; init; }

    /// <summary>Версия, которую видел пользователь. При создании пуста.</summary>
    public int? Version { get; init; }
}
