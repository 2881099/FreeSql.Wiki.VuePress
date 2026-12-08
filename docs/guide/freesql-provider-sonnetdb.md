# SonnetDB

`FreeSql.Provider.SonnetDB` 3.5.312 面向 .NET 10，使用 SonnetDB 5.0.0。通过 `DataType.SonnetDB` 配置提供程序，应用可在初始化时构建并复用 `IFreeSql` 单例。

```bash
dotnet add package FreeSql.Provider.SonnetDB --version 3.5.312
```

## 关系表

使用 `[SonnetDBTable]` 将实体映射为关系表。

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

关系表支持 CodeFirst、DbFirst、事务、原生 `InsertOrUpdate` 和返回写入实体的 `ExecuteInserted`、`ExecuteUpdated`、`ExecuteDeleted`。`IsVersion` 对应由数据库生成的 `ROWVERSION`。锁定读取可在显式事务中通过 `ForUpdate` 完成。

## 时序测量

省略 `[SonnetDBTable]` 时，实体映射为时序测量。`[SonnetDBTag]` 表示维度，`[SonnetDBField]` 表示测量值，`time` 列使用 Unix 毫秒。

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

## 提供程序专属 API

- `SonnetDBFunctions.JsonValue` 从关系表 JSON 列读取路径值。`SonnetDBJsonIndex` 支持单列、单路径的非唯一 JSON 索引。
- `FreeSql.SonnetDB.SonnetDBTableValuedFunctions` 提供 `SelectForecast<T>`、`SelectKnn<T>`、`SelectJsonEach<T>`、`SelectJsonTable<T>`、`SelectVectorSearch<T>`、`SelectHybridSearch<T>` 和 `SelectMeasurementHybridSearch<T>`，返回可继续构建查询的 `ISelect<T>`。
- `VECTOR(N)` 对应时序测量中的 `float[]` 字段。`VECTOR` 和 `GEOPOINT` 的映射范围以提供程序的模型支持矩阵为准。 [SonnetDB 提供程序源码说明](https://github.com/dotnetcore/FreeSql/blob/v3.5.312/Providers/FreeSql.Provider.SonnetDB/README.md)
