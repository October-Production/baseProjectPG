using System.ComponentModel.DataAnnotations;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Новая сумма узла: тело POST api/limits/trees/{treeId}/amounts и запрос csen.limit_amount_create.
///
/// Правки у суммы нет: другая сумма — это новая запись со своей датой и решением, а ошибочную
/// отменяют. Так видно, какой лимит действовал в любой день и кто его ввёл.
/// </summary>
public sealed record LimitAmountDraft : IValidatableObject
{
    /// <summary>Дерево из адреса, из тела запроса не читается.</summary>
    public long TreeId { get; internal init; }

    [Range(1, long.MaxValue, ErrorMessage = "Оберіть вузол")]
    public long NodeId { get; init; }

    /// <summary>
    /// Индивидуальная сумма у узла «окремо на кожного»: код контрагента, ISIN. Пусто — общая.
    /// </summary>
    [StringLength(50, ErrorMessage = "Значення — не довше 50 символів")]
    public string? MemberCode { get; init; }

    /// <summary>В валюте дерева. Ноль — запрет: ничего нельзя.</summary>
    [Required(ErrorMessage = "Вкажіть суму")]
    [Range(0, 10_000_000_000_000d, ErrorMessage = "Сума — від 0 до 10 000 000 000 000")]
    public decimal? Amount { get; init; }

    [Required(ErrorMessage = "Вкажіть, з якої дати діє сума")]
    public DateOnly? ValidFrom { get; init; }

    /// <summary>
    /// Пусто — основная сумма, действует до следующей. Заполнен — тимчасова: действует только
    /// в этот период и важнее основной.
    /// </summary>
    public DateOnly? ValidTo { get; init; }

    /// <summary>Учитывать ли индивидуальную сумму в лимитах выше.</summary>
    public bool CountsInParent { get; init; } = true;

    /// <summary>Решение, по которому вводится сумма: номер и дата.</summary>
    [Required(ErrorMessage = "Вкажіть підставу: номер і дату рішення")]
    [StringLength(500, ErrorMessage = "Підстава — не довше 500 символів")]
    public string Basis { get; init; } = "";

    public IEnumerable<ValidationResult> Validate(ValidationContext validationContext)
    {
        if (ValidFrom is { } from && ValidTo is { } to && to < from)
        {
            yield return new ValidationResult("Кінець періоду раніше за початок", [nameof(ValidTo)]);
        }
    }
}
