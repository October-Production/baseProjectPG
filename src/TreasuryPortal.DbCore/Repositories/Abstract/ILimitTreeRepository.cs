using System.Text.Json;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Дерева лімітів: функции csen.limit_tree_* (db/README.md, раздел 8).
///
/// Одна запись — одна редакция дерева. Структуру правят только в чернетці, её вводят в действие
/// с даты; чтобы поменять действующее дерево, снимают с него новую чернетку. Узлы и суммы — в
/// соседних репозиториях: <see cref="ILimitNodeRepository"/>, <see cref="ILimitAmountRepository"/>.
/// </summary>
public interface ILimitTreeRepository
{
    /// <summary>Чернетки, действующие и запланированные; с includeClosed — и прошлые редакции.</summary>
    Task<JsonElement> GetListAsync(
        IUserCredential user, bool includeClosed, CancellationToken cancellationToken = default);

    /// <summary>
    /// Дерево целиком: узлы, условия, суммы и замечания проверки. onDate — на какой день показать
    /// суммы; пусто — на сегодня, а у запланированной редакции — на её первый день.
    /// </summary>
    Task<JsonElement> GetAsync(
        IUserCredential user, long id, DateOnly? onDate, CancellationToken cancellationToken = default);

    /// <summary>Новое дерево — чернетка с одним корнем или с копией чужой структуры.</summary>
    Task<JsonElement> CreateAsync(
        IUserCredential user, LimitTreeDraft tree, CancellationToken cancellationToken = default);

    /// <summary>Правка «шапки» чернетки.</summary>
    Task<JsonElement> UpdateAsync(
        IUserCredential user, long id, LimitTreeDraft tree, CancellationToken cancellationToken = default);

    /// <summary>
    /// Новая редакция: чернетка с теми же узлами, условиями и суммами. Чернетка у лимита одна —
    /// если она уже есть, вернётся её id.
    /// </summary>
    Task<JsonElement> ReviseAsync(IUserCredential user, long id, CancellationToken cancellationToken = default);

    /// <summary>Ввод чернетки в действие с даты.</summary>
    Task<JsonElement> ActivateAsync(
        IUserCredential user, long id, LimitTreeActivation activation, CancellationToken cancellationToken = default);

    /// <summary>Вернуть в чернетки редакцию, которая ещё не начала действовать.</summary>
    Task<JsonElement> RecallAsync(IUserCredential user, long id, CancellationToken cancellationToken = default);

    /// <summary>Закрыть лимит без замены.</summary>
    Task<JsonElement> CloseAsync(
        IUserCredential user, long id, LimitTreeClosing closing, CancellationToken cancellationToken = default);

    /// <summary>Удалить чернетку. Введённая в действие редакция не удаляется никогда.</summary>
    Task<JsonElement> DeleteAsync(IUserCredential user, long id, CancellationToken cancellationToken = default);
}
