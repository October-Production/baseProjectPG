using System.Text.Json;
using TreasuryPortal.DbCore.Log.Abstract;
using TreasuryPortal.DbCore.Models.Abstract;
using TreasuryPortal.DbCore.Models.Dictionaries;
using TreasuryPortal.DbCore.Repositories.Abstract;

namespace TreasuryPortal.DbCore.Repositories;

/// <inheritdoc cref="IDictionaryRepository{TDraft}"/>
/// <remarks>
/// Один класс на все справочники, но экземпляр — на каждый: имя сущности задаёт его таблицу
/// и функции (security_portfolio → csen.security_portfolio_list, _create, _update), а TDraft —
/// его модель. Экземпляры создаёт <see cref="UOW.TreasuryUow"/>, по свойству на справочник.
///
/// Справочнику, которому нужно больше трёх функций (своя выборка, своя проверка), заводят свой
/// репозиторий от этого класса или от <see cref="EntityRepositoryCore"/> — как любой сущности.
/// </remarks>
internal class DictionaryRepository<TDraft>(PgDataSource dataSource, ISystemLog log, string entity)
    : EntityRepositoryCore(dataSource, log, entity), IDictionaryRepository<TDraft>
    where TDraft : DictionaryDraft
{
    public Task<JsonElement> GetListAsync(IUserCredential user, CancellationToken cancellationToken = default) =>
        GetListAsync(user, request: null, cancellationToken: cancellationToken);

    public Task<JsonElement> CreateAsync(
        IUserCredential user, TDraft item, CancellationToken cancellationToken = default) =>
        CreateAsync(user, request: item, cancellationToken: cancellationToken);

    public Task<JsonElement> UpdateAsync(
        IUserCredential user, long id, TDraft item, CancellationToken cancellationToken = default) =>
        UpdateAsync(user, request: item.WithId(id), cancellationToken: cancellationToken);
}
