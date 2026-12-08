# Transactions with FreeSql and CAP

## Background

CAP needs access to the database transaction so it can flush buffered messages to the broker after the commit. Most ORMs manage their own transactions. CAP integrates directly with ADO.NET and Entity Framework Core. The examples below use extensions to integrate CAP with FreeSql.

Both approaches use the same packages and service configuration.

Install the FreeSql packages.

```bash
dotnet add package FreeSql
dotnet add package FreeSql.DbContext
dotnet add package FreeSql.Provider.MySqlConnector
```

Install the CAP packages.

```bash
dotnet add package Savorboard.CAP.InMemoryMessageQueue
dotnet add package DotNetCore.CAP.MySql
dotnet add package DotNetCore.CAP.Dashboard
```

## Service Configuration

Add the MySQL connection string to `appsettings.json`.

```json
{
  "ConnectionStrings": {
    "MySql": "Data Source=localhost;Port=3306;User ID=root;Password=root;Initial Catalog=lincms;Charset=utf8mb4;SslMode=none;Max pool size=1;Connection LifeTime=20"
  }
}
```

Register FreeSql, its repositories, and the unit-of-work manager.

```csharp
 IConfigurationSection mysqlSelection = configuration.GetSection($"ConnectionStrings:MySql");
    IFreeSql fsql = new FreeSqlBuilder()
                .UseConnectionString(DataType.MySql,mysqlSelection.Value)
                .UseNameConvert(NameConvertType.PascalCaseToUnderscoreWithLower)
                .UseAutoSyncStructure(true)
                .UseMonitorCommand(cmd => { Trace.WriteLine(cmd.CommandText + ";"); })
                .Build();
    services.AddSingleton(fsql);
    services.AddFreeRepository();
    services.AddScoped<IUnitOfWorkManager, UnitOfWorkManager>();
```

Configure a message queue and an event store for CAP. This example uses an in-memory queue and `UseMySql` for storage. See [CAP MySQL storage](https://cap.dotnetcore.xyz/user-guide/zh/storage/mysql/).

```csharp
  services.AddCap(x =>
    {
        x.UseInMemoryMessageQueue();
        x.UseMySql(opt=>{
            //MySqlOptions
            opt.ConnectionString = mysqlSelection.Value;
        });
        // x.UseXXX ...
         x.UseDashboard();
    });
```

By default, the CAP dashboard is available at `http://localhost:<port>/cap`, using the application's port.

For `FreeSql.DbContext` 3.5.312, see the [legacy manager registration](../guide/unitofwork-manager.md#legacy-package-registration).

## Approach 1: Extend the CAP Transaction

```csharp
    public static class CapUnitOfWorkExtensions
    {
        public static void Flush(this ICapTransaction capTransaction)
        {
            capTransaction?.GetType().GetMethod("Flush", BindingFlags.Instance | BindingFlags.NonPublic)?.Invoke(capTransaction, null);
        }
        public static ICapTransaction BeginTransaction(this IUnitOfWork unitOfWork, ICapPublisher publisher, bool autoCommit = false)
        {
            var dbTransaction = unitOfWork.GetOrBeginTransaction();
            publisher.Transaction = ActivatorUtilities.CreateInstance<MySqlCapTransaction>(publisher.ServiceProvider);
            publisher.Transaction.DbTransaction = dbTransaction;
            publisher.Transaction.AutoCommit = autoCommit;
            return publisher.Transaction;
        }

        public static void Commit(this ICapTransaction capTransaction, IUnitOfWork unitOfWork)
        {
            unitOfWork.Commit();
            capTransaction.Flush();
        }
 }
```

The controller inserts a book and publishes a message in the same transaction.

```csharp
public class BookController : Controller
{
    [HttpGet("~/freesql/unitofwork")]
    public DateTime FreeSqlUnitOfWorkManagerTransaction([FromServices] IBaseRepository<Book> repo,
    [FromServices] IUnitOfWorkManager unitOfWorkManager,
    [FromServices] ICapPublisher capBus
    )
    {
        DateTime now = DateTime.Now;
        using (IUnitOfWork uow = unitOfWorkManager.Begin())
        {
            ICapTransaction trans = uow.BeginTransaction(capBus, false);

            repo.Insert(new Book()
            {
                Author = "Boss Ye",
                Title = "FreeSql Internals and Practical Examples",
                Summary = "Explore the FreeSql source code, learn how to use and extend FreeSql, and streamline everyday development."
            });

            capBus.Publish("freesql.time", now);
            trans.Commit(uow);
        }
        return now;
    }
    [NonAction]
    [CapSubscribe("freesql.time")]
    public void GetTime(DateTime time)
    {
        Console.WriteLine($"time:{time}");
    }
}

[Table(Name = "book")]
public class Book
{
   [Column(IsIdentity = true, IsPrimary = true)]
    public long Id { get; set; }

    [Column(StringLength = 30)]
    public string Author { get; set; }

    [Column(StringLength = 1000)]
    public string Summary { get; set; }

    [Column(StringLength = 50)]
    public string Title { get; set; }

}
```

## Approach 2: Wrap the FreeSql Unit of Work

```csharp
public class FreeSqlRepositoryPatternTransaction : CapTransactionBase
{
    public FreeSqlRepositoryPatternTransaction(IDispatcher dispatcher, IUnitOfWork uow) : base(dispatcher)
    {
        Uow = uow;
    }

    public IUnitOfWork Uow { get; }

    public override object? DbTransaction => Uow.GetOrBeginTransaction();

    public override void Commit()
    {
        Uow.Commit();
        Flush();
    }

    public override Task CommitAsync(CancellationToken cancellationToken = default)
    {
        throw new NotImplementedException();
    }

    public override void Rollback()
    {
        Uow.Rollback();
    }

    public override Task RollbackAsync(CancellationToken cancellationToken = default)
    {
        throw new NotImplementedException();
    }

    public override void Dispose()
    {
        Uow.Dispose();
    }
}

public static class Extensions
{
      // Adapt this extension to your application as needed. See the discussion linked below.
      public static ICapTransaction BeginTransaction(this IUnitOfWork unitOfWork, ICapPublisher publisher, bool autoCommit = false)
      {
            var dispatcher = publisher.ServiceProvider.GetRequiredService<IDispatcher>();
            var transaction = new FreeSqlRepositoryPatternTransaction(dispatcher, unitOfWork)
            {
                AutoCommit = autoCommit
            };
            return publisher.Transaction.Value = transaction;
      }
}
```

The controller uses the CAP transaction wrapper to commit the unit of work.

```csharp
[HttpGet("~/freesql/Withtransaction")]
public DateTime WithTransaction([FromServices] IBaseRepository<Book> repo,
[FromServices] IUnitOfWorkManager unitOfWorkManager,
[FromServices] ICapPublisher capBus
)
{
    DateTime now = DateTime.Now;
    using (IUnitOfWork uow = unitOfWorkManager.Begin())
    {
        ICapTransaction trans = uow.BeginTransaction(capBus, false);

        repo.Insert(new Book()
        {
            Author = "Boss Ye",
            Title = "FreeSql Internals and Practical Examples",
            Summary = "Explore the FreeSql source code, learn how to use and extend FreeSql, and streamline everyday development."
        });

        capBus.Publish("freesql.time", now);
        trans.Commit();
    }
    return now;
}
```

In the second approach, the transaction wrapper already holds the `IUnitOfWork`, so the caller simply calls `trans.Commit()`.

## References

- [Integrating CAP with FreeSql in Practice](https://www.cnblogs.com/igeekfan/p/cap_freesql_flush.html)
- [How to Integrate FreeSql and CAP](https://github.com/dotnetcore/FreeSql/discussions/1202)
