---
title: Firebird (Embedded)
---

## Introduction

Firebird is an open-source relational database management system that supports embedded deployment. An application can store and manage data locally without running a separate database server. Firebird provides transactions, data integrity, and concurrency control in a lightweight engine suited to small and midsize applications.

Both Firebird and SQLite can run as local databases. Firebird supports concurrent reads and writes, while SQLite allows one writer at a time.

[Firebird Documentation](https://firebirdsql.org/en/documentation/)

## Installation

Install `FreeSql.Provider.Firebird`.

.NET CLI

```bash
dotnet add package FreeSql.Provider.Firebird
```

Package Manager

```bash
Install-Package FreeSql.Provider.Firebird
```

## Configuration

```csharp
static IFreeSql fsql = new FreeSql.FreeSqlBuilder()
    .UseConnectionString(FreeSql.DataType.Firebird, @"database=localhost:D:\fbdata\EXAMPLES.fdb;user=sysdba;password=123456")
    .UseMonitorCommand(cmd => Console.WriteLine($"SQL: {cmd.CommandText}"))
    .UseAutoSyncStructure(true) // Create tables automatically
    .Build();
```

## Embedded Example

[freesql_firebird_embed.zip](https://github.com/user-attachments/files/18879676/freesql_firebird_embed.zip)
