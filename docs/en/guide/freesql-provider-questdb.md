---
title: QuestDB
---

## Introduction

QuestDB is a column-oriented relational database optimized for processing time-series data in real time. It supports access through a REST API and the PostgreSQL wire protocol, as well as ingestion through the InfluxDB line protocol. Its built-in Web Console lets you query the database from a browser.

[QuestDB Website](https://questdb.io/)

## Installation

Install `FreeSql.Provider.QuestDb`.

.NET CLI

```bash
dotnet add package FreeSql.Provider.QuestDb
```

Package Manager

```bash
Install-Package FreeSql.Provider.QuestDb
```

## Configuration

```csharp
static IFreeSql fsql = new FreeSql.FreeSqlBuilder()
    .UseConnectionString(FreeSql.DataType.QuestDb,
       @"host=localhost;port=8812;username=admin;password=quest;database=qdb;ServerCompatibilityMode=NoTypeLoading;")  // PostgreSQL connection string
    .UseMonitorCommand(cmd => Console.WriteLine($"SQL: {cmd.CommandText}"))
    .UseQuestDbRestAPI("localhost:9000", "username", "password")  // Enable the REST API (recommended)
    .Build();
```

## QuestDB-Specific Features

#### QuestFunc

- `QuestFunc` exposes functions from the QuestDB documentation.
- `SelectLongSequence` maps to `long_sequence`.

```csharp
fsql.SelectLongSequence(10, () => new
    {
        rndstr = QuestFunc.rnd_str(10, 5, 10, 0),
        rnddate = QuestFunc.rnd_date(QuestFunc.to_date("2020", "yyyy"), QuestFunc.to_date("2023", "yyyy"))
    })
    .From<User1>()
    .InnerJoin((a, b) => a.rndstr == b.Username)
    .ToList();
//SELECT *
//FROM (
//    SELECT rnd_str(10,5,10,0) "rndstr", rnd_date(to_date('2020','yyyy'),to_date('2023','yyyy'),0) "rnddate"
//    FROM long_sequence(10)
//) a
//INNER JOIN "user1" b ON a."rndstr" = b."username"
```

#### Sample By

`SAMPLE BY` is a `SELECT` clause that aggregates time-series data into fixed time intervals. [QuestDB documentation for `SAMPLE BY`](https://questdb.io/docs/reference/sql/sample-by/)

```csharp
fsql.Select<Table>()
    .SampleBy(1, SampleUnit.day)
    .WithTempQuery(q => new { q.Id, q.Activos, count = SqlExt.Count(q.Id).ToValue() })
    .Where(q => q.Id != "xxx")
    .ToSql();
```

Generated SQL

```sql
SELECT *
FROM (
    SELECT a."Id", a."Activos", count(a."Id") "count"
    FROM "Table" a SAMPLE BY 1d
) a
WHERE (a."Id" <> 'xxx')
```

#### GroupBy

QuestDB can infer grouping columns from the `SELECT` list. [QuestDB documentation on optional `GROUP BY`](https://questdb.io/docs/concept/sql-extensions/#group-by-is-optional)

```csharp
// Use WithTempQuery to filter the grouped results.
fsql.Select<Table>()
    .WithTempQuery(q => new { q.Id, q.xxx, count = SqlExt.Count(q.Id).ToValue() })
    .Where(q => q.Id != "1" && q.count > 1)
    .ToSql();
```

Generated SQL

```sql
SELECT *
FROM (
    SELECT a."Id", a."xxx", count(a."Id") "count"
    FROM "Table" a
) a
WHERE (a."Id" <> '1' AND a."count" > 1)
```

#### Latest On

When a table stores multiple time series, `LATEST ON` returns the row with the latest timestamp for each key or combination of keys. [QuestDB documentation for `LATEST ON`](https://questdb.io/docs/reference/sql/latest-on/)

```csharp
fsql.Select<Table>()
    .LatestOn(q => q.CreateTime, q => new { q.xxx, q.xxx })
    .ToSql();
```

Generated SQL

```sql
SELECT  a."xxx", a."xxx", a."xxx", a."xxx", a."xxx", a."xxx", a."xxx", a."xxx", a."xxx"
FROM "Table" a
LATEST ON a.xxxx  PARTITION BY a.xxxx
```

#### BulkCopy

In a benchmark with seven columns, a warmed-up bulk insert took 1.5 seconds for 100,000 rows and about 14 seconds for 1 million rows.

```csharp
// Requires the REST API.
fsql.Insert(list).ExecuteBulkCopyAsync();
```

REST API requests bypass ADO.NET, so `UseMonitorCommand`, `Aop.CommandBefore`, and `Aop.CommandAfter` do not run for these requests.

#### Automatic Partitioning and Indexes

QuestDB supports automatic table partitioning. This example partitions by day and creates an index on a `symbol` column.

```csharp
[Index("Id_Index", nameof(Id), false)]
class Table
{
    // Indexed columns must use the symbol type.
    [Column(DbType = "symbol")]
    public string Id { get; set; }
    public string Name { get; set; }
    public double? Activos { get; set; }
    // Partition by day.
    [AutoSubtable(SubtableType.Day)]
    // Apply this attribute to a DateTime or nullable DateTime property.
    public DateTime? CreateTime { get; set; }
    public bool? IsCompra { get; set; }
}
```

## Troubleshooting

#### table busy

Concurrent operations over the PostgreSQL wire protocol can produce a `table busy [reason=insert]` error. [QuestDB troubleshooting guide for `table busy`](https://questdb.io/docs/troubleshooting/faq/#why-do-i-get-table-busy-error-messages-when-inserting-data-over-postgresql-wire-protocol)

Enable the REST API to make FreeSql send `Insert` and `Update` operations over HTTP by default.

```csharp
// Add UseQuestDbRestAPI() to FreeSqlBuilder.
new FreeSql.FreeSqlBuilder()
    .UseQuestDbRestAPI("localhost:9000", "username", "password")
```

REST API requests bypass ADO.NET, so `UseMonitorCommand`, `Aop.CommandBefore`, and `Aop.CommandAfter` do not run for these requests.

#### REST API Authentication

For a username and password on the open-source QuestDB Web Console, configure HTTP Basic Authentication through an Nginx proxy. [QuestDB guide to setting up Basic Authentication with Nginx](https://questdb.io/blog/2022/08/05/setting-basic-auth-nginx/#introduction)

#### Deleting Rows

[QuestDB FAQ on deleting rows](https://questdb.io/docs/troubleshooting/faq/#how-do-i-delete-a-row)

## Online Demo

The [QuestDB online demo](https://demo.questdb.io/) provides a QuestDB instance and sample datasets.

- **Trips** contains 10 years of NYC taxi trips with 1.6 billion rows.
- **Trades** contains live cryptocurrency market data with more than 30 million rows per month.
- **Pos** contains the locations of 250,000 unique ships over time.

| Query | Execution time |
| --- | --- |
| SELECT sum(double) FROM trips | [0.15 secs](<https://demo.questdb.io/?query=SELECT sum(trip_distance) FROM trips;&executeQuery=true>) |
| SELECT sum(double), avg(double) FROM trips | [0.5 secs](<https://demo.questdb.io/?query=SELECT sum(fare_amount), avg(fare_amount) FROM trips;&executeQuery=true>) |
| SELECT avg(double) FROM trips WHERE time in '2019' | [0.02 secs](<https://demo.questdb.io/?query=SELECT avg(trip_distance) FROM trips WHERE pickup_datetime IN '2019';&executeQuery=true>) |
| SELECT time, avg(double) FROM trips WHERE time in '2019-01-01' SAMPLE BY 1h | [0.01 secs](<https://demo.questdb.io/?query=SELECT pickup_datetime, avg(trip_distance) FROM trips WHERE pickup_datetime IN '2019-01-01' SAMPLE BY 1h;&executeQuery=true>) |
| SELECT \* FROM trades LATEST ON time PARTITION BY symbol | [0.00025 secs](<https://demo.questdb.io/?query=SELECT \* FROM trades LATEST ON timestamp PARTITION BY symbol;&executeQuery=true>) |

The demo benchmark used 24 cores on a `c5.metal` instance.
