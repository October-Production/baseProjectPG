using System.Text.Json;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Limits;

namespace TreasuryPortal.DbCore.Repositories.Abstract;

/// <summary>
/// Вузли дерева лімітів: функции csen.limit_node_*. Все работают только с чернеткой. Чтения здесь
/// нет — узлы приходят вместе с деревом (<see cref="ILimitTreeRepository.GetAsync"/>).
/// </summary>
public interface ILimitNodeRepository
{
    /// <summary>Новый узел внутри ParentId.</summary>
    Task<JsonElement> CreateAsync(
        IUserCredential user, long treeId, LimitNodeDraft node, CancellationToken cancellationToken = default);

    /// <summary>Правка узла; другой ParentId — перенос вместе со всей веткой.</summary>
    Task<JsonElement> UpdateAsync(
        IUserCredential user, long treeId, long id, LimitNodeDraft node, CancellationToken cancellationToken = default);

    /// <summary>Поменять местами с соседом сверху или снизу.</summary>
    Task<JsonElement> MoveAsync(
        IUserCredential user, long treeId, long id, bool up, CancellationToken cancellationToken = default);

    /// <summary>Удалить узел вместе со всеми, кто под ним.</summary>
    Task<JsonElement> DeleteAsync(
        IUserCredential user, long treeId, long id, CancellationToken cancellationToken = default);
}
