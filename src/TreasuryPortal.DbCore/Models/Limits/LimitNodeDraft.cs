using System.ComponentModel.DataAnnotations;
using System.Text.Json.Serialization;

namespace TreasuryPortal.DbCore.Models.Limits;

/// <summary>
/// Вузол дерева вместе с его условиями: тело POST api/limits/trees/{treeId}/nodes[/{id}] и запрос
/// csen.limit_node_save. Условия приходят целиком и заменяют прежние.
/// </summary>
public sealed record LimitNodeDraft
{
    /// <summary>Id из адреса …/nodes/{id}, из тела запроса не читается. У нового узла пуст.</summary>
    [JsonIgnore(Condition = JsonIgnoreCondition.WhenWritingNull)]
    public long? Id { get; internal init; }

    /// <summary>Дерево из адреса, из тела запроса не читается.</summary>
    public long TreeId { get; internal init; }

    /// <summary>Узел, внутри которого действует этот. Пуст у корня — общего лимита дерева.</summary>
    public long? ParentId { get; init; }

    [Required(ErrorMessage = "Вкажіть назву")]
    [StringLength(250, ErrorMessage = "Назва — не довше 250 символів")]
    public string Name { get; init; } = "";

    /// <summary>
    /// Заполнен — сумма действует отдельно на каждое значение этого параметра: на каждого
    /// контрагента, на каждый ISIN. Пуст — одна сумма на весь узел.
    /// </summary>
    public long? PerParameterId { get; init; }

    /// <summary>«Враховувати / не враховувати» в лимитах выше.</summary>
    public bool CountsInParent { get; init; } = true;

    [StringLength(500, ErrorMessage = "Коментар — не довше 500 символів")]
    public string? Comment { get; init; }

    /// <summary>Какие угоди попадают в узел. Действуют все вместе, на параметр — одно условие.</summary>
    public IReadOnlyList<LimitConditionDraft> Conditions { get; init; } = [];

    /// <summary>Версия узла, которую видел пользователь. При создании пуста.</summary>
    public int? Version { get; init; }
}

/// <summary>
/// Условие узла. Какие поля заполнены, зависит от вида параметра: у LIST и TEXT — значения,
/// у RANGE — границы. Вид знает только база, поэтому и проверяет условие она.
/// </summary>
public sealed record LimitConditionDraft
{
    public long ParameterId { get; init; }

    /// <summary>true — подходят все значения, кроме перечисленных.</summary>
    public bool IsExcluded { get; init; }

    /// <summary>Коды значений: подходит любое из них.</summary>
    public IReadOnlyList<string>? Values { get; init; }

    /// <summary>Границы включительно; пустая — без ограничения с этой стороны.</summary>
    public int? NumberFrom { get; init; }

    public int? NumberTo { get; init; }
}
