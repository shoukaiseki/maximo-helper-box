# 域导入（新模式）

对应方法 `importMaxDomainV2`，命令 `import-domain-v2`，调用 `SKS_MIGRATEAPI_DOMAIN`。旧版 `import-domain` 走 `SKS.AUTOSCRIPT.OBJECTS`，两者不要混用。

## 请求

- 方法：`POST`
- 地址：`/maximo/api/script/SKS_MIGRATEAPI_DOMAIN?_action=import&_allLangcode=true`
- 请求体：`{"domainList":[...]}`，也可传裸数组或单个域对象（客户端自动包装）：

```json
{
  "domainList": [
    {
      "domainid": "IBM_IADSTATUS",
      "domaintype": "ALN",
      "description": "库存差异调整状态",
      "maxtype": "UPPER",
      "internal": 0,
      "length": 20,
      "nevercache": false,
      "alndomain": [
        {
          "value": "DRAFT",
          "description": "草稿",
          "sks:langdata": { "DESCRIPTION": { "EN": "Draft", "ZH": "草稿", "JA": "下書き" } }
        },
        {
          "value": "APPR",
          "description": "启用",
          "sks:langdata": { "DESCRIPTION": { "EN": "Approved", "ZH": "启用", "JA": "承認済み" } }
        }
      ]
    }
  ]
}
```

## URL 参数

| 参数 | 默认 | 说明 |
|------|------|------|
| `_action` | `import` | 固定为 import |
| `_langcode` | 环境 langcode | 会话语言代码，脚本会转大写 |
| `_allLangcode` | 不传 | 需要按 `sks:langdata` 设置各语言值时，通过 `--params '{"_allLangcode":true}'` 追加 |

方法本身只内置 `_action` 与 `_langcode`，其它参数统一通过 `urlParams` 传入（优先级最高）。

## 返回

```json
{
  "status": "success",
  "message": "导入完成 共1个域：新增1 更新0 删除0 失败0",
  "data": {
    "total": 1, "added": 1, "updated": 0, "deleted": 0, "failed": 0,
    "sks:successSumTotal": 1, "sks:failSumTotal": 0,
    "results": [ { "sks:objectName": "MAXDOMAIN", "sks:ref": "IBM_IADSTATUS", "_status": "success", "_operation": "added" } ]
  }
}
```

## 备注

- 唯一键：`domainid`；`alndomain` 行唯一键：`value`；
- 域描述与 ALN 值描述的多语言放在 `sks:langdata.DESCRIPTION`，`~null~` 表示跳过该语言、`""` 表示写入空串；
- `ALN`/`NUMERIC` 等类型需保持 `domaintype`、`length`、`maxtype` 一致，避免与目标环境已有定义冲突；
- 行级失败不改变顶层 `status`，需看 `data['sks:failSumTotal']` 与 `results[]._status`。
