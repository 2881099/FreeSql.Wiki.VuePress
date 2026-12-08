# UowManager 事务 ✨

本文先介绍如何在 ASP.NET Core 中通过依赖注入和特性管理事务，随后给出适用于旧版 .NET Framework 的同步示例。

> 通过 `IUnitOfWorkManager` 管理工作单元和已绑定仓储的事务。

支持六种传播方式(propagation)，跨方法的事务非常方便，支持同步异步：

- Required：如果当前没有事务，就新建一个事务，如果已存在一个事务中，加入到这个事务中，默认的选择。
- Supports：支持当前事务，如果没有当前事务，就以非事务方法执行。
- Mandatory：使用当前事务，如果没有当前事务，就抛出异常。
- NotSupported：以非事务方式执行操作，如果当前存在事务，就把当前事务挂起。
- Never：以非事务方式执行操作，如果当前事务存在则抛出异常。
- Nested：以嵌套事务方式执行。

最终呈现的事务代码如下：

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
        //所有注入的仓储对象，都是一个事务
        await _songRepository.InsertAsync(xxx1);
        await _detailRepository.DeleteAsync(xxx2);
        this.Test2();
    }
}
```

## 第一步：依赖注入、中间件

以下示例使用 ASP.NET Core（.NET 6 及以上版本）。将应用中创建的 `IFreeSql` 注册为单例，将 `IUnitOfWorkManager` 注册为 Scoped 服务。业务服务、内置仓储和已绑定到管理器的自定义仓储在同一个请求内共享事务。事务内直接调用 FreeSql API 时，使用 `uowManager.Orm`。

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

### 旧版包的仓储注册

在 `FreeSql.DbContext` 3.5.312 中，内置仓储通过具体的 `UnitOfWorkManager` 构造函数绑定事务。使用该版本时，将上例的管理器注册替换为以下两行，让仓储和注入接口的业务代码共用同一个 Scoped 实例。

```csharp
builder.Services.AddScoped<UnitOfWorkManager>();
builder.Services.AddScoped<IUnitOfWorkManager>(sp => sp.GetRequiredService<UnitOfWorkManager>());
```

带标记的 `UnitOfWorkManager<TMark>` 和 `IUnitOfWorkManager<TMark>` 使用相同的映射方式。

## 第二步：引入动态代理库

> 肉夹馍：https://github.com/inversionhourglass/Rougamo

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

| `IUnitOfWorkManager` 成员                        | 说明                              |
| ------------------------------------------------ | --------------------------------- |
| `IFreeSql Orm`                                   | 返回跟随当前工作单元的 `IFreeSql` |
| `IUnitOfWork Current`                            | 返回当前的工作单元                |
| `void Binding(IBaseRepository repository)`       | 将仓储绑定到管理器                |
| `IUnitOfWork Begin(propagation, isolationLevel)` | 按指定的传播方式获取工作单元      |

## 扩展：重写仓储

自定义仓储可以注入 `IUnitOfWorkManager`，并调用 `Binding(this)` 加入同一事务。

继承现有的`BaseRepository<,>`仓储，实现自定义的仓储`SongRepository.cs`,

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

其中接口。`ISongRepository.cs`

```csharp
public interface ISongRepository : IBaseRepository<Song, int>
{
    List<Song> GetSongs();
}
```

在 `builder.Services` 中注册自定义仓储。

```csharp
builder.Services.AddScoped<ISongRepository, SongRepository>();
```

## 旧版 .NET Framework 示例

在未配置依赖注入的 .NET Framework 4.0 或 4.5 项目中，可以用已有的 `fsql` 实例创建工作单元管理器，绑定仓储后执行同步事务。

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

## 多数据库的标记类型

每个标记分别注册对应的 FreeSql 实例、工作单元管理器和仓储。`AddFreeRepository()` 注册的是无标记的默认仓储。

```csharp
// reportingFsql 是通过 Build<ReportingDatabase>() 创建的 IFreeSql<ReportingDatabase> 实例。
builder.Services.AddSingleton<IFreeSql<ReportingDatabase>>(reportingFsql);
builder.Services.AddScoped<IUnitOfWorkManager<ReportingDatabase>, UnitOfWorkManager<ReportingDatabase>>();
builder.Services.AddScoped<DefaultRepository<Song, int, ReportingDatabase>>();
```

`ReportingDatabase` 是应用自定义的标记类型。注入同一标记的管理器接口和仓储，即可共享事务。

## 扩展：多库场景

FreeSql.Cloud 提供了[跨数据库访问](sharding.md#%E3%80%90%E5%88%86%E5%BA%93%E3%80%91%E4%BD%BF%E7%94%A8-freesql-cloud)，本段内容讲解 FreeSql.Cloud 多库场景 + UowManager 的接入方法。

> 注意：[多租户分库](multi-tenancy.md#%E6%96%B9%E6%A1%88%E4%B8%89-%E6%8C%89%E7%A7%9F%E6%88%B7%E5%88%86%E5%BA%93) 请跳过，多租户同一请求大部分都只操作一个数据库，只需在中间件 Change(tenant) 切换好。

---

以 DbEnum 为例定义 FreeSqlCloud 对象如下：

```csharp
public enum DbEnum { db1, db2, db3 }
public class FreeSqlCloud : FreeSqlCloud<DbEnum> //DbEnum 换成 string 就是多租户管理
{
    public FreeSqlCloud() : base(null) { }
    public FreeSqlCloud(string distributeKey) : base(distributeKey) { }
}
```

最终呈现的事务代码如下：

```csharp
class UserRepository : RepositoryCloud<User>, IBaseRepository<User>
{
    public UserRepository(UnitOfWorkManagerCloud uowm) : base(DbEnum.db3, uowm) { } //db3
}

class UserService : IUserService
{
    readonly IBaseRepository<User> m_repo1;
    readonly RepositoryCloud<User> m_repo2;
    readonly UserRepository m_repo3;
    public UserService(IBaseRepository<User> repo1, RepositoryCloud<User> repo2, UserRepository repo3)
    {
        m_repo1 = repo1; //db1
        m_repo2 = repo2; //db1
        m_repo3 = repo3; //db3
    }

    [Transactional(DbEnum.db1)]
    [Transactional(DbEnum.db3)]
    public void Test01()
    {
    }
}
```

约定好 IBaseRepository\<T\> 默认是 db1 的仓储实现，依赖注入如下：

```csharp
public void ConfigureServices(IServiceCollection services)
{
    services.AddSingleton<FreeSqlCloud>();
    services.AddSingleton<IFreeSql>(sp => sp.GetRequiredService<FreeSqlCloud>().Use(DbEnum.db1)); //注入 IFreeSql
    services.AddScoped<UnitOfWorkManagerCloud>();
    services.AddScoped(typeof(RepositoryCloud<>));

    services.AddScoped(typeof(IBaseRepository<>), typeof(RepositoryCloud<>)); //default: db1
    foreach (var repositoryType in typeof(User).Assembly.GetTypes().Where(a => !a.IsAbstract && !a.ContainsGenericParameters && typeof(IBaseRepository).IsAssignableFrom(a)))
        services.AddScoped(repositoryType);
}
```

UnitOfWorkManagerCloud、RepositoryCloud、TransactionalAttribute 是我们需要实现的部分：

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
