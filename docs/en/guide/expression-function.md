# Expression Functions

This is one of FreeSql's very special features, so don't miss the details in the documentation. Types that can be mapped can basically use corresponding expression functions, such as date, string, `IN` queries, arrays (PostgreSQL arrays), dictionaries (PostgreSQL HStore), etc.

SqlExt.xxx provides commonly used custom functions by default in FreeSql. For details, see [Window Functions](#window-functions).

## Lambda Concatenation

- Single Table

```csharp
Expression<Func<T, bool>> where = null;
where = where.And(b => b.num > 0);
where = where.Or(b => b.num > 0);
fsql.Select<T>().Where(where)
```

- Multiple Tables

```csharp
Expression<Func<HzyTuple<T1, T2, T3, T4, T5, T6>, bool>> where = null;
where = where.Or(a => a.t6.Id > 0);
fsql.Select<T1, T2, T3, T4, T5, T6>().Where(where)
```

## IN Query

```csharp
var t1 = fsql.Select<T>()
  .Where(a => new[] { 1, 2, 3 }.Contains(a.Id))
  .ToList();
//SELECT .. FROM ..
//WHERE (a.`Id` in (1,2,3))
```

> Optimized to prevent SQL errors when too many elements are in the `where in` clause, such as:
>
> [Err] ORA-01795: maximum number of expressions in a list is 1000
>
> Originally: where id in (1..1333)
>
> Now: where id in (1..500) or id in (501..1000) or id in (1001..1333)

## IN Multi-Column Query

```csharp
// Tuple Collection
var lst = new List<(Guid, DateTime)>();
lst.Add((Guid.NewGuid(), DateTime.Now));
lst.Add((Guid.NewGuid(), DateTime.Now));

var t2 = fsql.Select<T>()
  .Where(a => lst.Contains(a.Id, a.ct1))
  .ToList();
//SELECT .. FROM ..
//WHERE (a."Id" = '685ee1f6-bdf6-4719-a291-c709b8a1378f' AND a."ct1" = '2019-12-07 23:55:27' OR
//a."Id" = '5ecd838a-06a0-4c81-be43-1e77633b7404' AND a."ct1" = '2019-12-07 23:55:27')
```

> Starting with v3.2.650, use `.Where(a => lst.Any(b => b.Item1 == a.Id && b.Item2 == a.ct1))`.
>
> WHERE (id, code) in ((1,'code1'), (2,'code2')) Implementation code: [Custom expression for a multi-column IN query (Chinese)](../../extra/issues-in-valuetype.md)

## IN Subquery

```csharp
fsql.Select<Topic>()
  .Where(a => fsql.Select<Topic>().As("b").ToList(b => b.Id).Contains(a.Id))
  .ToList();
//SELECT a.`Id`, a.`Title`, a.`Clicks`, a.`CreateTime`, a.`CategoryId`
//FROM `Topic` a
//WHERE (((a.`Id`) in (SELECT b.`Id`
//    FROM `Topic` b)))
```

## EXISTS Subquery

```csharp
fsql.Select<Topic>()
  .Where(a => fsql.Select<Topic>().As("b").Where(b => b.Id == a.Id).Any())
  .ToList();
//SELECT a.`Id`, a.`Title`, a.`Clicks`, a.`CreateTime`, a.`CategoryId`
//FROM `Topic` a
//WHERE (exists(SELECT 1
//    FROM `Topic` b
//    WHERE (b.`Id` = a.`Id`)
//    limit 0,1))
```

> Tip: Since the subquery entity class is the same as the upper level, use As("b") to specify the alias for differentiation

## Find Data Created Today

```csharp
fsql.Select<T>()
  .Where(a => a.CreateTime.Date == DateTime.Today)
  .ToList();
// Compare the date component directly.

fsql.Select<T>()
  .Where(a => a.CreateTime.BetweenEnd(DateTime.Today, DateTime.Today.AddDays(1)))
  .ToList();
// Filter by a half-open date range.

fsql.Select<T>()
  .Where(a => a.CreateTime.Subtract(DateTime.Today).TotalDays == 0)
  .ToList();
// SQL Server: WHERE datediff(day, today, CreateTime) = 0
```

> On SQL Server, FreeSql generates `N''` literals for `nvarchar` columns and `''` literals for `varchar` columns, helping SQL Server use the appropriate index.

## Date Formatting

```csharp
fsql.Select<T>()
  .First(a => a.CreateTime.ToString("HH:mm:ss"));
// SELECT date_format(a.`CreateTime`, '%H:%i:%s') as1
// FROM `xxx` a
// limit 0,1
```

> v1.5.0 supports common C# date formats: yyyy MM dd HH mm ss yy M d H hh h m s tt t

> tt t stands for AM PM

## Window Functions

```csharp
fsql.Select<T1, T2>()
  .InnerJoin((a, b) => b.Id == a.Id)
  .ToList((a, b) => new
  {
    Id = a.Id,
    EdiId = b.Id,
    over1 = SqlExt.Rank().Over().OrderBy(a.Id).OrderByDescending(b.EdiId).ToValue()
  });
```

> v1.6.0 adds support for [custom parsing](#custom-parsing) features, including SqlExt.Rank().Over().PartitionBy(...), MySql group_concat functions. PR contributions are welcome.

FreeSql integrates SqlExt.cs extension parsing methods by default:

| lambda                                              | sql                                                | Description                     |
| --------------------------------------------------- | -------------------------------------------------- | ------------------------------- |
| SqlExt.IsNull(id, 0)                                | isnull/ifnull/coalesce/nvl                         | Compatible with major databases |
| SqlExt.DistinctCount(id)                            | count(distinct id)                                 |                                 |
| SqlExt.DateDiff("day", start, end)                 | Database-specific date difference function        | Date difference                |
| SqlExt.AggregateCount()                             | count(1)                                           | Aggregate function             |
| SqlExt.AggregateCount(id > 0)                       | sum(case when id > 0 then 1 else 0 end)            |                                 |
| SqlExt.AggregateSum(id)                             | sum(id)                                            |                                 |
| SqlExt.AggregateAvg(id)                             | avg(id)                                            |                                 |
| SqlExt.AggregateMax(id)                             | max(id)                                            |                                 |
| SqlExt.AggregateMin(id)                             | min(id)                                            |                                 |
| SqlExt.Ntile(5).Over().OrderBy(id).ToValue()        | ntile(5) over(order by id)                        | Window function                |
| SqlExt.GreaterThan                                  | &gt;                                               | Greater than                    |
| SqlExt.GreaterThanOrEqual                           | &gt;=                                              | Greater than or equal to        |
| SqlExt.LessThan                                     | &lt;                                               | Less than                       |
| SqlExt.LessThanOrEqual                              | &lt;=                                              | Less than or equal to           |
| SqlExt.EqualIsNull                                  | IS NULL                                            | Is NULL                         |
| SqlExt.CaseDict(input, dictionary)                 | case when .. end                                   | Case based on dictionary        |
| SqlExt.GroupConcat                                  | group_concat(distinct .. order by .. separator ..) | MySql                           |
| SqlExt.FindInSet                                    | find_in_set(str, strlist)                          | MySql                           |
| SqlExt.StringAgg                                    | string_agg(.., ..)                                 | PostgreSQL                      |
| SqlExt.Rank().Over().PartitionBy().ToValue()        | rank() over(partition by xx)                       | Window function                 |
| SqlExt.DenseRank().Over().PartitionBy().ToValue()   | dense_rank() over(partition by xx)                 |                                 |
| SqlExt.Count(id).Over().PartitionBy().ToValue()     | count(id) over(partition by xx)                    |                                 |
| SqlExt.Sum(id).Over().PartitionBy().ToValue()       | sum(id) over(partition by xx)                      |                                 |
| SqlExt.Avg(id).Over().PartitionBy().ToValue()       | avg(id) over(partition by xx)                      |                                 |
| SqlExt.Max(id).Over().PartitionBy().ToValue()       | max(id) over(partition by xx)                      |                                 |
| SqlExt.Min(id).Over().PartitionBy().ToValue()       | min(id) over(partition by xx)                      |                                 |
| SqlExt.RowNumber().Over().PartitionBy().ToValue()   | row_number() over(partition by xx)                |                                 |

> The above functionalities are implemented using the [custom parsing](#custom-parsing) feature

## Raw SQL expressions

`SqlExt.InternalRawSql<T>` inserts the supplied SQL into the translated expression unchanged. It is useful for database-specific functions or temporary expressions:

```csharp
var sql = fsql.Select<Topic>()
  .ToSql(a => new
  {
    Id = a.Id,
    Score = SqlExt.InternalRawSql<int>("Id * 1")
  });
```

The `InternalRawSql<T>` argument is marked with `[RawValue]`, so it is not parameterized or escaped. Only pass trusted fixed SQL; never concatenate user input.

## Subquery Join

> v1.8.0+ uses string.Join + ToList to concatenate multiple rows of subquery results into a single string, such as "1,2,3,4"

```csharp
fsql.Select<Topic>().ToList(a => new {
  id = a.Id,
  concat = string.Join(",", fsql.Select<StringJoin01>().ToList(b => b.Id))
});
//SELECT a.`Id`, (SELECT group_concat(b.`Id` separator ',')
//    FROM `StringJoin01` b)
//FROM `Topic` a
```

> Tip: Subquery string.Join + ToList adapts to SQL Server, PostgreSQL, Oracle, MySQL, SQLite, Firebird, DuckDB, Dameng, KingbaseES, GBase, and HighGo [#405](https://github.com/dotnetcore/FreeSql/issues/405)

## Subtable First/Count/Sum/Max/Min/Avg

```csharp
fsql.Select<Category>().ToList(a => new
{
  all = a,
  first = fsql.Select<Topic>().Where(b => b.CategoryId == a.Id).First(b => b.Id),
  count = fsql.Select<Topic>().Where(b => b.CategoryId == a.Id).Count(),
  sum = fsql.Select<Topic>().Where(b => b.CategoryId == a.Id).Sum(b => b.Clicks),
  max = fsql.Select<Topic>().Where(b => b.CategoryId == a.Id).Max(b => b.Clicks),
  min = fsql.Select<Topic>().Where(b => b.CategoryId == a.Id).Min(b => b.Clicks),
  avg = fsql.Select<Topic>().Where(b => b.CategoryId == a.Id).Avg(b => b.Clicks)
});
```

## Subtable ToList

> Versions 3.2.650+ execute at most 3 SQL queries

```csharp
fsql.Select<Topic>().ToList(a => new
{
  all = a,
  list1 = fsql.Select<T2>().ToList(),
  list2 = fsql.Select<T2>().Where(b => b.TopicId == a.Id).ToList()
});

fsql.Select<Topic>()
  .GroupBy(a => new { a.Author })
  .WithTempQuery(a => new { Author = a.Key.Author, Count = a.Count() })
  .ToList(a => new
  {
    a.Author, a.Count,
    list1 = fsql.Select<T2>().ToList(),
    list2 = fsql.Select<T2>().Where(b => b.Author == a.Author).ToList()
  });
```

## Custom Parsing

```csharp
[ExpressionCall]
public static class DbFunc {
  // Required definition static + ThreadLocal
  static ThreadLocal<ExpressionCallContext> context = new ThreadLocal<ExpressionCallContext>();

  public static DateTime FormatDateTime(this DateTime that, string arg1)
  {
    var up = context.Value;
    if (up.DataType == FreeSql.DataType.Sqlite) // Rewrite content
      up.Result = $"date_format({up.ParsedContent["that"]}, {up.ParsedContent["arg1"]})";
    return that;
  }
}

var sql1 = fsql.Select<SysModule>()
  .ToSql(a => a.CreateTime.FormatDateTime("yyyy-MM-dd"));
//SELECT date_format(a."CreateTime", 'yyyy-MM-dd') as1
//FROM "SysModule" a
```

The `[ExpressionCall]` attribute can be marked on static extension classes as well as on individual static methods.

| ExpressionCallContext Property | Type                         | Description                                                |
| ------------------------------ | ---------------------------- | ---------------------------------------------------------- |
| DataType                       | FreeSql.DataType             | Used to implement different database adaptation conditions |
| ParsedContent                  | Dictionary\<string, string\> | Parsing results of function parameters                     |
| DbParameter                    | DbParameter                  | The parameterized object for `that` (may be null)          |
| UserParameters                 | List\<DbParameter\>          | Additional parameterized objects                           |
| Result                         | string                       | The SQL string representing the expression function        |

> When the return value of the extension method is `string`, its return value can also be used as `context.Value.Result`.

> To skip parsing specific parameters, use the `[RawValue]` attribute.

## DbParameter

By default, FreeSql translates values in `Where(lambda)` to SQL literals. Enable lambda parameterization to send them as parameters and help the database reuse execution plans.

```csharp
var fsql = new FreeSqlBuilder() // Be sure to define it as a Singleton
  .UseGenerateCommandParameterWithLambda(true)
  ...

var id = 1;
fsql.Select<Song>().Where(a => a.Id == id).ToList();
//SELECT .. FROM `Song` a WHERE `Id` = @exp_0
```

The generated parameter objects' `DbType`, `Size`, `Precision`, and `Scale` values are set to default optimizations, consistent with the entity property definitions.

**Special Operation:**

> If you don't want the `string` parameter's `Size` to match the entity property, you can use custom expression function functionality, as shown below:

```csharp
var name = "testname";
fsql.Select<TestMySqlStringIsNullable>()
  .Where(a => a.varchar == name).ToList();

fsql.Select<TestMySqlStringIsNullable>()
  .Where(a => a.varchar == name.SetDbParameter(10)).ToList();

public class TestMySqlStringIsNullable {
  public Guid id { get; set; }

  [Column(DbType = "varchar(100)")]
  public string varchar { get; set; }
}

[ExpressionCall]
public static class DbFunc {
  static ThreadLocal<ExpressionCallContext> context = new ThreadLocal<ExpressionCallContext>();

  public static string SetDbParameter(this string that, int size)
  {
    if (context.Value.DbParameter != null)
      context.Value.DbParameter.Size = size;
    return context.Value.ParsedContent["that"];
  }
}
```

In the first statement, the parameter object's `Size` is 100, while in the second, it is 10:

![image](https://user-images.githubusercontent.com/16286519/69433211-2c5fcf80-0d76-11ea-8eec-963eb37199c5.png)

## Expression Function Reference

| Expression | MySQL | SQL Server | PostgreSQL | Oracle | Description |
| ------------- | ----------------------------- | --------------------------------------- | ----------------------------- | ----------------------------- | ---------------------------------- |
| `a ? b : c` | `case when a then b else c end` | `case when a then b else c end` | `case when a then b else c end` | `case when a then b else c end` | Returns b when a is true, otherwise c |
| `a ?? b` | `ifnull(a, b)` | `isnull(a, b)` | `coalesce(a, b)` | `nvl(a, b)` | Returns b when a is null |
| `Number + number` | `a + b` | `a + b` | `a + b` | `a + b` | Adds two numbers |
| `Number + string` | `concat(a, b)` | `cast(a as varchar) + cast(b as varchar)` | `cast(a as varchar) \|\| b` | `a\|\| b` | Concatenates the operands when either one is a string |
| `a - b` | `a - b` | `a - b` | `a - b` | `a - b` | Subtraction |
| `a * b` | `a * b` | `a * b` | `a * b` | `a * b` | Multiplication |
| `a / b` | `a / b` | `a / b` | `a / b` | `a / b` | Division |
| `a / b` | `a div b` | `a / b` | `a / b` | `trunc(a / b)` | Integer division (a and b are integers) |
| `a % b` | `a % b` | `a % b` | `a % b` | `mod(a,b)` | Remainder |

### Arrays

| Expression | MySQL | SQL Server | PostgreSQL | Oracle | Description |
| -------------------- | --------------------------- | --------------------------- | --------------------------------------------------------- | --------------------------- | ------------------ |
| `a.Length` | - | - | `case when a is null then 0 else array_length(a,1) end` | - | Array length |
| `constantArray.Length` | - | - | `array_length(array[element1, element2, ...],1)` | - | Array length |
| `a.Any()` | - | - | `case when a is null then 0 else array_length(a,1) end > 0` | - | Checks whether the array has any elements |
| `constantArray.Contains(b)` | `b in (element1, element2, ...)` | `b in (element1, element2, ...)` | `b in (element1, element2, ...)` | `b in (element1, element2, ...)` | IN query |
| `a.Contains(b)` | - | - | `a @> array[b]` | - | Checks whether array a contains b |
| `a.Concat(b)` | - | - | `a \|\| b` | - | Concatenates arrays |
| `a.Count()` | - | - | Same as a.Length | - | Array length |

Use `select.Where(a => new[] { 1, 2, 3 }.Contains(a.xxx))` to translate a constant array into a SQL `IN` list.

For a PostgreSQL array column, use `select.Where(a => a.xxxs.Contains(1))` to test whether the stored array contains an element.

### Dictionaries (`Dictionary<string, string>`)

| Expression | MySQL | SQL Server | PostgreSQL | Oracle | Description |
| ---------------- | ----- | --------- | ------------------------------------------------------------ | ------ | --------------------- |
| `a.Count` | - | - | `case when a is null then 0 else array_length(akeys(a),1) end` | - | Number of dictionary entries |
| `a.Keys` | - | - | `akeys(a)` | - | Returns an array of all keys |
| `a.Values` | - | - | `avals(a)` | - | Returns an array of all values |
| `a.Contains(b)` | - | - | `a @> b` | - | Checks whether the dictionary contains b |
| `a.ContainsKey(b)` | - | - | `a ? b` | - | Checks whether the dictionary contains key b |
| `a.Concat(b)` | - | - | `a \|\| b` | - | Concatenates dictionaries |
| `a.Count()` | - | - | Same as a.Count | - | Number of dictionary entries |

### JSON JToken/JObject/JArray

| Expression | MySQL | SQL Server | PostgreSQL | Oracle | Description |
| ---------------- | ----- | --------- | ---------------------------------------- | ------ | ---------------------- |
| `a.Count` | - | - | `jsonb_array_length(coalesce(a, '[]'))` | - | JSON array length |
| `a.Any()` | - | - | `jsonb_array_length(coalesce(a, '[]')) > 0` | - | Checks whether the JSON array has any elements |
| `a.Contains(b)` | - | - | `coalesce(a, '{}') @> b::jsonb` | - | Checks whether the JSON value contains b |
| `a.ContainsKey(b)` | - | - | `coalesce(a, '{}') ? b` | - | Checks whether the JSON object contains key b |
| `a.Concat(b)` | - | - | `coalesce(a, '{}') \|\| b::jsonb` | - | Concatenates two JSON values |
| `Parse(a)` | - | - | `a::jsonb` | - | Parses a string as JSON |
| `a.Field["x"]` | - | - | `a.Field->x` | - | Accesses a JSON member |

### Strings

| Expression | MySQL | SQL Server | PostgreSQL | Oracle | SQLite |
| ----------------------- | --------------------- | ---------------------- | ---------------------------------------------------- | ---------------------------------------------------- | ---------------------------------------------------- |
| `string.Empty` | `''` | `''` | `''` | `''` | `''` |
| `string.IsNullOrEmpty(a)` | `(a is null or a = '')` | `(a is null or a = '')` | `(a is null or a = '')` | `(a is null or a = '')` | `(a is null or a = '')` |
| `string.Concat(a,b,c...)` | `concat(a, b, c)` | `a + b + c` | `a \|\| b \|\| c` | `a \|\| b \|\| c` | `a \|\| b \|\| c` |
| `a.CompareTo(b)` | `strcmp(a, b)` | - | `case when a = b then 0 when a > b then 1 else -1 end` | `case when a = b then 0 when a > b then 1 else -1 end` | `case when a = b then 0 when a > b then 1 else -1 end` |
| `a.Contains('b')` | `a like '%b%'` | `a like '%b%'` | `a ilike'%b%'` | `a like '%b%'` | `a like '%b%'` |
| `a.EndsWith('b')` | `a like '%b'` | `a like '%b'` | `a ilike'%b'` | `a like '%b'` | `a like '%b'` |
| `a.IndexOf(b)` | `locate(a, b) - 1` | `locate(a, b) - 1` | `strpos(a, b) - 1` | `instr(a, b, 1, 1) - 1` | `instr(a, b) - 1` |
| `a.Length` | `char_length(a)` | `len(a)` | `char_length(a)` | `length(a)` | `length(a)` |
| `a.PadLeft(b, c)` | `lpad(a, b, c)` | - | `lpad(a, b, c)` | `lpad(a, b, c)` | `lpad(a, b, c)` |
| `a.PadRight(b, c)` | `rpad(a, b, c)` | - | `rpad(a, b, c)` | `rpad(a, b, c)` | `rpad(a, b, c)` |
| `a.Replace(b, c)` | `replace(a, b, c)` | `replace(a, b, c)` | `replace(a, b, c)` | `replace(a, b, c)` | `replace(a, b, c)` |
| `a.StartsWith('b')` | `a like 'b%'` | `a like 'b%'` | `a ilike'b%'` | `a like 'b%'` | `a like 'b%'` |
| `a.Substring(b, c)` | `substr(a, b, c + 1)` | `substring(a, b, c + 1)` | `substr(a, b, c + 1)` | `substr(a, b, c + 1)` | `substr(a, b, c + 1)` |
| `a.ToLower` | `lower(a)` | `lower(a)` | `lower(a)` | `lower(a)` | `lower(a)` |
| `a.ToUpper` | `upper(a)` | `upper(a)` | `upper(a)` | `upper(a)` | `upper(a)` |
| `a.Trim` | `trim(a)` | `trim(a)` | `trim(a)` | `trim(a)` | `trim(a)` |
| `a.TrimEnd` | `rtrim(a)` | `rtrim(a)` | `rtrim(a)` | `rtrim(a)` | `rtrim(a)` |
| `a.TrimStart` | `ltrim(a)` | `ltrim(a)` | `ltrim(a)` | `ltrim(a)` | `ltrim(a)` |
| `a.FirstOrDefault` | `substr(a,1,1)` | `substring(a,1,1)` | `substr(a,1,1)` | `substr(a,1,1)` | `substr(a,1,1)` |

> String functions in query predicates can affect performance.

### Dates

| Expression | MySQL | SQL Server | PostgreSQL | Oracle |
| -------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| `DateTime.Now` | `now()` | `getdate()` | `current_timestamp` | `systimestamp` |
| `DateTime.UtcNow` | `utc_timestamp()` | `getutcdate()` | `(current_timestamp at time zone 'UTC')` | `sys_extract_utc(systimestamp)` |
| `DateTime.Today` | `curdate()` | `convert(char(10),getdate(),120)` | `current_date` | `trunc(systimestamp)` |
| `DateTime.MaxValue` | `cast('9999/12/31 23:59:59' as datetime)` | `'9999/12/31 23:59:59'` | `'9999/12/31 23:59:59'::timestamp` | `to_timestamp('9999-12-31 23:59:59','YYYY-MM-DD HH24:MI:SS.FF6')` |
| `DateTime.MinValue` | `cast('0001/1/1 0:00:00' as datetime)` | `'1753/1/1 0:00:00'` | `'0001/1/1 0:00:00'::timestamp` | `to_timestamp('0001-01-01 00:00:00','YYYY-MM-DD HH24:MI:SS.FF6')` |
| `DateTime.Compare(a, b)` | `a - b` | `a - b` | `extract(epoch from a::timestamp-b::timestamp)` | `extract(day from (a-b))` |
| `DateTime.DaysInMonth(a, b)` | `dayofmonth(last_day(concat(a, '-', b, '-1')))` | `datepart(day, dateadd(day, -1, dateadd(month, 1, cast(a as varchar) + '-' + cast(b as varchar) + '-1')))` | `extract(day from (a \|\| '-' \|\| b \|\| '-01')::timestamp+'1 month'::interval-'1 day'::interval)` | `cast(to_char(last_day(a \|\| '-' \|\| b \|\| '-01'),'DD') as number)` |
| `DateTime.Equals(a, b)` | `a = b` | `a = b` | `a = b` | `a = b` |
| `DateTime.IsLeapYear(a)` | `a%4=0 and a%100<>0 or a%400=0` | `a%4=0 and a%100<>0 or a%400=0` | `a%4=0 and a%100<>0 or a%400=0` | `mod(a,4)=0 AND mod(a,100)<>0 OR mod(a,400)=0` |
| `DateTime.Parse(a)` | `cast(a as datetime)` | `cast(a as datetime)` | `a::timestamp` | `to_timestamp(a,'YYYY-MM-DD HH24:MI:SS.FF6')` |
| `a.AddDays(b)` | `date_add(a, interval b day)` | `dateadd(day, b, a)` | `a::timestamp+(b \|\| ' day')::interval` | `a + b` |
| `a.AddHours(b)` | `date_add(a, interval b hour)` | `dateadd(hour, b, a)` | `a::timestamp+(b \|\| ' hour')::interval` | `a + b/24` |
| `a.AddMilliseconds(b)` | `date_add(a, interval b*1000 microsecond)` | `dateadd(millisecond, b, a)` | `a::timestamp+(b \|\| ' milliseconds')::interval` | `a + b/86400000` |
| `a.AddMinutes(b)` | `date_add(a, interval b minute)` | `dateadd(minute, b, a)` | `a::timestamp+(b \|\| ' minute')::interval` | `a + b/1440` |
| `a.AddMonths(b)` | `date_add(a, interval b month)` | `dateadd(month, b, a)` | `a::timestamp+(b \|\| ' month')::interval` | `add_months(a,b)` |
| `a.AddSeconds(b)` | `date_add(a, interval b second)` | `dateadd(second, b, a)` | `a::timestamp+(b \|\| ' second')::interval` | `a + b/86400` |
| `a.AddTicks(b)` | `date_add(a, interval b/10 microsecond)` | `dateadd(millisecond, b / 10000, a)` | `a::timestamp+(b \|\| ' microseconds')::interval` | `a + b/86400000000` |
| `a.AddYears(b)` | `date_add(a, interval b year)` | `dateadd(year, b, a)` | `a::timestamp+(b \|\| ' year')::interval` | `add_months(a,b*12)` |
| `a.Date` | `cast(date_format(a, '%Y-%m-%d') as datetime)` | `convert(char(10),a,120)` | `a::date` | `trunc(a)` |
| `a.Day` | `dayofmonth(a)` | `datepart(day, a)` | `extract(day from a::timestamp)` | `cast(to_char(a,'DD') as number)` |
| `a.DayOfWeek` | `dayofweek(a)` | `datepart(weekday, a) - 1` | `extract(dow from a::timestamp)` | `case when to_char(a)='7' then 0 else cast(to_char(a) as number) end` |
| `a.DayOfYear` | `dayofyear(a)` | `datepart(dayofyear, a)` | `extract(doy from a::timestamp)` | `cast(to_char(a,'DDD') as number)` |
| `a.Hour` | `hour(a)` | `datepart(hour, a)` | `extract(hour from a::timestamp)` | `cast(to_char(a,'HH24') as number)` |
| `a.Millisecond` | `floor(microsecond(a) / 1000)` | `datepart(millisecond, a)` | `extract(milliseconds from a::timestamp)-extract(second from a::timestamp)*1000` | `cast(to_char(a,'FF3') as number)` |
| `a.Minute` | `minute(a)` | `datepart(minute, a)` | `extract(minute from a::timestamp)` | `cast(to_char(a,'MI') as number)` |
| `a.Month` | `month(a)` | `datepart(month, a)` | `extract(month from a::timestamp)` | `cast(to_char(a,'MM') as number)` |
| `a.Second` | `second(a)` | `datepart(second, a)` | `extract(second from a::timestamp)` | `cast(to_char(a,'SS') as number)` |
| `a.Subtract(b)` | `timestampdiff(microsecond, b, a)` | `datediff(millisecond, b, a) * 1000` | `(extract(epoch from a::timestamp-b::timestamp)*1000000)` | `a - b` |
| `a.Ticks` | `timestampdiff(microsecond, '0001-1-1', a) * 10` | `datediff(millisecond, '1970-1-1', a) * 10000 + 621355968000000000` | `extract(epoch from a::timestamp)*10000000+621355968000000000` | `cast(to_char(a,'FF7') as number)` |
| `a.TimeOfDay` | `timestampdiff(microsecond, date_format(a, '%Y-%m-%d'), a)` | `'1970-1-1 ' + convert(varchar, a, 14)` | `extract(epoch from a::time)*1000000` | `a - trunc(a)` |
| `a.Year` | `year(a)` | `datepart(year, a)` | `extract(year from a::timestamp)` | `cast(to_char(a,'YYYY') as number)` |
| `a.Equals(b)` | `a = b` | `a = b` | `a = b` | `a = b` |
| `a.CompareTo(b)` | `a - b` | `a - b` | `a - b` | `a - b` |
| `a.ToString()` | `date_format(a, '%Y-%m-%d %H:%i:%s.%f')` | `convert(varchar, a, 121)` | `to_char(a, 'YYYY-MM-DD HH24:MI:SS.US')` | `to_char(a,'YYYY-MM-DD HH24:MI:SS.FF6')` |

### Math Functions

| Expression | MySQL | SQL Server | PostgreSQL | Oracle |
| ---------------- | ------------------ | ------------------ | ------------------ | ------------------ |
| `Math.Abs(a)` | `abs(a)` | `abs(a)` | `abs(a)` | `abs(a)` |
| `Math.Acos(a)` | `acos(a)` | `acos(a)` | `acos(a)` | `acos(a)` |
| `Math.Asin(a)` | `asin(a)` | `asin(a)` | `asin(a)` | `asin(a)` |
| `Math.Atan(a)` | `atan(a)` | `atan(a)` | `atan(a)` | `atan(a)` |
| `Math.Atan2(a, b)` | `atan2(a, b)` | `atan2(a, b)` | `atan2(a, b)` | - |
| `Math.Ceiling(a)` | `ceiling(a)` | `ceiling(a)` | `ceiling(a)` | `ceil(a)` |
| `Math.Cos(a)` | `cos(a)` | `cos(a)` | `cos(a)` | `cos(a)` |
| `Math.Exp(a)` | `exp(a)` | `exp(a)` | `exp(a)` | `exp(a)` |
| `Math.Floor(a)` | `floor(a)` | `floor(a)` | `floor(a)` | `floor(a)` |
| `Math.Log(a)` | `log(a)` | `log(a)` | `log(a)` | `log(e,a)` |
| `Math.Log10(a)` | `log10(a)` | `log10(a)` | `log10(a)` | `log(10,a)` |
| `Math.PI` | `3.1415926535897931` | `3.1415926535897931` | `3.1415926535897931` | `3.1415926535897931` |
| `Math.Pow(a, b)` | `pow(a, b)` | `power(a, b)` | `pow(a, b)` | `power(a, b)` |
| `Math.Round(a, b)` | `round(a, b)` | `round(a, b)` | `round(a, b)` | `round(a, b)` |
| `Math.Sign(a)` | `sign(a)` | `sign(a)` | `sign(a)` | `sign(a)` |
| `Math.Sin(a)` | `sin(a)` | `sin(a)` | `sin(a)` | `sin(a)` |
| `Math.Sqrt(a)` | `sqrt(a)` | `sqrt(a)` | `sqrt(a)` | `sqrt(a)` |
| `Math.Tan(a)` | `tan(a)` | `tan(a)` | `tan(a)` | `tan(a)` |
| `Math.Truncate(a)` | `truncate(a, 0)` | `floor(a)` | `trunc(a, 0)` | `trunc(a, 0)` |

### Type Conversions

| Expression | MySQL | SQL Server | PostgreSQL | Oracle | SQLite |
| ------------------------------------------ | ---------------------------- | ---------------------------------- | ---------------------------------------- | ------------------------------------------- | --------------------------------- |
| `Convert.ToBoolean(a) \| bool.Parse(a)` | `a not in ('0','false')` | `a not in ('0','false')` | `a::varchar not in ('0','false','f','no')` | - | `a not in ('0','false')` |
| `Convert.ToByte(a) \| byte.Parse(a)` | `cast(a as unsigned)` | `cast(a as tinyint)` | `a::int2` | `cast(a as number)` | `cast(a as int2)` |
| `Convert.ToChar(a)` | `substr(cast(a as char),1,1)` | `substring(cast(a as nvarchar),1,1)` | `substr(a::char,1,1)` | `substr(to_char(a),1,1)` | `substr(cast(a as character),1,1)` |
| `Convert.ToDateTime(a) \| DateTime.Parse(a)` | `cast(a as datetime)` | `cast(a as datetime)` | `a::timestamp` | `to_timestamp(a,'YYYY-MM-DD HH24:MI:SS.FF6')` | `datetime(a)` |
| `Convert.ToDecimal(a) \| decimal.Parse(a)` | `cast(a as decimal(36,18))` | `cast(a as decimal(36,19))` | `a::numeric` | `cast(a as number)` | `cast(a as decimal(36,18))` |
| `Convert.ToDouble(a) \| double.Parse(a)` | `cast(a as decimal(32,16))` | `cast(a as decimal(32,16))` | `a::float8` | `cast(a as number)` | `cast(a as double)` |
| `Convert.ToInt16(a) \| short.Parse(a)` | `cast(a as signed)` | `cast(a as smallint)` | `a::int2` | `cast(a as number)` | `cast(a as smallint)` |
| `Convert.ToInt32(a) \| int.Parse(a)` | `cast(a as signed)` | `cast(a as int)` | `a::int4` | `cast(a as number)` | `cast(a as smallint)` |
| `Convert.ToInt64(a) \| long.Parse(a)` | `cast(a as signed)` | `cast(a as bigint)` | `a::int8` | `cast(a as number)` | `cast(a as smallint)` |
| `Convert.ToSByte(a) \| sbyte.Parse(a)` | `cast(a as signed)` | `cast(a as tinyint)` | `a::int2` | `cast(a as number)` | `cast(a as smallint)` |
| `Convert.ToSingle(a) \| float.Parse(a)` | `cast(a as decimal(14,7))` | `cast(a as decimal(14,7))` | `a::float4` | `cast(a as number)` | `cast(a as float)` |
| `Convert.ToString(a)` | `cast(a as char)` | `cast(a as nvarchar)` | `a::varchar` | `to_char(a)` | `cast(a as character)` |
| `Convert.ToUInt16(a) \| ushort.Parse(a)` | `cast(a as unsigned)` | `cast(a as smallint)` | `a::int2` | `cast(a as number)` | `cast(a as unsigned)` |
| `Convert.ToUInt32(a) \| uint.Parse(a)` | `cast(a as unsigned)` | `cast(a as int)` | `a::int4` | `cast(a as number)` | `cast(a as decimal(10,0))` |
| `Convert.ToUInt64(a) \| ulong.Parse(a)` | `cast(a as unsigned)` | `cast(a as bigint)` | `a::int8` | `cast(a as number)` | `cast(a as decimal(21,0))` |
| `Guid.Parse(a)` | `substr(cast(a as char),1,36)` | `cast(a as uniqueidentifier)` | `a::uuid` | `substr(to_char(a),1,36)` | `substr(cast(a as character),1,36)` |
| `Guid.NewGuid()` | - | `newid()` | - | - | - |
| `new Random().NextDouble()` | `rand()` | `rand()` | `random()` | `dbms_random.value` | `random()` |
