using Microsoft.AspNetCore.Mvc;
using TreasuryPortal.DbCore.UOW.Abstract;
using TreasuryPortal.Integrations.Services.Securities;
using TreasuryPortal.Integrations.Services.Securities.Abstract;
using TreasuryPortal.Web.Auth;
using TreasuryPortal.Web.Configuration.Abstract;
using TreasuryPortal.Web.Controllers.Base;

namespace TreasuryPortal.Web.Controllers.Securities;

/// <summary>
/// Довідник цінних паперів. Данные — из другой системы через <see cref="ISecuritiesService"/>,
/// как у <see cref="B2Controller"/>: контроллер только передаёт параметры, а сбой той стороны
/// ApiExceptionHandler превращает в 502 или 504 с понятным текстом.
///
/// Справочник только читается, поэтому оба права пункта меню пускают к одному и тому же.
///
/// Типы и валюты бумаг ведёт не внешняя система, а наша база — справочники блока. Перечни для
/// формы поиска и названия для подписей экран берёт из <see cref="GetLookupsAsync"/>, а ищет по
/// выбранным кодам внешняя система: они уходят параметрами её запроса (<see cref="SearchAsync"/>).
/// </summary>
[Route("api/securities/catalog")]
[AuthorizePerm(AppPermissions.SecurityRead, AppPermissions.SecurityWrite)]
public sealed class SecurityCatalogController(
    ISecuritiesService securities, ITreasuryUow uow, ISettingsHolder settings, CurrentUser currentUser)
    : ControllerCore(uow, settings, currentUser)
{
    /// <summary>
    /// GET api/securities/catalog?type=OVDP&amp;currency=UAH&amp;activeOnly=true — поиск в переліку.
    /// Условия — коды из справочников нашей базы; отбирает по ним внешняя система. Пустые условия
    /// не ограничивают, неверный код — 400 ещё до вызова сервиса (атрибуты <see cref="SecuritySearch"/>).
    /// </summary>
    [HttpGet]
    public Task<IReadOnlyList<Security>> SearchAsync(
        [FromQuery] SecuritySearch? search, CancellationToken cancellationToken) =>
        securities.SearchAsync(Me, search ?? new SecuritySearch(), cancellationToken);

    /// <summary>
    /// GET api/securities/catalog/lookups — справочники для фильтров и подписей довідника ЦП:
    /// { "securityTypes", "currencies" }. Вместе с неактивными: бумаги во внешней системе остаются
    /// и после того, как их тип у нас деактивировали, — подпись и фильтр нужны и им.
    /// Литерный адрес главнее шаблона {isin}, поэтому «lookups» за ISIN не примут.
    /// </summary>
    [HttpGet("lookups")]
    public async Task<IActionResult> GetLookupsAsync(CancellationToken cancellationToken) =>
        CheckResultsForErrors(
            ("securityTypes", await Uow.SecurityTypes.GetAllAsync(Me, cancellationToken)),
            ("currencies", await Uow.Currencies.GetAllAsync(Me, cancellationToken)));

    /// <summary>GET api/securities/catalog/{isin} — картка паперу.</summary>
    [HttpGet("{isin}")]
    public async Task<ActionResult<SecurityCard>> GetCardAsync(string isin, CancellationToken cancellationToken)
    {
        var card = await securities.GetCardAsync(Me, isin.Trim().ToUpperInvariant(), cancellationToken);
        if (card is null)
        {
            return Problem(
                detail: $"Цінний папір {isin} не знайдено в довіднику",
                statusCode: StatusCodes.Status404NotFound);
        }

        return card;
    }
}
