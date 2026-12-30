using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Dictionaries;
using TreasuryPortal.DbCore.Repositories.Abstract;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Limits;

/// <summary>
/// Стандартные справочники блока «Ліміти»: підрозділи, групи контрагентів, країни. Устроен так же,
/// как <see cref="Securities.Dictionaries.SecurityDictionaryController"/>, — свои адрес, права
/// и строки в <see cref="RepositoryFor"/>. Чужой адрес — 404.
///
/// Здесь их только правят. Окна лимитов берут значения вместе с параметрами
/// (csen.limit_parameter_list) — под правами самих лимитов.
/// </summary>
[Route("api/limits/dictionaries/{dictionary}")]
[AuthorizePerm(AppPermissions.LimitDictionaryRead, AppPermissions.LimitDictionaryWrite)]
public sealed class LimitDictionaryController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET api/limits/dictionaries/{dictionary} — все значения, включая неактивные.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(string dictionary, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.GetAllAsync(Me, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/limits/dictionaries/{dictionary} — новое значение.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.LimitDictionaryWrite)]
    public async Task<IActionResult> CreateAsync(
        string dictionary, [FromBody] DictionaryItemDraft item, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.CreateAsync(Me, item, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/limits/dictionaries/{dictionary}/{id} — правка значения.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.LimitDictionaryWrite)]
    public async Task<IActionResult> UpdateAsync(
        string dictionary, long id, [FromBody] DictionaryItemDraft item, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.UpdateAsync(Me, id, item, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/limits/dictionaries/{dictionary}/{id}/deactivate — не предлагать для новых условий.</summary>
    [HttpPost("{id:long}/deactivate")]
    [AuthorizePerm(AppPermissions.LimitDictionaryWrite)]
    public Task<IActionResult> DeactivateAsync(string dictionary, long id, CancellationToken cancellationToken) =>
        SetActiveAsync(dictionary, id, isActive: false, cancellationToken);

    /// <summary>POST api/limits/dictionaries/{dictionary}/{id}/activate — вернуть в действующие.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.LimitDictionaryWrite)]
    public Task<IActionResult> ActivateAsync(string dictionary, long id, CancellationToken cancellationToken) =>
        SetActiveAsync(dictionary, id, isActive: true, cancellationToken);

    /// <summary>
    /// Адрес → репозиторий справочника. Тот же адрес — у вкладки на клиенте
    /// (features/limits/data/limit-dictionaries.api.ts).
    /// </summary>
    private IDeactivatableDictionaryRepository<DictionaryItemDraft>? RepositoryFor(string dictionary) =>
        dictionary switch
        {
            "departments" => Uow.Departments,
            "counterparty-groups" => Uow.CounterpartyGroups,
            "countries" => Uow.Countries,
            _ => null,
        };

    private async Task<IActionResult> SetActiveAsync(
        string dictionary, long id, bool isActive, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.SetActiveAsync(Me, id, isActive, cancellationToken))
            : UnknownDictionary(dictionary);

    private ObjectResult UnknownDictionary(string dictionary) =>
        Problem(
            detail: $"Довідника «{dictionary}» немає в розділі «Ліміти»",
            statusCode: StatusCodes.Status404NotFound);
}
