# Apache IoTDB

`FreeSql.Provider.IoTDB` 使用 `Apache.IoTDB.Data` 连接 Apache IoTDB 2.x。3.5.312 支持 Tree 模型，Table 模型是在该版本之后加入的。

```bash
dotnet add package FreeSql.Provider.IoTDB
```

## Tree 模型

实体对应一个完整的设备路径。`time` 对应时间列，可用 `DateTime` 或 `long`，其余属性对应测点。先在 IoTDB 中创建路径所属的数据库，再调用 `CodeFirst.SyncStructure` 创建缺失的时间序列。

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

连接串中的 `Database` 可供 DbFirst 筛选。实体仍使用完整设备路径。批量插入会把每条记录转换为一条 `INSERT`。查询支持单设备筛选、排序和分页，删除需要时间条件。`GROUP BY TIME` 等 Tree 专用语法可通过 `fsql.Ado` 执行参数化 SQL。

## Table 模型

在支持 [#2318](https://github.com/dotnetcore/FreeSql/pull/2318) 的驱动版本中，通过 `Model=Table;Database=factory` 选择 Table 模型。`Table.Name` 此时是表名，可用数据库名限定。实体仍需要一个映射为 `DateTime` 或 `long` 的 `time` 属性，CodeFirst 建表时由 IoTDB 提供该列。

默认将主键属性映射为 TAG，其余属性映射为 FIELD。通过 `FreeSql.IoTDB.IoTDBColumnAttribute` 可显式选择 `IoTDBColumnRole.Tag`、`Attribute` 或 `Field`。TAG 和 ATTRIBUTE 使用 `string`。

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

Table 模型支持 CodeFirst 建表、DbFirst 读取列类别、单表查询和插入。两种模型删除时均需要时间条件。提供程序不支持联表、事务、更新、原子 UPSERT 或返回写入记录。[Tree 版源码说明](https://github.com/dotnetcore/FreeSql/blob/v3.5.312/Providers/FreeSql.Provider.IoTDB/readme.md) · [上游 Table 模型源码说明](https://github.com/dotnetcore/FreeSql/blob/27f847b9689e3ea404b8bdca04768665b211ab56/Providers/FreeSql.Provider.IoTDB/readme.md)
