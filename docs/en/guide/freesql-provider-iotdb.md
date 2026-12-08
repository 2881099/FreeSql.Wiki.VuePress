# Apache IoTDB

`FreeSql.Provider.IoTDB` connects to Apache IoTDB 2.x using `Apache.IoTDB.Data`. Version 3.5.312 supports the Tree model. Table model support was added after that release.

```bash
dotnet add package FreeSql.Provider.IoTDB
```

## Tree model

Map an entity to a full device path. The `time` property maps to the timestamp and can use `DateTime` or `long`. Other properties represent measurements. Create the device path's database in IoTDB, then use `CodeFirst.SyncStructure` to create any missing time series.

```csharp
using FreeSql;
using FreeSql.DataAnnotations;

var fsql = new FreeSqlBuilder()
    .UseConnectionString(DataType.IoTDB,
        "DataSource=127.0.0.1;Port=6667;Username=<user>;Password=<password>")
    .Build();

fsql.CodeFirst.SyncStructure<PumpReading>();
fsql.Insert(new PumpReading { time = DateTime.UtcNow, pressure = 2.5 }).ExecuteAffrows();
var readings = fsql.Select<PumpReading>().OrderBy(a => a.time).Limit(100).ToList();

[Table(Name = "root.factory.pump01")]
public class PumpReading
{
    [Column(IsPrimary = true)]
    public DateTime time { get; set; }
    public double pressure { get; set; }
}
```

The `Database` connection option can filter DbFirst results. Entities still use full device paths. Batch inserts generate one `INSERT` per record. Single-device queries support filtering, sorting, and paging. Deletes require a time predicate. For Tree-specific queries such as `GROUP BY TIME`, use parameterized SQL through `fsql.Ado`.

## Table model

With a provider version that includes [#2318](https://github.com/dotnetcore/FreeSql/pull/2318), select this model using `Model=Table;Database=factory`. `Table.Name` identifies the table and can be database-qualified. The entity still needs a `time` property of type `DateTime` or `long`. IoTDB supplies this column when CodeFirst creates a table.

Primary properties are TAG columns by default, and other properties are FIELD columns. Use `FreeSql.IoTDB.IoTDBColumnAttribute` to choose `IoTDBColumnRole.Tag`, `Attribute`, or `Field` explicitly. TAG and ATTRIBUTE columns use `string`.

```csharp
using FreeSql.DataAnnotations;
using FreeSql.IoTDB;

[Table(Name = "pump_status")]
public class PumpStatus
{
    public DateTime time { get; set; }
    [IoTDBColumn(IoTDBColumnRole.Tag)]
    public string DeviceId { get; set; } = "";
    [IoTDBColumn(IoTDBColumnRole.Attribute)]
    public string Location { get; set; } = "";
    public double Pressure { get; set; }
}
```

The Table model supports CodeFirst table creation, DbFirst column categories, single-table queries, and inserts. Both models require a time predicate for deletes. Joins, transactions, updates, atomic upserts, and returning written rows are unsupported. [3.5.312 Tree model source](https://github.com/dotnetcore/FreeSql/blob/v3.5.312/Providers/FreeSql.Provider.IoTDB/readme.md) · [Upstream Table model source](https://github.com/dotnetcore/FreeSql/blob/27f847b9689e3ea404b8bdca04768665b211ab56/Providers/FreeSql.Provider.IoTDB/readme.md)
