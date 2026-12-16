using System.ComponentModel.DataAnnotations;
using TreasuryPortal.DbCore.Models.Dictionaries;

namespace TreasuryPortal.DbCore.Models.Securities.Dictionaries;

/// <summary>
/// Портфель цінних паперів: тело POST api/securities/dictionaries/portfolios[/{id}] и запрос
/// csen.security_portfolio_create / _update.
///
/// Справочник БЕЗ деактивации: набор портфелей задаёт учётная политика, из употребления их не
/// выводят. Поэтому у него нет функции _set_active, а в <see cref="UOW.Abstract.ITreasuryUow"/>
/// он — просто IDictionaryRepository: вызвать деактивацию у него не даст компилятор.
/// </summary>
public sealed record SecurityPortfolioDraft : DictionaryDraft
{
    /// <summary>Код, которым портфель записан в угодах. У существующего значения не меняется.</summary>
    [Required(ErrorMessage = "Вкажіть код")]
    [RegularExpression("^[A-Z0-9_]{1,20}$", ErrorMessage = "Код — до 20 великих латинських літер, цифр або _")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>
    /// Бізнес-модель МСФЗ 9: AC — амортизована собівартість, FVOCI — справедлива вартість через
    /// інший сукупний дохід, FVTPL — справедлива вартість через прибуток або збиток.
    /// </summary>
    [AllowedValues("AC", "FVOCI", "FVTPL", ErrorMessage = "Оберіть категорію МСФЗ 9: AC, FVOCI або FVTPL")]
    public string IfrsCategory { get; init; } = "";
}
