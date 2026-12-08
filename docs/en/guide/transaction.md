# Transaction

::: code-tabs

@tab:active .NET CLI

```bash
dotnet add package FreeSql.DbContext
```

@tab Package Manager

```bash
Install-Package FreeSql.DbContext
```

:::

## 1. Regular Transactions

`UnitOfWork` is a wrapper around the `DbTransaction` object, making it convenient to carry private data.

```csharp
using (var uow = fsql.CreateUnitOfWork())
{
    await uow.Orm.Insert(item).ExecuteAffrowsAsync(); // uow.Orm API is the same as IFreeSql
    await uow.Orm.Ado.ExecuteNoneQueryAsync(sql);

    await fsql.Insert(item)... // Error, not within the same transaction

    var repo = uow.GetRepository<Song>(); // Repository CRUD
    await repo.InsertAsync(item);

    uow.Commit();
}
```

> Tip: Within the `uow` scope, try not to use the `fsql` object to avoid not being in the same transaction.

In an application without dependency injection, create a `UnitOfWorkManager` to manage nested units of work.

```csharp
using (var uowManager = new UnitOfWorkManager(fsql))
{
    using (var uow = uowManager.Begin())
    {
        using (var uow2 = uowManager.Begin()) // Same transaction as uow
        {
            uow2.Commit(); // Transaction not yet committed
        }
        uow.Commit(); // Commit the transaction
    }
}
```

## 2. Repository Transactions (Dependency Injection)

This example uses ASP.NET Core on .NET 6 or later. For an older .NET Framework project, see the [synchronous transaction example](unitofwork-manager.md#older-net-framework-example).

See the [setup for `TransactionalAttribute`](unitofwork-manager.md#step-2-introduce-dynamic-proxy-library) for the attribute used in this example.

```csharp
var builder = WebApplication.CreateBuilder(args);
Func<IServiceProvider, IFreeSql> fsqlFactory = r =>
{
    IFreeSql fsql = new FreeSql.FreeSqlBuilder()
        .UseConnectionString(FreeSql.DataType.Sqlite, @"Data Source=freedb.db")
        .UseMonitorCommand(cmd => Console.WriteLine($"Sql：{cmd.CommandText}"))
        .Build();
    return fsql;
};
builder.Services.AddSingleton<IFreeSql>(fsqlFactory);

builder.Services.AddFreeRepository();
builder.Services.AddScoped<IUnitOfWorkManager, UnitOfWorkManager>();
builder.Services.AddScoped<SongService>();
WebApplication app = builder.Build();


public class SongService
{
    readonly IBaseRepository<Song> _songRepository;
    readonly IBaseRepository<Detail> _detailRepository;
    readonly IUnitOfWorkManager _unitOfWorkManager;

    public SongService(
        IBaseRepository<Song> songRepository,
        IBaseRepository<Detail> detailRepository,
        IUnitOfWorkManager unitOfWorkManager)
    {
        _songRepository = songRepository;
        _detailRepository = detailRepository;
        _unitOfWorkManager = unitOfWorkManager;
    }

    [Transactional]
    async public Task Test1()
    {
        // All injected repository objects are within the same transaction
        await _songRepository.InsertAsync(xxx1);
        await _detailRepository.DeleteAsync(xxx2);
        this.Test2();
    }

    [Transactional(Propagation = Propagation.Nested)]
    public void Test2() // Nested transaction
    {
    }

    public async Task Test3()
    {
        using (var uow = _unitOfWorkManager.Begin())
        {
            await _songRepository.InsertAsync(xxx1);
            await _detailRepository.DeleteAsync(xxx2);
            uow.Commit();
        }
    }
}
```

For transaction propagation across methods, see [UnitOfWork Manager](unitofwork-manager.md).

## 3. Same-Thread Transactions

Same-thread transactions are built into FreeSql.dll, managed by `fsql.Transaction` for committing and rolling back transactions (Note: does not support asynchronous operations).

A user purchases a product worth 100 yuan: deduct balance, deduct inventory.

```csharp
fsql.Transaction(() =>
{
    // fsql.Ado.TransactionCurrentThread gets the current transaction object

    var affrows = fsql.Update<User>()
        .Set(a => a.Wealth - 100)
        .Where(a => a.Wealth >= 100).ExecuteAffrows();
        // Ensure user balance does not become negative

    // Throw exception to roll back the transaction and exit
    if (affrows < 1) throw new Exception("User balance insufficient");

    affrows = fsql.Update<Goods>()
        .Set(a => a.Stock - 1)
        .Where(a => a.Stock >= 1).ExecuteAffrows();

    if (affrows < 1) throw new Exception("Product stock insufficient");
});
```

Same-thread transactions are simple to use but have some limitations:

- The transaction object is bound to the thread, and only one transaction connection can be opened per thread; nested transactions use the same transaction.

- Code within the transaction body cannot switch threads, so no asynchronous methods can be used, including asynchronous database methods provided by FreeSql (but any synchronous CRUD methods can be used).

## 4. Pessimistic Lock

```csharp
var user = fsql.Select<User>().ForUpdate(true).Where(a => a.Id == 1).ToOne();
// SELECT ... FROM User a for update nowait
```

The `for update` syntax is common in Oracle/PostgreSQL/MySQL. We have provided special adaptation for SqlServer, and the executed SQL statement is roughly as follows:

```sql
SELECT ... FROM [User] a With(UpdLock, RowLock, NoWait)
```

## 5. External Transactions

Pass an existing `DbTransaction` to `fsql.CreateUnitOfWork(tran)` to share it with FreeSql. The repositories and `Orm` obtained from that unit of work use the supplied transaction. `uow.Commit()` only triggers FreeSql events. The caller commits the database transaction with `tran.Commit()`.

```csharp
using (var conn = new SqlConnection("..."))
{
    conn.Open();
    using (var tran = conn.BeginTransaction())
    {
        // 1. Run ADO.NET or Dapper operations in the transaction.
        // command.Transaction = tran;
        // command.ExecuteNonQuery();

        // 2. Wrap the existing transaction in a FreeSql unit of work.
        using (var uow = fsql.CreateUnitOfWork(tran))
        {
            var repo = uow.GetRepository<MyEntity>();
            repo.Insert(new MyEntity { Name = "FreeSql Insert" });

            // You can also call the ORM directly through the unit of work.
            uow.Orm.Insert(new MyEntity { Name = "Direct Orm Insert" }).ExecuteAffrows();

            uow.Commit();
        }

        // 3. Commit the database transaction.
        tran.Commit();
    }
}
```
