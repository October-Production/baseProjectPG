using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models.Dictionaries;
using TreasuryPortal.DbCore.Repositories.Abstract;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Securities.Dictionaries;

/// <summary>
/// СТАНДАРТНЫЕ справочники блока «Цінні папери» — те, у которых только код, название и «діє»:
/// одна модель <see cref="DictionaryItemDraft"/> и одинаковые функции
/// csen.&lt;справочник&gt;_list, _create, _update, _set_active (db/README.md, раздел 3).
/// Новый стандартный справочник — строка в <see cref="RepositoryFor"/>, свой контроллер ему не нужен.
///
/// Справочник со своими полями и флагами — свой контроллер рядом, со своим адресом
/// (<see cref="SecurityDealTypeController"/>). Литерный адрес главнее шаблона {dictionary},
/// поэтому запросы к нему сюда не попадают. Чужой адрес — 404: право этого блока не открывает
/// справочники других частей портала.
///
/// Пускает пара прав «Довідники» блока: читать могут обе, менять — только Write. Все изменения —
/// POST, как во всём портале: PUT и DELETE на IIS может перехватить WebDAV.
/// Новый блок со стандартными справочниками = копия этого контроллера: свой адрес, свои права,
/// свои строки в <see cref="RepositoryFor"/>.
/// </summary>
[Route("api/securities/dictionaries/{dictionary}")]
[AuthorizePerm(AppPermissions.SecurityDictionaryRead, AppPermissions.SecurityDictionaryWrite)]
public sealed class SecurityDictionaryController(ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>GET api/securities/dictionaries/{dictionary} — все значения, включая неактивные.</summary>
    [HttpGet]
    public async Task<IActionResult> GetAllAsync(string dictionary, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.GetAllAsync(Me, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/securities/dictionaries/{dictionary} — новое значение.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> CreateAsync(
        string dictionary, [FromBody] DictionaryItemDraft item, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.CreateAsync(Me, item, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/securities/dictionaries/{dictionary}/{id} — правка значения.</summary>
    [HttpPost("{id:long}")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> UpdateAsync(
        string dictionary, long id, [FromBody] DictionaryItemDraft item, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.UpdateAsync(Me, id, item, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/securities/dictionaries/{dictionary}/{id}/deactivate — убрать из выпадающих списков.</summary>
    [HttpPost("{id:long}/deactivate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public Task<IActionResult> DeactivateAsync(string dictionary, long id, CancellationToken cancellationToken) =>
        SetActiveAsync(dictionary, id, isActive: false, cancellationToken);

    /// <summary>POST api/securities/dictionaries/{dictionary}/{id}/activate — вернуть в действующие.</summary>
    [HttpPost("{id:long}/activate")]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public Task<IActionResult> ActivateAsync(string dictionary, long id, CancellationToken cancellationToken) =>
        SetActiveAsync(dictionary, id, isActive: true, cancellationToken);

    /// <summary>
    /// Стандартные справочники блока: адрес → свой репозиторий, то есть своя таблица и свои функции.
    /// Тот же адрес — у вкладки на клиенте (features/securities/data/security-dictionaries.api.ts).
    /// </summary>
    private IDeactivatableDictionaryRepository<DictionaryItemDraft>? RepositoryFor(string dictionary) =>
        dictionary switch
        {
            "security-types" => Uow.SecurityTypes,
            _ => null,
        };

    private async Task<IActionResult> SetActiveAsync(
        string dictionary, long id, bool isActive, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.SetActiveAsync(Me, id, isActive, cancellationToken))
            : UnknownDictionary(dictionary);

    private ObjectResult UnknownDictionary(string dictionary) =>
        Problem(
            detail: $"Довідника «{dictionary}» немає в розділі «Цінні папери»",
            statusCode: StatusCodes.Status404NotFound);
}
