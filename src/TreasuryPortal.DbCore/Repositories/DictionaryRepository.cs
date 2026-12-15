using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="IDictionaryRepository"/>
/// <remarks>
/// Один класс на все простые справочники, но экземпляр — на каждый: имя сущности задаёт его
/// таблицу и функции (security_deal_type → csen.security_deal_type_list и т.д.). Экземпляры
/// создаёт <see cref="UOW.TreasuryUow"/>, по свойству на справочник.
///
/// Справочнику со своими полями и правилами (эмитенты с ЄДРПОУ и рейтингом) этот класс не нужен:
/// он заводится обычной сущностью — своим репозиторием от <see cref="EntityRepositoryCore"/>.
/// </remarks>
internal sealed class DictionaryRepository(PgDataSource dataSource, ISystemLog log, string entity)
    : EntityRepositoryCore(dataSource, log, entity), IDictionaryRepository
{
    public Task<JsonElement> GetListAsync(
        IUserCredential user, bool includeInactive = false, CancellationToken cancellationToken = default) =>
        GetListAsync(user, request: new { includeInactive }, cancellationToken: cancellationToken);

    public Task<JsonElement> SaveAsync(
        IUserCredential user, DictionaryItemDraft item, CancellationToken cancellationToken = default) =>
        SaveAsync(user, request: item, cancellationToken: cancellationToken);

    public Task<JsonElement> SetActiveAsync(
        IUserCredential user, long id, bool isActive, CancellationToken cancellationToken = default) =>
        CallAsync(
            user,
            Entity,
            isActive ? "activate" : "deactivate",
            function: $"{Entity}_set_active",
            request: new { id, isActive },
            ReadItem,
            cancellationToken);
}
