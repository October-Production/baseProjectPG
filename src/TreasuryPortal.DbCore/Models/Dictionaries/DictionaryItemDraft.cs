using System.ComponentModel.DataAnnotations;

namespace TreasuryPortal.DbCore.Models.Dictionaries;

/// <summary>
/// Значение СТАНДАРТНОГО справочника (код, название, «діє») на сохранение: тело POST
/// api/&lt;блок&gt;/dictionaries/&lt;справочник&gt;[/{id}] и запрос его функций _create и _update.
/// Признака «діє» здесь нет, как и в моделях остальных справочников: его отдаёт _list, а меняют
/// отдельно — POST …/{id}/deactivate и …/activate (функция _set_active).
///
/// Одна модель на все стандартные справочники: у них одинаковые поля и одинаковый контракт функций
/// (db/README.md, раздел 3), поэтому новому стандартному справочнику своя модель не нужна.
/// Справочнику, которому нужны свои поля, флаги или правила, заводят свою модель в папке его
/// блока — как <see cref="Securities.Dictionaries.SecurityDealTypeDraft"/>.
///
/// Здесь, в общей папке, — только общее для всех справочников. Справочник конкретного блока живёт
/// у блока (Models/&lt;блок&gt;/Dictionaries): так его имя остаётся коротким, а общая папка не
/// захламляется. Понадобится второму блоку — тогда его модель переезжает сюда.
/// </summary>
public sealed record DictionaryItemDraft : DictionaryDraft
{
    /// <summary>Код значения. У существующего значения не меняется.</summary>
    [Required(ErrorMessage = "Вкажіть код")]
    [StringLength(50, ErrorMessage = "Код — не довше 50 символів")]
    public string Code { get; init; } = "";

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";
}
