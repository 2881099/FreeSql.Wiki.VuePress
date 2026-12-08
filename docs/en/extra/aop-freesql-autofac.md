# Cross-Method Async Transactions with Castle AOP and FreeSql

Use Autofac and a transaction attribute to manage asynchronous transactions across service methods.

- Autofac.Extensions.DependencyInjection
- Autofac.Extras.DynamicProxy
- Castle.Core.AsyncInterceptor (for intercepting asynchronous methods)

## FreeSql Setup

### Install the FreeSql Packages

```bash
dotnet add package FreeSql
dotnet add package FreeSql.DbContext
dotnet add package FreeSql.Provider.MySqlConnector
```

Create a MySQL or MariaDB database named `ovov_freesql_repository`.

### appsettings.json

```json
{
  "Default": "Data Source=127.0.0.1;Port=3306;User ID=root;Password=root;Initial Catalog=ovov_freesql_repository;Charset=utf8;SslMode=none;Max pool size=10"
}
```

### Register FreeSql Services

```csharp
public void ConfigureServices(IServiceCollection services)
{
  IConfigurationSection Default  = Configuration.GetSection("Default");
  var fsql = new FreeSqlBuilder()
            .UseConnectionString(DataType.MySql, Default.Value)
            .UseAutoSyncStructure(true)
            .UseNameConvert(NameConvertType.PascalCaseToUnderscoreWithLower)
            .UseMonitorCommand(cmd => Trace.WriteLine(cmd.CommandText))
            .Build();
    services.AddSingleton<IFreeSql>(fsql);
    services.AddScoped<IUnitOfWorkManager, UnitOfWorkManager>();
    services.AddFreeRepository(typeof(Startup).Assembly);
}
```

For `FreeSql.DbContext` 3.5.312, see the [legacy manager registration](../guide/unitofwork-manager.md#legacy-package-registration).

## Asynchronous Transactions with Autofac and AOP

- [OvOv.FreeSql.AutoFac.DynamicProxy](https://github.com/luoyunchong/dotnetcore-examples/blob/master/ORM/FreeSql/OvOv.FreeSql.AutoFac.DynamicProxy)

Add the following references to your `.csproj` file.

```xml
<PackageReference Include="Autofac.Extensions.DependencyInjection" Version="6.0.0" />
<PackageReference Include="Autofac.Extras.DynamicProxy" Version="5.0.0" />
<PackageReference Include="Castle.Core.AsyncInterceptor" Version="1.7.0" />
```

You can also install the packages from the command line.

```bash
dotnet add package Autofac.Extensions.DependencyInjection
dotnet add package Autofac.Extras.DynamicProxy
dotnet add package Castle.Core.AsyncInterceptor
```

Define an attribute that marks methods as transactional.

```csharp
[AttributeUsage(AttributeTargets.Method, Inherited = true)]
public class TransactionalAttribute : Attribute
{
    /// <summary>
    /// Transaction propagation mode.
    /// </summary>
    public Propagation Propagation { get; set; } = Propagation.Required;

    /// <summary>
    /// Transaction isolation level.
    /// </summary>
    public IsolationLevel? IsolationLevel { get; set; }

    public TransactionalAttribute(){}

    public TransactionalAttribute(Propagation propagation, IsolationLevel isolationLevel)
    {
        Propagation = propagation;
        IsolationLevel = isolationLevel;
    }
}
```

## Autofac Integration

In `Program.cs`, configure `CreateHostBuilder` to use Autofac as the service provider.

```csharp
 Host.CreateDefaultBuilder(args).UseServiceProviderFactory(new AutofacServiceProviderFactory())
```

Register the Autofac module in `Startup.cs`.

```csharp
public void ConfigureContainer(ContainerBuilder builder)
{
    builder.RegisterModule(new AutofacModule());
}
```

> With .NET 6 hosting, register the module on `builder.Host`.

```csharp
builder.Host
    .UseServiceProviderFactory(new AutofacServiceProviderFactory())
    .ConfigureContainer<ContainerBuilder>((webBuilder, containerBuilder) =>
    {
          containerBuilder.RegisterModule(new AutofacModule());
    });
```

Register `BlogService` as a concrete class and enable class interception so `UnitOfWorkInterceptor` can intercept its methods.

```csharp
public class AutofacModule : Autofac.Module
{
    protected override void Load(ContainerBuilder builder)
    {
        builder.RegisterType<UnitOfWorkInterceptor>();
        builder.RegisterType<UnitOfWorkAsyncInterceptor>();

        builder.RegisterType<BlogService>()
            .InterceptedBy(typeof(UnitOfWorkInterceptor))
            .EnableClassInterceptors();
    }
}
```

## AOP

```csharp
    public class UnitOfWorkInterceptor : IInterceptor
    {
        private readonly UnitOfWorkAsyncInterceptor asyncInterceptor;

        public UnitOfWorkInterceptor(UnitOfWorkAsyncInterceptor interceptor)
        {
            asyncInterceptor = interceptor;
        }

        public void Intercept(IInvocation invocation)
        {
            asyncInterceptor.ToInterceptor().Intercept(invocation);
        }
    }

    public class UnitOfWorkAsyncInterceptor : IAsyncInterceptor
    {
        private readonly IUnitOfWorkManager _unitOfWorkManager;
        private readonly ILogger<UnitOfWorkAsyncInterceptor> _logger;
        IUnitOfWork _unitOfWork;

        public UnitOfWorkAsyncInterceptor(IUnitOfWorkManager unitOfWorkManager, ILogger<UnitOfWorkAsyncInterceptor> logger)
        {
            _unitOfWorkManager = unitOfWorkManager;
            _logger = logger;
        }

        private bool TryBegin(IInvocation invocation)
        {
            var method = invocation.MethodInvocationTarget ?? invocation.Method;
            var attribute = method.GetCustomAttributes(typeof(TransactionalAttribute), false).FirstOrDefault();
            if (attribute is TransactionalAttribute transaction)
            {
                _unitOfWork = _unitOfWorkManager.Begin(transaction.Propagation, transaction.IsolationLevel);
                return true;
            }

            return false;
        }

        /// <summary>
        /// Intercepts synchronous methods.
        /// </summary>
        /// <param name="invocation"></param>
        public void InterceptSynchronous(IInvocation invocation)
        {
            if (TryBegin(invocation))
            {
                try
                {
                    invocation.Proceed();
                    _unitOfWork.Commit();
                }
                catch
                {
                    _unitOfWork.Rollback();
                    throw;
                }
                finally
                {
                    _unitOfWork.Dispose();
                }
            }
            else
            {
                invocation.Proceed();
            }
        }

        /// <summary>
        /// Intercepts methods that return Task.
        /// </summary>
        /// <param name="invocation"></param>
        public void InterceptAsynchronous(IInvocation invocation)
        {
             invocation.ReturnValue = InternalInterceptAsynchronous(invocation);
        }

        private async Task InternalInterceptAsynchronous(IInvocation invocation)
        {
            if (TryBegin(invocation))
            {
                try
                {
                    invocation.Proceed();
                    if (invocation.ReturnValue != null)
                    {
                        await (Task)invocation.ReturnValue;
                    }
                    _unitOfWork.Commit();
                }
                catch (Exception)
                {
                    _unitOfWork.Rollback();
                    throw;
                }
                finally
                {
                    _unitOfWork.Dispose();
                }
            }
            else
            {
                invocation.Proceed();
                if (invocation.ReturnValue != null)
                {
                    await (Task)invocation.ReturnValue;
                }
            }
        }


        /// <summary>
        /// Intercepts methods that return <see cref="Task{TResult}"/>.
        /// </summary>
        /// <param name="invocation"></param>
        /// <typeparam name="TResult"></typeparam>
        public void InterceptAsynchronous<TResult>(IInvocation invocation)
        {
            invocation.ReturnValue = InternalInterceptAsynchronous<TResult>(invocation);
        }

        private async Task<TResult> InternalInterceptAsynchronous<TResult>(IInvocation invocation)
        {
            TResult result;
            if (TryBegin(invocation))
            {
                try
                {
                    invocation.Proceed();
                    result = await (Task<TResult>)invocation.ReturnValue;
                    _unitOfWork.Commit();
                }
                catch (System.Exception)
                {
                    _unitOfWork.Rollback();
                    throw;
                }
                finally
                {
                    _unitOfWork.Dispose();
                }
            }
            else
            {
                invocation.Proceed();
                result = await (Task<TResult>)invocation.ReturnValue;
            }
            return result;
        }
    }
```

With class interception, declare the service methods `virtual` so Castle can intercept them.

```csharp
    public class BlogService
    {
        /// <summary>
        /// Rolls back the inserts if an exception occurs.
        /// </summary>
        /// <param name="createBlogDto"></param>
        [Transactional]
        public virtual void CreateBlogTransactional(CreateBlogDto createBlogDto)
        {
            Blog blog = _mapper.Map<Blog>(createBlogDto);
            blog.CreateTime = DateTime.Now;
            _blogRepository.Insert(blog);

            List<Tag> tags = new List<Tag>();
            createBlogDto.Tags.ForEach(r =>
            {
                tags.Add(new Tag { TagName = r });
            });
            if (createBlogDto.Title == "abc")
            {
                throw new Exception("test exception");
            }
            _tagRepository.Insert(tags);
        }
    }
```

- [BlogService.cs#L65](https://github.com/luoyunchong/dotnetcore-examples/blob/4f4c908dc40e4c0b96ad92ad5437d071a43162cb/ORM/FreeSql/OvOv.FreeSql.AutoFac.DynamicProxy/Services/BlogService.cs#L65)

When the input title is `abc`, the method throws `new Exception("test exception")`. The interceptor automatically rolls back the earlier insert.

## Bulk Registration with Autofac

Autofac can scan an assembly for classes whose names end in `Service` and register their interfaces. The lin-cms-dotnetcore project uses this pattern in [LinCms.Web/Startup/Configuration/ServiceModule.cs](https://github.com/luoyunchong/lin-cms-dotnetcore/blob/master/src/LinCms.Web/Startup/Configuration/ServiceModule.cs)

```csharp
public class ServiceModule : Autofac.Module
{
    protected override void Load(ContainerBuilder builder)
    {
        builder.RegisterType<UnitOfWorkInterceptor>();
        builder.RegisterType<UnitOfWorkAsyncInterceptor>();

        List<Type> interceptorServiceTypes = new List<Type>()
        {
            typeof(UnitOfWorkInterceptor)
        };
        // Load the service assembly by name, or use typeof(SomeService).Assembly.
        Assembly servicesDllFile = Assembly.Load("LinCms.Application");

        builder.RegisterAssemblyTypes(servicesDllFile)
                .Where(a => a.Name.EndsWith("Service") && !a.IsAbstract && !a.IsInterface && a.IsPublic)
                .AsImplementedInterfaces()
                .InstancePerLifetimeScope()
                .PropertiesAutowired() // Property injection
                .InterceptedBy(interceptorServiceTypes.ToArray())
                .EnableInterfaceInterceptors();
     }
}
```

Once the services are registered in bulk, consumers can inject the service interfaces directly, with no per-service registration.

```csharp
public interface IBlogService
{
  Task CreateBlogTransactionalAsync(CreateBlogDto createBlogDto);
}

public class BlogService:IBlogService
{
    private readonly IBlogRepository _blogRepository;
    private readonly ITagRepository _tagRepository;
    private readonly IMapper _mapper;

    public BlogService(IBlogRepository blogRepository, ITagRepository tagRepository, IMapper mapper)
    {
        _blogRepository = blogRepository ?? throw new ArgumentNullException(nameof(blogRepository));
        _tagRepository = tagRepository ?? throw new ArgumentNullException(nameof(tagRepository));
        _mapper = mapper ?? throw new ArgumentNullException(nameof(mapper));
    }
    [Transactional]
    public virtual async Task CreateBlogTransactionalAsync(CreateBlogDto createBlogDto)
    {
        Blog blog = _mapper.Map<Blog>(createBlogDto);
        blog.CreateTime = DateTime.Now;
        await _blogRepository.InsertAsync(blog);

        List<Tag> tags = new List<Tag>();
        createBlogDto.Tags.ForEach(r =>
        {
            tags.Add(new Tag { TagName = r });
        });
        if (createBlogDto.Title == "abc")
        {
            throw new Exception("test exception CreateBlogTransactionalAsync");
        }
        await _tagRepository.InsertAsync(tags);
    }
}
```

Inject `IBlogService` into the controller and call the transactional method.

```csharp
[Route("api/[controller]")]
[ApiController]
public class BlogController : ControllerBase
{
    private readonly IBlogService _blogService;
    public BlogController(IBlogService blogService)
    {
        _blogService=blogService;
    }

    [HttpPost("CreateBlogTransactionalAsync")]
    public async Task CreateBlogTransactionalAsync([FromBody] CreateBlogDto createBlogDto)
    {
        await _blogService.CreateBlogTransactionalAsync(createBlogDto);
    }
}
```
