# Frequently Asked Questions

### 1. How do I monitor SQL commands?

Use `UseMonitorCommand` with `UseNoneCommandParameter`.

```csharp
static IFreeSql fsql = new FreeSql.FreeSqlBuilder()
  .UseConnectionString(FreeSql.DataType.MySql, "...")
  .UseMonitorCommand(cmd => Console.WriteLine($"SQL: {cmd.CommandText}\r\n"))
  .UseNoneCommandParameter(true)
  .Build();
```

Alternatively, use the `Aop.CurdBefore` and `Aop.CurdAfter` events. This example logs commands that take more than 200 milliseconds.

```csharp
fsql.Aop.CurdAfter += (s, e) =>
{
  if (e.ElapsedMilliseconds > 200)
    Console.WriteLine($"SQL: {e.Sql}\r\n");
};
```

---

### 2. How do I map enums in MySQL?

FreeSql maps C# enums to MySQL `ENUM` by default. To map them to `int`, register this AOP handler after calling `FreeSqlBuilder.Build()`.

```csharp
fsql.Aop.ConfigEntityProperty += (s, e) => {
  if (e.Property.PropertyType.IsEnum)
    e.ModifyResult.MapType = typeof(int);
};
```

---

### 3. How do I inject multiple IFreeSql instances?

See the [discussion in FreeSql issue #44](https://github.com/dotnetcore/FreeSql/issues/44).

---

### 4. How do I execute SQL and return a list of entities?

```csharp
// Execute the SQL directly.
fsql.Ado.Query<T>(sql);

// Wrap the SQL as a subquery and apply paging to the outer query.
fsql.Select<T>().WithSql(sql).Page(1, 10).ToList();
```

---

### 5. Why is the primary database unavailable until the background check restores it?

This error usually indicates a failed database connection. Check network connectivity between the application and the database, then follow the details appended to the error message.

---

### 6. Why does FreeSql say the primary database's object pool has been disposed?

One cause is using `fsql` after calling `fsql.Dispose()` directly.

Another cause is how `IdleBus` manages the `IFreeSql` instance. Register a factory that creates the instance when needed.

```csharp
var fsql = new FreeSqlBuilder()...Build();
ib.Register("key01", () => fsql); // Incorrect: the factory returns an existing instance.

ib.Register("key01", () => new FreeSqlBuilder()...Build()); // Correct: the factory creates an instance.
```

Retrieve `IFreeSql` with `ib.Get` each time you need it. `IdleBus` may dispose an instance after its idle timeout, so a stored reference can point to a disposed pool.

Also check whether either of these process events fires before the exception. You can log the events to confirm the timing.

```csharp
AppDomain.CurrentDomain.ProcessExit += (s1, e1) =>
{
  // Log the event.
};
Console.CancelKeyPress += (s1, e1) =>
{
  // Log the event.
};
```

If a process event is causing the pool to be disposed, you can disable automatic disposal by calling `UseExitAutoDisposePool(false)` on `FreeSqlBuilder`.

---

### 7. Why does ObjectPool.Get time out after 10 seconds?

Check that every `UnitOfWork` is disposed when you finish using it and that `Max Pool Size` is large enough for the application's load.

Monitor `fsql.Ado.MasterPool.Statistics`. For example, `Pool: 5/100, Get wait: 0, GetAsync await: 0` reports the following values.

- `5` is the number of available connections. Requests start queuing when it reaches zero.
- `100` is the current maximum number of connections.
- `Get wait` counts synchronous connection requests waiting in the queue. A request errors out after 10 seconds.
- `GetAsync await` counts asynchronous connection requests waiting in the queue.

The static dictionary `FreeSql.UnitOfWork.DebugBeingUsed` lists units of work with active transactions.

Avoid calling `fsql.Ado.MasterPool.Get()` or `GetAsync()` directly where possible. If you use either method, check how the acquired connections are returned to the pool.

---

### 8. How do I use a custom SQLite provider across platforms?

These examples show how to configure a custom `SqliteProvider`, using `Microsoft.Data.Sqlite` or loading `Mono.Data.Sqlite` through reflection.

[ARM and Raspberry Pi example](https://github.com/densen2014/FreeSqlDemos/tree/master/ARM_ConsoleApp)

If your platform allows it, use the `FreeSql.Provider.SqliteCore` package, which uses the `Microsoft.Data.Sqlite` driver. To configure the driver explicitly, add these package references.

```xml
<PackageReference Include="FreeSql.Provider.Sqlite" Version="3.0.100" />
<PackageReference Include = "Microsoft.Data.Sqlite" Version="6.0.3" />
```

Create the connection and pass it to `UseConnectionFactory`.

```csharp
Microsoft.Data.Sqlite.SqliteConnection _database = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source=document.db");

var fsql = new FreeSql.FreeSqlBuilder()
        .UseConnectionFactory(FreeSql.DataType.Sqlite, () => _database, typeof(FreeSql.Sqlite.SqliteProvider<>))
        .UseAutoSyncStructure(true)
        .UseNoneCommandParameter(true) // Required because of an interpolation bug in Microsoft.Data.Sqlite.
        .UseMonitorCommand(cmd => Console.Write(cmd.CommandText))
        .Build();
```

[UWP example](https://github.com/densen2014/FreeSqlDemos/tree/master/UWP1)

```csharp
using System.Data.SQLite;

string dbpath = Path.Combine(ApplicationData.Current.LocalFolder.Path, "sqliteSample.db");
SQLiteConnection _database = new SQLiteConnection($"Data Source={dbpath}");
var fsql = new FreeSql.FreeSqlBuilder()
           .UseConnectionFactory(FreeSql.DataType.Sqlite, () => _database, typeof(FreeSql.Sqlite.SqliteProvider<>))
           .Build();
```

In the [Xamarin Forms example](https://github.com/densen2014/FreeSqlDemos/tree/master/xamarinFormApps), the shared app gets the connection through an interface that each platform implements.

```csharp
if (Device.RuntimePlatform == Device.iOS || Device.RuntimePlatform == Device.Android)
{
   fsql = new FreeSql.FreeSqlBuilder()
          .UseConnectionFactory(FreeSql.DataType.Sqlite, () => DependencyService.Get<ISQLite>().GetConnectionSqlite("document"), typeof(FreeSql.Sqlite.SqliteProvider<>))
          .UseNoneCommandParameter(true)
          .Build();
}
```

- [iOS implementation](https://github.com/densen2014/FreeSqlDemos/blob/master/xamarinFormApps/xamarinFormApp.iOS/SQLite_iOS.cs)
- [Android implementation](https://github.com/densen2014/FreeSqlDemos/blob/master/xamarinFormApps/xamarinFormApp.Android/SQLite_droid.cs)

---

### 9. Why does SQL Server report an untrusted certificate after upgrading from 2.6.100 to 3.0.100?

If the connection fails because the certificate chain was issued by an untrusted authority, the original troubleshooting discussion lists two options.

1. Add `Encrypt=True; TrustServerCertificate=True;` to the connection string.
2. Use `FreeSql.Provider.SqlServerForSystem` in place of `FreeSql.Provider.SqlServer`.

See [FreeSql issue #992](https://github.com/dotnetcore/FreeSql/issues/992#issuecomment-1005305027) for the discussion.

---

### 10. How do I set the database command timeout?

**Global setting**

Set the timeout in the connection string. The syntax varies by database. See [ConnectionStrings.com](https://www.connectionstrings.com/) for examples. You can also call `.UseMonitorCommand(cmd => cmd.CommandTimeout = 9999, null)` on `FreeSqlBuilder` before `Build()`.

**Per-command setting**

- `fsql.Insert(list).CommandTimeout(500).xxxxxx`
- `fsql.Update<Entities.SysAdmin>().CommandTimeout(400).xxxxxx`
- `fsql.Select<Entities.SysAdmin>().CommandTimeout(300).xxxxxx`
- `fsql.Delete<Entities.SysAdmin>().CommandTimeout(400).xxxxxx`
