using System.ComponentModel.DataAnnotations;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Models.Securities.Dictionaries;

/// <summary>
/// Тип угоди з цінними паперами: тело POST api/securities/dictionaries/deal-types[/{id}] и запрос
/// csen.security_deal_type_create / _update. Справочник деактивируемый.
///
/// Оба доп. поля управляют окном новой угоди: <see cref="SettlementDays"/> подставляет дату
/// розрахунків, <see cref="RequiresCounterparty"/> решает, есть ли поле контрагента.
/// </summary>
public sealed record SecurityDealTypeDraft : DictionaryDraft
{
    /// <summary>Код, которым тип записан в угодах. У существующего значения не меняется.</summary>
    [Required(ErrorMessage = "Вкажіть код")]
    [RegularExpression("^[A-Z0-9_]{1,20}$", ErrorMessage = "Код — до 20 великих латинських літер, цифр або _")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>Через сколько дней после угоди расчёты: T+N.</summary>
    [Range(0, 30, ErrorMessage = "Строк розрахунків — від 0 до 30 днів")]
    public int SettlementDays { get; init; }

    /// <summary>
    /// Нужен ли угоде контрагент. Нет — окно угоди не показывает его поле, а csen.security_deal_save
    /// его не требует: при погашении деньги платит эмитент.
    /// </summary>
    public bool RequiresCounterparty { get; init; }
}
