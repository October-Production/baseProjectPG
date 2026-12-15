using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.Repositories.Abstract;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers;

/// <summary>
/// Довідники блоку «Цінні папери»: все значения вместе с неактивными, добавление, правка и
/// деактивация. Удаления нет намеренно — на значения ссылаются угоди.
///
/// Каждый справочник живёт в своей таблице со своими функциями, и адрес здесь ведёт к своему
/// репозиторию (<see cref="RepositoryFor"/>) — общего списка справочников нет. Чужой адрес — 404,
/// поэтому право этого блока не открывает правку справочников других частей портала.
///
/// Справочники сейчас разложены по частям портала. Если другой части понадобится этот же
/// справочник, её контроллер возьмёт то же свойство ITreasuryUow — таблица и функции у него
/// те же. Новый блок со своими справочниками = копия этого контроллера: свой адрес, свои права,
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
            ? CheckResultForErrors(await repository.GetListAsync(Me, includeInactive: true, cancellationToken))
            : UnknownDictionary(dictionary);

    /// <summary>POST api/securities/dictionaries/{dictionary} — новое значение (без id) или правка.</summary>
    [HttpPost]
    [AuthorizePerm(AppPermissions.SecurityDictionaryWrite)]
    public async Task<IActionResult> SaveAsync(
        string dictionary, [FromBody] DictionaryItemDraft item, CancellationToken cancellationToken) =>
        RepositoryFor(dictionary) is { } repository
            ? CheckResultForErrors(await repository.SaveAsync(Me, item, cancellationToken))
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
    /// Справочники блока: адрес → свой репозиторий, то есть своя таблица и свои функции.
    /// Те же адреса — во вкладках экрана (features/securities/data/security-dictionaries.ts).
    /// </summary>
    private IDictionaryRepository? RepositoryFor(string dictionary) => dictionary switch
    {
        "security-types" => Uow.SecurityTypes,
        "deal-types" => Uow.SecurityDealTypes,
        "counterparties" => Uow.Counterparties,
        "currencies" => Uow.Currencies,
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
