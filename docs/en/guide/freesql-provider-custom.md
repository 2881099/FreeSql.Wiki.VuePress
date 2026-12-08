# Chinese Databases

| Database | Provider | SQL dialect |
| --- | --- | --- |
| Dameng | `FreeSql.Provider.Dameng` | Oracle |
| ShenTong | `FreeSql.Provider.ShenTong` | PostgreSQL |
| KingbaseES | `FreeSql.Provider.KingbaseES` | PostgreSQL |
| GBase | `FreeSql.Provider.GBase` | Informix |
| Xugu | `FreeSql.Provider.Xugu` | Oracle |
| HighGo | `FreeSql.Provider.Custom`, `FreeSql.Provider.Odbc` | PostgreSQL |
| Huawei openGauss | `FreeSql.Provider.PostgreSQL` | PostgreSQL |

Many Chinese database products support a SQL dialect compatible with MySQL, Oracle, SQL Server, or PostgreSQL. `FreeSql.Provider.Custom` provides adapters for all four dialects and supports the full FreeSql feature set, including CodeFirst and DbFirst.

`FreeSql.Provider.Custom` is independent of any specific ADO.NET, ODBC, or OLE DB driver. Reference the appropriate driver assembly in your application.

The following example connects to MySQL.

```csharp
var fsql = new FreeSqlBuilder()
    .UseConnectionFactory(DataType.CustomMySql, () =>
        new MySqlConnection("Data Source=..."))
    .UseNoneCommandParameter(true)
    .UseMonitorCommand(cmd => Console.WriteLine(cmd.CommandText))
    .Build();
fsql.SetDbProviderFactory(MySqlConnectorFactory.Instance);
```

To connect to a MySQL-compatible database, reference the vendor's driver assembly and make these changes.

- Replace `new MySqlConnection(...)` with the vendor's connection class, such as `new XxxConnection(...)`.
- Replace `MySqlConnectorFactory.Instance` with the corresponding `DbProviderFactory` implementation.

The vendor's driver assembly usually provides both classes.

---

## Huawei openGauss

If the client reports `Received AuthenticationSASL message with 0 mechanisms!`, use the following connection and server settings.

1. Connection string

   ```shell
   Host=127.0.0.1;Port=15432;Username=qadmin;Password=******;Database=db;No Reset On Close=true;Pooling=true;Minimum Pool Size=1
   ```

2. `pg_hba.conf`

   ```shell
   host    all             all             0.0.0.0/0               sha256
   host    all             all             127.0.0.1/32            trust
   ```

3. `postgresql.conf`

   ```shell
   password_encryption_type = 1
   ```

Huawei's PostgreSQL variant does not support `ON CONFLICT DO UPDATE`. Enable `MERGE INTO` after calling `FreeSqlBuilder.Build()`.

```csharp
(fsql as IPostgreSQLProviderOptions).UseMergeInto = true;
```

## Custom Adapters

You can write a custom adapter for additional databases such as SQL Server 2000 or Db2. Custom adapters have the following limitations.

- CodeFirst automatic schema migration is unavailable.
- DbFirst methods are unimplemented.
- Implement pagination yourself using the ID column.
- Supported types are `bool`, `sbyte`, `short`, `int`, `long`, `byte`, `ushort`, `uint`, `ulong`, `double`, `float`, `decimal`, `DateTime`, `byte[]`, `string`, and `Guid`.

Derive from `FreeSql.Custom.CustomAdapter` and override the members needed by your database. The default adapter uses SQL Server syntax and type mappings. See [CustomAdapter.cs](https://github.com/2881099/FreeSql/blob/master/Providers/FreeSql.Provider.Custom/CustomAdapter.cs) for the implementation.

```csharp
class Mssql2000Adapter : FreeSql.Custom.CustomAdapter
{
    public override string InsertAfterGetIdentitySql => "SELECT SCOPE_IDENTITY()";
    // Override other settings as needed.
}

static IFreeSql fsql = new FreeSqlBuilder()
    .UseConnectionFactory(DataType.Custom, () => new SqlConnection(@"Data Source=..."))
    .Build(); // Keep this instance as a singleton.

fsql.SetCustomAdapter(new Mssql2000Adapter());
```

Call `SetCustomAdapter` on the `IFreeSql` instance returned by `FreeSqlBuilder.Build()` to activate the adapter.
