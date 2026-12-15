using System.Text.Json;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.Models.Abstract;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Простые справочники портала — код, название и признак «действует»: валюты, типы бумаг,
/// контрагенты. Один репозиторий на все такие справочники — они читаются и правятся по имени
/// (<see cref="DictionaryNames"/>).
///
/// Удаления нет намеренно: на значение справочника ссылаются документы, поэтому его можно
/// только деактивировать — из выпадающих списков оно пропадёт, а в старых документах останется.
/// </summary>
public interface IDictionaryRepository
{
    /// <summary>Действующие значения одного справочника — для выпадающего списка.</summary>
    Task<JsonElement> GetListAsync(
        IUserCredential user, string dictionaryName, CancellationToken cancellationToken = default);

    /// <summary>
    /// Несколько справочников за один вызов, только действующие значения: карточке сущности их
    /// нужно сразу три-четыре, и запрашивать каждый отдельно — это лишний round trip и лишняя
    /// строка в журнале. Возвращает объект, где ключ — имя справочника.
    /// </summary>
    Task<JsonElement> GetListsAsync(
        IUserCredential user, IEnumerable<string> dictionaryNames, CancellationToken cancellationToken = default);

    /// <summary>Все значения справочника вместе с неактивными — для экрана правки.</summary>
    Task<JsonElement> GetAllAsync(
        IUserCredential user, string dictionaryName, CancellationToken cancellationToken = default);

    /// <summary>Добавление (без Id) или правка значения: csen.dictionary_save.</summary>
    Task<JsonElement> SaveAsync(
        IUserCredential user, string dictionaryName, DictionaryItemDraft item, CancellationToken cancellationToken = default);

    /// <summary>Деактивация значения или возврат в действующие: csen.dictionary_set_active.</summary>
    Task<JsonElement> SetActiveAsync(
        IUserCredential user, string dictionaryName, long id, bool isActive, CancellationToken cancellationToken = default);
}
