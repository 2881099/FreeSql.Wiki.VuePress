# Read-Write Splitting

FreeSql can route database reads and writes on the client. Configure replication on your database servers before enabling client-side routing.

Common approaches to read-write splitting include an Nginx proxy, middleware such as MyCat, and client-side routing. FreeSql supports one primary database and multiple read replicas. It chooses a replica at random for reads by default.

If a replica fails, FreeSql isolates it and periodically checks whether it has recovered. Reads continue on other available replicas and fall back to the primary when all replicas are unavailable.

```csharp
var connstr = "Data Source=127.0.0.1;Port=3306;User ID=root;Password=root;" +
    "Initial Catalog=cccddd;Charset=utf8;SslMode=none;Max pool size=10";

static IFreeSql fsql = new FreeSql.FreeSqlBuilder()
    .UseConnectionString(FreeSql.DataType.MySql, connstr)
    .UseSlave("connectionString1", "connectionString2") // Configure one or more read replicas.
    .Build(); // Use a singleton IFreeSql instance.

fsql.Select<T>().Where(a => a.Id == 1).ToOne(); // Read from a replica by default.

fsql.Select<T>().Master().Where(a => a.Id == 1).ToOne(); // Force a read from the primary.

fsql.Ado.Query<T>("/*master*/ select * from t where ..."); // Force a read from the primary.
```

## Read-Write Splitting with FreeSqlCloud

[FreeSql.Cloud](sharding.md#db-sharding-freesql-cloud) can also route operations through `EntitySteering`. In this example, `db1` is the primary. The handler redirects `Select` calls targeting `db1` to a randomly selected entry from `AvailableDBKeys`. Write operations keep their selected database.

```csharp
public enum DbEnum { db1, db2, db3 }

var fsql = new FreeSqlCloud();

fsql.Register(DbEnum.db3, () => new FreeSqlBuilder()
    .UseConnectionString(DataType.Sqlite, @"Data Source=:memory:;max pool size=1")
    .UseAutoSyncStructure(true).Build());
fsql.Register(DbEnum.db2, () => new FreeSqlBuilder()
    .UseConnectionString(DataType.Sqlite, @"Data Source=:memory:;max pool size=2")
    .UseAutoSyncStructure(true).Build());
fsql.Register(DbEnum.db1, () => new FreeSqlBuilder()
    .UseConnectionString(DataType.Sqlite, @"Data Source=:memory:;max pool size=3")
    .UseAutoSyncStructure(true).Build());

fsql.EntitySteering = (_, e) =>
{
    switch (e.MethodName)
    {
        case "Select":
            if (e.DBKey == DbEnum.db1) // Route reads that target the primary.
            {
                var dbkeyIndex = new Random().Next(0, e.AvailableDBKeys.Length);
                e.DBKey = e.AvailableDBKeys[dbkeyIndex]; // Redirect to an available database.
            }
            break;
        case "Insert":
        case "Update":
        case "Delete":
        case "InsertOrUpdate":
            break;
    }
};
```
