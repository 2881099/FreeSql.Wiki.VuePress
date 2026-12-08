---
title: PostgreSQL
---

<!-- # FreeSql.Provider.PostgreSQL -->

Install the `FreeSql.Provider.PostgreSQL` NuGet package.

## CodeFirst Schema

Use `[Table(Name = "schema.table")]` to map an entity to a specific PostgreSQL schema. When CodeFirst creates a missing schema, it quotes the schema name so that names containing uppercase letters or PostgreSQL reserved words follow PostgreSQL's identifier rules.

```csharp
[Table(Name = "Order.SchemaTopic")]
class SchemaTopic
{
    public int Id { get; set; }
}
```

The dot in `Table.Name` separates the schema name from the table name. CodeFirst does not currently support dots within table, schema, or database names.

## Arrays and Dictionaries

PostgreSQL supports array types such as `int[]` and `string[]`, as well as dictionaries of type `Dictionary<string, string>`.

```csharp
class model
{
    public int id { get; set; }
    public int[] tagIds { get; set; } // Maps to a PostgreSQL array
    public string[] tagNames { get; set; }

    public Dictionary<string, string> dict { get; set; } // Maps to hstore
}

// These queries can use indexes.
fsql.Select<model>().Where(a => a.tagIds.Contains(100)).ToList();
fsql.Select<model>().Where(a => a.dict.ContainsKey("key1")).ToList();
```

See also [Using PostgreSQL Arrays with FreeSql](https://www.cnblogs.com/FreeSql/p/16351417.html).

## JSONB

PostgreSQL can deliver JSON query performance comparable to MongoDB, making it an option for storing data with a flexible structure.

`FreeSql.Provider.PostgreSQL` uses `Newtonsoft.Json.Linq` by default to map `jsonb` columns. You can use any of the following three types.

```csharp
class model
{
    public JToken jsonb1 { get; set; }
    public JObject jsonb2 { get; set; }
    public JArray jsonb3 { get; set; }
}

// JSONB queries can use indexes.
fsql.Select<model>().Where(a => a.jsonb1.ContainsKey("key1")).ToList();
//SQL: WHERE coalesce(a.jsonb1, '{}') ? 'key1'

fsql.Select<model>().Where(a => a.jsonb2["key1"].ContainsKey("key2")).ToList();
//SQL: WHERE coalesce(a.jsonb2->key1, '{}') ? 'key2'

fsql.Select<model>().Where(a => a.jsonb2.Contains(JToken.Parse("{key1:'xxx'}"))).ToList();
//SQL: WHERE coalesce(a.jsonb2, '{}') @> '{"key1":'xxx'}'::jsonb

fsql.Select<model>().Where(a => a.jsonb2["key1"]["key2"].ToString() == "xxx").ToList();
//SQL: WHERE (a.jsonb2->key1->key2)::text = 'xxx'

fsql.Select<model>().Where(a => int.Parse(a.jsonb2["key1"]["key2"].ToString()) > 100).ToList();
//SQL: WHERE (a.jsonb2->key1->key2)::text::int4 > 100
```

| Lambda expression | PostgreSQL | Description |
| --- | --- | --- |
| `a.Count` | `jsonb_array_length(coalesce(a, '[]'))` | Returns the length of a JSON array. |
| `a.Any()` | `jsonb_array_length(coalesce(a, '[]')) > 0` | Checks whether a JSON array has any elements. |
| `a.Contains(b)` | `coalesce(a, '{}') @> b::jsonb` | Checks whether the JSON value contains `b`. |
| `a.ContainsKey(b)` | `coalesce(a, '{}') ? b` | Checks whether the JSON value has the key `b`. |
| `a.Concat(b)` | `coalesce(a, '{}') \|\| b::jsonb` | Concatenates two JSON values. |
| `JObject.Parse(a)` | `a::jsonb` | Parses a string as JSONB. |
| `a["x"]["y"]` | `a->x->y` | Accesses nested JSON members. |

See [Expression Functions](expression-function.md) for more supported expressions and how to customize their SQL translation.

```csharp
fsql.UseJsonMap(); // Enable JSON mapping

class Table
{
    public int Id { get; set; }

    [JsonMap, Column(DbType = "jsonb")]
    public TableOptions Options { get; set; }
}
class TableOptions
{
    public int Value1 { get; set; }
    public string Value2 { get; set; }
}

fsql.Select<Table>().Where(a => a.Options.Value1 == 100 && a.Options.Value2 == "xx").ToList();
//WHERE a."Options"->>'Value1' = 100 AND a."Options"->>'Value2' = 'xx'
```

## Spatial Types

```csharp
NpgsqlConnection.GlobalTypeMapper.UseLegacyPostgis();
// C# types in Npgsql.LegacyPostgis.*

// Alternatively:
// NpgsqlConnection.GlobalTypeMapper.UseNetTopologySuite();
// C# types in NetTopologySuite.Geometries.*

var fsql = new FreeSqlBuilder()
    .UseConnectionString(DataType.PostgreSQL, @"Host=192.168.164.10;Port=5432;Username=postgres;Password=123456;Database=tedb;ArrayNullabilityMode=Always;Pooling=true;Maximum Pool Size=2")
    .UseNameConvert(FreeSql.Internal.NameConvertType.ToLower)
    .Build();

class model
{
    public int ogc_fid { get; set; }
    public PostgisPoint geometry { get; set; }
}
```

> Register the spatial type mappings before building the `IFreeSql` instance.

- [Custom SQL translation for PostgreSQL spatial types (#1422)](https://github.com/dotnetcore/FreeSql/discussions/1422)
- [Special PostgreSQL Type Mappings](type-mapping.md#type-mapping-special)

## Time-Series Database

TimescaleDB is an open-source PostgreSQL extension for time-series data. It is optimized for fast retrieval and complex queries and supports standard SQL, so you can use it much like a traditional relational database.

## Bulk Writes with PgCopy

```csharp
fsql.Insert(items)
    .ExecutePgCopy();

fsql.Update<T>().SetSource(items)
    .ExecutePgCopy(); // Updates from a temporary table

fsql.InsertOrUpdate<T>().SetSource(items)
    .ExecutePgCopy(); // Upserts from a temporary table
```

The synchronous `ExecutePgCopy` methods accept an optional `timeout` in seconds. If you omit it, the provider uses the default timeout.

Bulk upserts use `ON CONFLICT DO UPDATE` by default. Enable `UseMergeInto` to generate `MERGE INTO` instead.
