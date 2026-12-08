# SonnetDB

`FreeSql.Provider.SonnetDB` 3.5.312 targets .NET 10 and uses SonnetDB 5.0.0. Configure the provider with `DataType.SonnetDB` and reuse a single `IFreeSql` instance for the application.

```bash
dotnet add package FreeSql.Provider.SonnetDB --version 3.5.312
```

## Relational tables

Apply `[SonnetDBTable]` to map an entity to a relational table.

```csharp
using FreeSql;
using FreeSql.DataAnnotations;
using FreeSql.Provider.SonnetDB.Attributes;

var fsql = new FreeSqlBuilder()
    .UseConnectionString(DataType.SonnetDB, "Data Source=./sonnet-data")
    .Build();

fsql.CodeFirst.SyncStructure<Device>();
var id = fsql.Insert(new Device { Name = "pump-01" }).ExecuteIdentity();
var device = fsql.Select<Device>().Where(a => a.Id == id).ToOne();

[SonnetDBTable]
[Table(Name = "devices")]
public class Device
{
    [Column(IsPrimary = true, IsIdentity = true)]
    public long Id { get; set; }
    public string Name { get; set; } = "";
    [Column(IsVersion = true)]
    public long Version { get; set; }
}
```

Relational tables support CodeFirst, DbFirst, transactions, native `InsertOrUpdate`, and `ExecuteInserted`, `ExecuteUpdated`, and `ExecuteDeleted` to return written entities. `IsVersion` maps to a database-generated `ROWVERSION`. Use `ForUpdate` inside an explicit transaction for locking reads.

## Time-series measurements

Without `[SonnetDBTable]`, the entity maps to a measurement. `[SonnetDBTag]` marks a dimension and `[SonnetDBField]` marks a measured value. The built-in `time` column uses Unix milliseconds.

```csharp
[Table(Name = "cpu")]
public class CpuMetric
{
    [Column(Name = "time")]
    public DateTime Time { get; set; }
    [SonnetDBTag]
    public string Host { get; set; } = "";
    [SonnetDBField]
    public double Usage { get; set; }
}
```

## Provider-specific APIs

- `SonnetDBFunctions.JsonValue` reads a path value from a relational JSON column. `SonnetDBJsonIndex` supports a non-unique index on one column and one JSON path.
- `FreeSql.SonnetDB.SonnetDBTableValuedFunctions` provides `SelectForecast<T>`, `SelectKnn<T>`, `SelectJsonEach<T>`, `SelectJsonTable<T>`, `SelectVectorSearch<T>`, `SelectHybridSearch<T>`, and `SelectMeasurementHybridSearch<T>`. Each returns an `ISelect<T>` that you can compose with other query operators.
- `VECTOR(N)` maps to a `float[]` field in a time-series measurement. Refer to the provider's feature matrix for the scope of `VECTOR` and `GEOPOINT` mappings. [SonnetDB provider source documentation](https://github.com/dotnetcore/FreeSql/blob/v3.5.312/Providers/FreeSql.Provider.SonnetDB/README.md)
