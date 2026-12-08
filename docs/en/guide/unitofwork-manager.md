# UnitOfWork Manager ✨

Use dependency injection and attributes to manage transactions in ASP.NET Core. For older .NET Framework projects, see the synchronous example below.

> Use `IUnitOfWorkManager` to manage units of work and transactions for bound repositories.

It supports six propagation modes, making cross-method transactions very convenient, supporting both synchronous and asynchronous operations:

- **Required**: Creates a new transaction if none exists; if a transaction exists, it joins that transaction. This is the default choice.
- **Supports**: Supports the current transaction; if no transaction exists, it executes as a non-transactional method.
- **Mandatory**: Uses the current transaction; throws an exception if no current transaction exists.
- **NotSupported**: Executes as a non-transactional operation; if a transaction exists, it suspends the current transaction.
- **Never**: Executes as a non-transactional operation; throws an exception if a transaction exists.
- **Nested**: Executes in a nested transaction mode.

The final transaction code looks like this:

```csharp
public class SongService
{
    readonly IBaseRepository<Song> _songRepository;
    readonly IBaseRepository<Detail> _detailRepository;

    public SongService(IBaseRepository<Song> songRepository, IBaseRepository<Detail> detailRepository)
    {
        _songRepository = songRepository;
        _detailRepository = detailRepository;
    }

    [Transactional]
    async public Task Test1()
    {
        // All injected repository objects are within the same transaction
        await _songRepository.InsertAsync(xxx1);
        await _detailRepository.DeleteAsync(xxx2);
        this.Test2();
    }
}
```

## Step 1: Dependency Injection and Middleware

This example uses ASP.NET Core on .NET 6 or later. Register the application's `IFreeSql` instance as a singleton and `IUnitOfWorkManager` as a scoped service. Application services, built-in repositories, and custom repositories bound to the manager share the transaction within a request. Use `uowManager.Orm` for direct FreeSql API calls within the transaction.

```csharp
var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<IFreeSql>(fsql);
builder.Services.AddScoped<IUnitOfWorkManager, UnitOfWorkManager>();
builder.Services.AddFreeRepository();
builder.Services.AddScoped<SongService>();

var app = builder.Build();
app.Use(async (context, next) =>
{
    TransactionalAttribute.SetServiceProvider(context.RequestServices);
    await next();
});
app.Run();
```

### Legacy package registration

In `FreeSql.DbContext` 3.5.312, built-in repositories bind to the concrete `UnitOfWorkManager`. For that version, replace the manager registration above with these two lines so the repositories and services that inject the interface resolve the same scoped instance.

```csharp
builder.Services.AddScoped<UnitOfWorkManager>();
builder.Services.AddScoped<IUnitOfWorkManager>(sp => sp.GetRequiredService<UnitOfWorkManager>());
```

Apply the same mapping for `UnitOfWorkManager<TMark>` and `IUnitOfWorkManager<TMark>` when using a marker type.

## Step 2: Introduce Dynamic Proxy Library

> Rougamo: https://github.com/inversionhourglass/Rougamo

> dotnet add package Rougamo.Fody

```csharp
[AttributeUsage(AttributeTargets.Method)]
public class TransactionalAttribute : Rougamo.MoAttribute
{
    public Propagation Propagation { get; set; } = Propagation.Required;
    public IsolationLevel IsolationLevel { get => m_IsolationLevel.Value; set => m_IsolationLevel = value; }
    IsolationLevel? m_IsolationLevel;

    static AsyncLocal<IServiceProvider> m_ServiceProvider = new AsyncLocal<IServiceProvider>();
    public static void SetServiceProvider(IServiceProvider serviceProvider) => m_ServiceProvider.Value = serviceProvider;

    IUnitOfWork _uow;
    public override void OnEntry(MethodContext context)
    {
        var uowManager = m_ServiceProvider.Value.GetRequiredService<IUnitOfWorkManager>();
        _uow = uowManager.Begin(this.Propagation, this.m_IsolationLevel);
    }
    public override void OnExit(MethodContext context)
    {
        if (typeof(Task).IsAssignableFrom(context.ReturnType) && context.ReturnValue != null && context.ReturnValue is Task)
            ((Task)context.ReturnValue).ContinueWith(t => _OnExit());
        else _OnExit();

        void _OnExit()
        {
            try
            {
                if (context.Exception == null) _uow.Commit();
                else _uow.Rollback();
            }
            finally
            {
                _uow.Dispose();
            }
        }
    }
}
```

| `IUnitOfWorkManager` member                      | Description                                              |
| ------------------------------------------------ | -------------------------------------------------------- |
| `IFreeSql Orm`                                   | Returns an `IFreeSql` scoped to the current unit of work |
| `IUnitOfWork Current`                            | Returns the current unit of work                         |
| `void Binding(IBaseRepository repository)`       | Binds a repository to the manager                        |
| `IUnitOfWork Begin(propagation, isolationLevel)` | Gets a unit of work using the specified propagation mode |

## Extension: Custom Repository

Inject `IUnitOfWorkManager` into a custom repository and call `Binding(this)` to share the same transaction.

Inherit from the existing `BaseRepository<,>` to implement a custom repository `SongRepository.cs`:

```csharp
public class SongRepository : BaseRepository<Song, int>, ISongRepository
{
    public SongRepository(IUnitOfWorkManager uowManager) : base(uowManager.Orm)
    {
        uowManager.Binding(this);
    }
    public List<Song> GetSongs()
    {
        return Select.Page(1, 10).ToList();
    }
}
```

Interface: `ISongRepository.cs`

```csharp
public interface ISongRepository : IBaseRepository<Song, int>
{
    List<Song> GetSongs();
}
```

Register the custom repository in `builder.Services`.

```csharp
builder.Services.AddScoped<ISongRepository, SongRepository>();
```

## Older .NET Framework Example

For a .NET Framework 4.0 or 4.5 app without dependency injection, create the manager with the existing `fsql` instance. Bind the repository before starting a synchronous transaction.

```csharp
using (IUnitOfWorkManager uowManager = new UnitOfWorkManager(fsql))
using (var songRepository = fsql.GetRepository<Song, int>())
{
    uowManager.Binding(songRepository);
    using (var uow = uowManager.Begin())
    {
        songRepository.Insert(song);
        uow.Commit();
    }
}
```

---

## Marked managers for multiple databases

Register each marker’s FreeSql instance and manager together. Use the marked repository to bind it to the matching manager. `AddFreeRepository()` registers the unmarked default repositories.

```csharp
// reportingFsql is the IFreeSql<ReportingDatabase> instance from Build<ReportingDatabase>().
builder.Services.AddSingleton<IFreeSql<ReportingDatabase>>(reportingFsql);
builder.Services.AddScoped<IUnitOfWorkManager<ReportingDatabase>, UnitOfWorkManager<ReportingDatabase>>();
builder.Services.AddScoped<DefaultRepository<Song, int, ReportingDatabase>>();
```

`ReportingDatabase` is an application-defined marker type. Inject `IUnitOfWorkManager<ReportingDatabase>` alongside the marked repository to share its transaction.

## Extension: Multi-Database

FreeSql.Cloud provides [cross-database access](sharding.md#db-sharding-freesql-cloud). This section explains how to integrate FreeSql.Cloud with UowManager for multi-database scenarios.

> With [tenant-specific databases](multi-tenancy.md#approach-3-tenant-specific-databases), most requests use a single database. Call `Change(tenant)` in the middleware to select it.

---

Define FreeSqlCloud object using `DbEnum` as follows:

```csharp
public enum DbEnum { db1, db2, db3 }
public class FreeSqlCloud : FreeSqlCloud<DbEnum> // Change DbEnum to string for multi-tenant management
{
    public FreeSqlCloud() : base(null) { }
    public FreeSqlCloud(string distributeKey) : base(distributeKey) { }
}
```

The final transaction code looks like this:

```csharp
class UserRepository : RepositoryCloud<User>, IBaseRepository<User>
{
    public UserRepository(UnitOfWorkManagerCloud uowm) : base(DbEnum.db3, uowm) { } // db3
}

class UserService : IUserService
{
    readonly IBaseRepository<User> m_repo1;
    readonly RepositoryCloud<User> m_repo2;
    readonly UserRepository m_repo3;
    public UserService(IBaseRepository<User> repo1, RepositoryCloud<User> repo2, UserRepository repo3)
    {
        m_repo1 = repo1; // db1
        m_repo2 = repo2; // db1
        m_repo3 = repo3; // db3
    }

    [Transactional(DbEnum.db1)]
    [Transactional(DbEnum.db3)]
    public void Test01()
    {
    }
}
```

Assume that `IBaseRepository<T>` defaults to `db1` for repository implementation, dependency injection is as follows:

```csharp
public void ConfigureServices(IServiceCollection services)
{
    services.AddSingleton<FreeSqlCloud>();
    services.AddSingleton<IFreeSql>(sp => sp.GetRequiredService<FreeSqlCloud>().Use(DbEnum.db1)); // Inject IFreeSql
    services.AddScoped<UnitOfWorkManagerCloud>();
    services.AddScoped(typeof(RepositoryCloud<>));

    services.AddScoped(typeof(IBaseRepository<>), typeof(RepositoryCloud<>)); // default: db1
    foreach (var repositoryType in typeof(User).Assembly.GetTypes().Where(a => !a.IsAbstract && !a.ContainsGenericParameters && typeof(IBaseRepository).IsAssignableFrom(a)))
        services.AddScoped(repositoryType);
}
```

`UnitOfWorkManagerCloud`, `RepositoryCloud`, and `TransactionalAttribute` are the components we need to implement:

```csharp
class UnitOfWorkManagerCloud : IDisposable
{
    readonly Dictionary<DbEnum, IUnitOfWorkManager> m_managers = new Dictionary<DbEnum, IUnitOfWorkManager>();
    readonly FreeSqlCloud m_cloud;
    public UnitOfWorkManagerCloud(FreeSqlCloud cloud)
    {
        m_cloud = cloud;
    }

    public IUnitOfWorkManager GetUnitOfWorkManager(DbEnum db)
    {
        if (m_managers.TryGetValue(db, out var uowm) == false)
            m_managers.Add(db, uowm = new UnitOfWorkManager(m_cloud.Use(db)));
        return uowm;
    }

    public void Dispose()
    {
        foreach(var uowm in m_managers.Values) uowm.Dispose();
        m_managers.Clear();
    }

    public IUnitOfWork Begin(DbEnum db, Propagation propagation = Propagation.Required, IsolationLevel? isolationLevel = null)
    {
        return GetUnitOfWorkManager(db).Begin(propagation, isolationLevel);
    }
}

class RepositoryCloud<T> : BaseRepository<T, int> where T : class
{
    public RepositoryCloud(UnitOfWorkManagerCloud uomw) : this(DbEnum.db1, uomw) { } //DI
    public RepositoryCloud(DbEnum db, UnitOfWorkManagerCloud uomw) : this(uomw.GetUnitOfWorkManager(db)) { }
    RepositoryCloud(IUnitOfWorkManager uomw) : base(uomw.Orm)
    {
        uomw.Binding(this);
    }
}

[AttributeUsage(AttributeTargets.Method, AllowMultiple = true)]
public class TransactionalAttribute : Rougamo.MoAttribute
{
    public Propagation Propagation { get; set; } = Propagation.Required;
    public IsolationLevel IsolationLevel { get => m_IsolationLevel.Value; set => m_IsolationLevel = value; }
    IsolationLevel? m_IsolationLevel;
    readonly DbEnum m_db;

    public TransactionalAttribute(DbEnum db)
    {
        m_db = db;
    }

    static AsyncLocal<IServiceProvider> m_ServiceProvider = new AsyncLocal<IServiceProvider>();
    public static void SetServiceProvider(IServiceProvider serviceProvider) => m_ServiceProvider.Value = serviceProvider;

    IUnitOfWork _uow;
    public override void OnEntry(MethodContext context)
    {
        var uowManager = m_ServiceProvider.Value.GetRequiredService<UnitOfWorkManagerCloud>();
        _uow = uowManager.Begin(m_db, this.Propagation, this.m_IsolationLevel);
    }
    public override void OnExit(MethodContext context)
    {
        if (typeof(Task).IsAssignableFrom(context.RealReturnType))
            ((Task)context.ReturnValue).ContinueWith(t => _OnExit());
        else _OnExit();

        void _OnExit()
        {
            try
            {
                if (context.Exception == null) _uow.Commit();
                else _uow.Rollback();
            }
            finally
            {
                _uow.Dispose();
            }
        }
    }
}
```
