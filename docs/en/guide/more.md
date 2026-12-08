# Additional FreeSql Patterns

## 1. Copy C# XML comments to the database

CodeFirst can copy C# XML documentation comments to table and column comments when both conditions are met.

1. Enable XML documentation generation in the project that defines the entity classes.

2. Place the generated XML file beside the assembly, using the same base name, such as `xxx.dll` and `xxx.xml`.

> FreeSql 1.5.0 and later also recognize the `Description` attribute. XML documentation comments take precedence.

---

## 2. NoneParameter

Disable parameterization to inspect the SQL generated during development.

```sql
INSERT INTO `tb_topic`(`Title`) VALUES(?Title0)

INSERT INTO `tb_topic`(`Title`) VALUES('Title_1')
```

Set `new FreeSqlBuilder().UseNoneCommandParameter(true)` to configure this behavior globally.

Call `NoneParameter()` on an `IInsert` or `IUpdate` instance to apply it to a single operation.

---

## 3. Insert or update

```csharp
var repo = fsql.GetRepository<T>();
repo.InsertOrUpdate(entity);
```

> See [Insert or Update](insert-or-update.md).

---

## 4. CRUD with runtime entity types

```csharp
fsql.Insert<object>().AsType(entityType)
  .AppendData(data)
  .ExecuteAffrows();

fsql.Update<object>().AsType(entityType)
  .SetSource(data)
  .ExecuteAffrows();

fsql.Delete<object>().AsType(entityType)
  .Where(a => (a as BaseEntity).Id == 1)
  .ExecuteAffrows();

//fsql.Select<object>()...

// Or use a repository.
var repo = fsql.GetRepository<object>();
repo.AsType(entityType);

repo.Insert(..);
repo.Update(..);
repo.Delete(..);
repo.InsertOrUpdate(..);

// Or use a dictionary.
var dic = new Dictionary<string, object>();
dic.Add("id", 1);
dic.Add("name", "xxxx");

fsql.InsertDict(dic).AsTable("table1").ExecuteAffrows();
fsql.UpdateDict(dic).AsTable("table1").WherePrimary("id").ExecuteAffrows();
fsql.DeleteDict(dic).AsTable("table1").ExecuteAffrows();
fsql.InsertOrUpdateDict(dic).AsTable("table1").WherePrimary("id").ExecuteAffrows();
```

---

## 5. WithSql

```csharp
fsql.Select<Topic>()
  .WithSql("select * from Topic where clicks > @val", new { val = 10 })
  .Page(1, 10)
  .ToList()
//SELECT a.`Id`, a.`Clicks`, a.`CategoryId`, a.`Title`, a.`CreateTime`
//FROM (select * from Topic where clicks > @val) a
```

- Multiple `WithSql` calls are combined using `UNION ALL`.

> See [UnionAll](unionall.md) and [Nested queries with WithTempQuery and FromQuery](withtempquery.md), introduced in FreeSql 3.2.666.

> `WithMemory`, introduced in FreeSql 3.2.666, queries in-memory data.

> Use `WithMemory` to join a table to cached data or data retrieved from another database server.

```csharp
var list = new List<Topic>();
list.Add(new Topic { ... });
list.Add(new Topic { ... });

fsql.Select<Topic>()
  .WithMemory(list)
  .ToList()
//SELECT a.`Id`, a.`Clicks`, a.`CategoryId`, a.`Title`, a.`CreateTime`
//FROM (
//  SELECT ...
//  UNION ALL
//  SELECT ...
//) a
```

---

## 6. Select individual fields and expressions

```csharp
fsql.Select<t1>()
  .ToList(a => new {
    a.Id,
    a.Title,
    cstitle = "substr(a.title, 0, 2)", // Select the result of substr(a.title, 0, 2).
    csnow = Convert.ToDateTime("now()"), // Select the result of now().
    // Select the result of a window function.

    count = fsql.Select<T2>().Count(),
    max = fsql.Select<T2>().Max(b => b.Id),
    min = fsql.Select<T2>().Min(b => b.Id),
    name = fsql.Select<T2>().First(b => b.name),

    // Navigation property
    t1Type = a.Type,

    // Subquery
    childs = fsql.Select<T2>().Where(b => b.t1_id == a.id).ToList()
  });
```

---

## 7. Query into a DTO

FreeSql maps DTO fields before executing single-table and multi-table queries, so the SQL selects the mapped columns.

For each property name, FreeSql checks the tables in `_tables`, starting with the primary table, and uses the first matching field.

For example, suppose tables A, B, and C each have an `id` field.

If the DTO declares `{ id, a1, a2, b1, b2 }`, FreeSql maps `A.id` by default. To use `C.id`, set `id = C.id` in the projection.

```csharp
fsql.Select<Song>().ToList<Dto>();
// 1. Select properties with names that match Song and return List<Dto>.

fsql.Select<Song>().ToList(a => new Dto { xxx = a.ext })
// 2. Select matching properties and override the mapping for ext. Returns List<Dto>.

fsql.Select<Song>().ToList(a => new Song { id = a.id })
// 3. Project to Song, select only id, and return List<Song>.

fsql.Select<Song>().ToList(a => new { id = a.id })
// 4. Project to an anonymous type and select only id.
```

> The result type and mapped columns depend on the projection overload.

```csharp
fsql.Select<Song>().ToList(a => new Dto(a.id))
// 5. Select id and return List<Dto>.

fsql.Select<Song>().ToList(a => new Dto(a.id) { xxx = a.ext })
// 6. Select id and ext and return List<Dto>.

fsql.Select<Song>().ToList(a => new Song(a.id))
// 7. Select id and return List<Song>.

fsql.Select<Song>().ToList(a => new Song(a.id) { ext = a.ext })
// 8. Select id and ext and return List<Song>.
```

> `GroupBy` methods use their own projection rules.

DTO queries automatically map scalar properties. Specify object properties in the projection.

> Navigation object: `ToList(a => new Dto { Catalog = a.Catalog })`

> Joined object: `ToList((a, b) => new Dto { Catalog = b })`

---

## 8. Parent-child relationships

```csharp
List<Category> t2 = fsql.Select<Category>.ToTreeList();
List<Category> t3 = fsql.Select<Category>().Where(a => a.Name == "家电").AsTreeCte().ToTreeList();
// AsTreeCte() uses a recursive CTE to find all descendants of the Appliances category (v1.6.0+).
```

`ToTreeList` assembles the results into a tree. Configure the parent-child navigation properties on the entity first.

```csharp
// Return the hierarchical path computed by AsTreeCte().
t4 = fsql.Select<Area>()
  .Where(a => a.Name == "中国")
  .AsTreeCte(a => a.Name + "[" + a.Code + "]")
  .OrderBy(a => a.Code)
  .ToList(a => new { item = a, level = Convert.ToInt32("a.cte_level"), path = "a.cte_path" });
Assert.Equal(4, t4.Count);
Assert.Equal("100000", t4[0].item.Code);
Assert.Equal("110000", t4[1].item.Code);
Assert.Equal("110100", t4[2].item.Code);
Assert.Equal("110101", t4[3].item.Code);
Assert.Equal("中国[100000]", t4[0].path);
Assert.Equal("中国[100000] -> 北京[110000]", t4[1].path);
Assert.Equal("中国[100000] -> 北京[110000] -> 北京市[110100]", t4[2].path);
Assert.Equal("中国[100000] -> 北京[110000] -> 东城区[110101]", t4[3].path);
```

## 9. Load related data

With a configured navigation property, you can load one-to-many or many-to-many relationships.

```csharp
fsql.Select<Tag>().IncludeMany(a => a.Goods).ToList();
```

For a one-to-many relationship without a configured navigation property, specify the relationship in the query.

```csharp
fsql.Select<Goods>().IncludeMany(a => a.Comment.Where(b => b.TagId == a.Id));
```

Limit each child collection to the first few rows to reduce I/O when, for example, a product has 2,000 comments.

```csharp
fsql.Select<Goods>().IncludeMany(a => a.Comment.Take(10));
```

Use `IncludeMany` with a DTO projection.

```csharp
// Define a class for this projection.
class Dto {
  public int TypeId { get; set; }
  public List<Goods > GoodsList { get; set; }
}

// Query Goods with up to 10 items in each of categories 1, 2, and 3.
var dto = new [] { 1,2,3 }.Select(a => new Dto { TypeId = a }).ToList();
dto.IncludeMany(d => d.GoodsList.Take(10).Where(gd => gd.TypeId == d.TypeId));

// Each item's GoodsList contains at most 10 rows.
```

Select individual fields from the child table to keep each result small.

```csharp
fsql.Select<Tag>().IncludeMany(a => a.Goods.Select(b => new Goods { Id = b.Id, Title = b.Title }));
// Load only the id and title columns from the goods table.
```

---

## 10. WhereCascade

`WhereCascade` applies a condition such as `IsDeleted` to each applicable table in the generated SQL.

The following query applies the condition to both entities.

```csharp
fsql.Select<t1>()
  .LeftJoin<t2>(...)
  .WhereCascade(x => x.IsDeleted == false)
  .ToList();
```

The generated SQL includes the condition for each table.

```sql
SELECT ...
FROM t1
LEFT JOIN t2 on ... AND (t2.IsDeleted = 0)
WHERE t1.IsDeleted = 0
```

The predicate applies wherever it can be evaluated against an entity, including subqueries.

---

## 11. WhereDynamicFilter

`ISelect.WhereDynamicFilter` builds query predicates from runtime filter criteria, such as input from a front end. It supports the following operators.

- `Contains`, `StartsWith`, `EndsWith`, `NotContains`, `NotStartsWith`, and `NotEndsWith` use SQL `LIKE` patterns such as `'%xx%'`, `'xx%'`, and `'%xx'`.
- `Equal` and `NotEqual` test equality and inequality.
- `GreaterThan` and `GreaterThanOrEqual` test the lower bound.
- `LessThan` and `LessThanOrEqual` test the upper bound.
- `Range` filters by a range.
- `DateRange` filters by a date range, with special handling that adds one day to `value[1]`.
- `Any` and `NotAny` test membership in a set of values, using SQL `IN` logic.
- `Custom` uses a custom parser.

```csharp
DynamicFilterInfo dyfilter = JsonConvert.DeserializeObject<DynamicFilterInfo>(@"
{
  ""Logic"": ""And"",
  ""Filters"":
  [
    { ""Field"": ""id"", ""Operator"": ""Equals"", ""Value"": 1 },
    {
      ""Logic"": ""Or"",
      ""Filters"":
      [
        { ""Field"": ""id"", ""Operator"": ""Equals"", ""Value"": 2 },
        { ""Field"": ""id"", ""Operator"": ""Equals"", ""Value"": 3 }
      ]
    }
  ]
}");
fsql.Select<Region>().WhereDynamicFilter(dyfilter).ToList();
//WHERE id = 1 AND (id = 2 OR id = 3)
```

---

## 12. ISelect.ToDelete and ISelect.ToUpdate

`ISelect.ToDelete` converts a query to a delete operation. Use it to delete rows identified by navigation predicates or joins.

```csharp
fsql.Select<T1>().Where(a => a.Options.xxx == 1).ToDelete().ExecuteAffrows();
```

The example executes the following SQL directly.

```sql
DELETE FROM `T1` WHERE id in (select a.id from T1 a left join Options b on b.t1id = a.id where b.xxx = 1)
```

Converting a query to a delete supports these operations.

- Preview the matching rows before executing the delete.
- Use query features such as `Limit(10)` to delete only the first 10 matching rows.

> `ISelect.ToUpdate` works similarly.

---

## 13. Custom expression functions

```csharp
[ExpressionCall]
public static class DbFunc {
  // Declare the context as static and use ThreadLocal storage.
  static ThreadLocal<ExpressionCallContext> context = new ThreadLocal<ExpressionCallContext>();

  public static DateTime FormatDateTime(this DateTime that, string arg1)
  {
    var up = context.Value;
    if (up.DataType == FreeSql.DataType.Sqlite) // Override translation for SQLite.
      up.Result = $"date_format({up.ParsedContent["that"]}, {up.ParsedContent["arg1"]})";
    return that;
  }
}

var sql1 = fsql.Select<SysModule>()
  .ToSql(a => a.CreateTime.FormatDateTime("yyyy-MM-dd"));
//SELECT date_format(a."CreateTime", 'yyyy-MM-dd') as1
//FROM "SysModule" a
```

Apply `[ExpressionCall]` to a static extension class or to an individual static method.

| ExpressionCallContext property | Type                         | Description                                     |
| ------------------------------ | ---------------------------- | ----------------------------------------------- |
| DataType                       | FreeSql.DataType             | Identifies the database provider.               |
| ParsedContent                  | Dictionary\<string, string\> | SQL translations of the arguments.              |
| DbParameter                    | DbParameter                  | Parameter created from `that`, when present.    |
| UserParameters                 | List\<DbParameter\>          | Additional parameters supplied by the function. |
| Result                         | string                       | SQL string produced by the expression function. |

> If the extension method returns `string`, FreeSql can use the returned value as `context.Value.Result`.

> Apply `[RawValue]` to arguments that should bypass parsing.

---

## 14. Share entity attributes with other ORMs

Use custom mapping to share the same entity attributes between FreeSql and another ORM.

> FreeSql 1.4.0 and later recognize the EF Core attributes `Key`, `Required`, `NotMapped`, `MaxLength`, `StringLength`, `DatabaseGenerated`, `Table`, and `Column`.

```csharp
fsql.Aop.ConfigEntity += (s, e) => {
  var attr = e.EntityType.GetCustomAttributes(typeof(MyTableAttribute), false).FirstOrDefault() as MyTableAttribute;
  if (attr != null)
    e.ModifyResult.Name = attr.Name; // Table name
};
fsql.Aop.ConfigEntityProperty += (s, e) => {
  var attr = e.Property.GetCustomAttributes(typeof(MyColumnAttribute), false).FirstOrDefault() as MyColumnAttribute;
  if (attr != null)
    e.ModifyResult.Name = attr.Name; // Column name
};

[MyTable("xxx")]
class YourEntity {
  [MyColumn("id")]
  public int pkid { get; set; }
}

class MyTableAttribute : Attribute {
  public string Name { get; }
  public MyTableAttribute(string name)
  {
    this.Name = name;
  }
}
class MyColumnAttribute : Attribute {
  public string Name { get; }
  public MyColumnAttribute(string name)
  {
    this.Name = name;
  }
}
```

---

## 15. Audit CRUD operations

Audit CRUD operations to identify SQL commands that take a long time to execute.

Register a handler for `CurdAfter`.

```csharp
fsql.Aop.CurdAfter += (s, e) => {
 if (e.ElapsedMilliseconds > 200) {
  // Log the command.
  // Notify the person responsible.
 }
};
```

The handler applies to CRUD operations issued by the FreeSql instance.

`CurdBefore` runs before SQL execution and can be used for logging or debugging.

---

## 16. Audit property values

Use `AuditValue` to set values consistently during inserts and updates, such as Snowflake IDs, creation timestamps, or application-specific values.

```csharp
fsql.Aop.AuditValue += (s, e) => {
  if (e.Column.CsType == typeof(long) &&
    e.Property.GetCustomAttribute<SnowflakeAttribute>(false) != null &&
    e.Value?.ToString() == "0")
    e.Value = new Snowflake().GetId();
};

class Order {
  [Snowflake]
  public long Id { get; set; }
  //...
}
```

When a `long` property has `[Snowflake]` and its current value is zero, the example assigns a Snowflake ID during an insert or update.

> Define `SnowflakeAttribute` and implement `new Snowflake().GetId()` in your application.

You can also check a naming convention in the handler, for example `if (e.Property.Name == "createtime") e.Value = DateTime.Now;`.

> In FreeSql 3.2.666 and later, set `e.ObjectAuditBreak = true` to stop auditing the remaining properties of that object.

## 17. ADO.NET extension methods

FreeSql provides Dapper-style `Select`, `Insert`, `Update`, and `Delete` extensions on `IDbConnection` and `IDbTransaction`.

```csharp
using FreeSql;

using (var conn = new SqlConnection(...))
{
  IFreeSql fsql = conn.GetIFreeSql();
  fsql.CodeFirst.IsNoneCommandParameter = true;
  fsql.CodeFirst.IsSyncStructureToUpper = true;
  fsql.Aop.CommandBefore += (_, e) => Trace.WriteLine(e.Command.CommandText);
  // Configure this once per application.

  conn.Select<T>().Where(...).ToList();

  conn.Insert(new T {}).ExecuteAffrows();
  conn.Update().SetSource(new T {}).ExecuteAffrows();
  conn.InsertOrUpdate().SetSource(new T {}).ExecuteAffrows();

  conn.Delete<T>().Where(...).ExecuteAffrows();
}
```

- `GetFreeSql()` returns the same `IFreeSql` instance for a given `SqlConnection`.
- You can configure AOP events on `fsql`, for example to monitor SQL execution.
- `IDbFirst` and `Transaction` are unavailable on this `IFreeSql` instance.

Configure entity attributes to add FreeSql to a project that already uses ADO.NET connections.

FreeSql recognizes most EF Core entity attributes.
