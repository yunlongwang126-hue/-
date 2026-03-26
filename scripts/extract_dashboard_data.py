from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

import pandas as pd


def normalize_discount(value: Any) -> float:
    if pd.isna(value):
        return 0.0
    numeric = float(value)
    if numeric > 1:
        numeric = numeric / 100
    return numeric


def to_iso_date(value: Any, *, unit: str | None = None) -> str:
    if pd.isna(value):
      return ""
    timestamp = pd.to_datetime(value, unit=unit, errors="coerce")
    if pd.isna(timestamp):
        timestamp = pd.to_datetime(value, errors="coerce")
    if pd.isna(timestamp):
        return ""
    return timestamp.isoformat()


def season_key(season_name: str) -> str:
    mapping = {
        "春": "spring",
        "夏": "summer",
        "秋": "autumn",
        "冬": "winter",
    }
    return mapping.get(str(season_name), "spring")


def json_dump(path: Path, payload: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with path.open("w", encoding="utf-8") as handle:
        json.dump(payload, handle, ensure_ascii=False)


def build_sales_records(frame: pd.DataFrame) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for row in frame.fillna("").to_dict(orient="records"):
        style_id = str(row["款式编号"]).strip()
        color_id = str(row["颜色编号"]).strip()
        size_id = str(row["尺码编号"]).strip()
        sales_year = int(row["销售年份"])
        sales_week = int(row["销售周"])
        period_key = f"{sales_year}-W{sales_week:02d}"
        sales_date = to_iso_date(row["销售日期"], unit="ms")

        records.append(
            {
                "salesDate": sales_date,
                "periodKey": period_key,
                "periodLabel": f"{sales_year} W{sales_week:02d}",
                "region": str(row["大区"]).strip(),
                "parentStoreId": str(row["仓店上级编号"]).strip(),
                "parentStoreName": str(row["仓店上级名称"]).strip(),
                "storeId": str(row["仓店编号"]).strip(),
                "storeName": str(row["仓店名称"]).strip(),
                "styleYear": int(row["款式年份"]),
                "seasonName": str(row["款式季节名称"]).strip(),
                "seasonKey": season_key(str(row["款式季节名称"]).strip()),
                "categoryName": str(row["款式小类名称"]).strip(),
                "styleId": style_id,
                "styleColor": str(row["款色"]).strip() or f"{style_id}{color_id}",
                "colorName": str(row["颜色名称"]).strip(),
                "colorId": color_id,
                "sizeName": str(row["尺码名称"]).strip(),
                "sizeId": size_id,
                "tagPrice": float(row["吊牌价"] or 0),
                "quantity": int(row["数量"] or 0),
                "tagAmount": float(row["吊牌金额"] or 0),
                "salesAmount": float(row["实销金额"] or 0),
                "discountRate": normalize_discount(row["实销折扣"]),
                "salesYear": sales_year,
                "salesMonth": int(row["销售月份"]),
                "salesWeek": sales_week,
            }
        )
    return records


def build_inventory_records(frame: pd.DataFrame) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for row in frame.fillna("").to_dict(orient="records"):
        style_id = str(row["款式编号"]).strip()
        color_id = str(row["颜色编号"]).strip()
        size_id = str(row["尺码编号"]).strip()
        season_name = str(row["款式季节名称"]).strip()

        records.append(
            {
                "snapshotDate": "current",
                "region": str(row["区域"]).strip(),
                "parentStoreId": str(row["仓店上级编号"]).strip(),
                "parentStoreName": str(row["仓店上级名称"]).strip(),
                "storeId": str(row["仓店编号"]).strip(),
                "storeName": str(row["仓店名称"]).strip(),
                "styleYear": int(row["款式年份"]),
                "seasonName": season_name,
                "seasonKey": season_key(season_name),
                "categoryGroup": str(row["款式大类名称"]).strip(),
                "categoryName": str(row["款式小类名称"]).strip(),
                "listingDate": to_iso_date(row["上市时间"]),
                "firstArrivalDate": to_iso_date(row["首次到货时间"], unit="ms"),
                "styleId": style_id,
                "styleName": str(row["款式名称"]).strip(),
                "styleColor": f"{style_id}{color_id}",
                "colorId": color_id,
                "colorName": str(row["颜色名称"]).strip(),
                "sizeId": size_id,
                "tagPrice": float(row["吊牌价"] or 0),
                "availableInventory": int(row["可用库存"] or 0),
                "inventoryValue": float(row["吊牌价"] or 0) * int(row["可用库存"] or 0),
            }
        )
    return records


def build_store_records(frame: pd.DataFrame) -> list[dict[str, Any]]:
    records: list[dict[str, Any]] = []
    for row in frame.fillna("").to_dict(orient="records"):
        records.append(
            {
                "region": str(row["区域"]).strip(),
                "storeId": str(row["门店代码"]).strip(),
                "storeName": str(row["门店名称"]).strip(),
            }
        )
    return records


def main() -> None:
    parser = argparse.ArgumentParser(description="Extract product dashboard data from Excel.")
    parser.add_argument("--input", required=True, help="Excel workbook path")
    parser.add_argument("--output-dir", required=True, help="Directory for generated JSON files")
    args = parser.parse_args()

    workbook = Path(args.input)
    output_dir = Path(args.output_dir)

    excel = pd.ExcelFile(workbook)
    sales = pd.read_excel(workbook, sheet_name=excel.sheet_names[0])
    inventory = pd.read_excel(workbook, sheet_name=excel.sheet_names[1])
    stores = pd.read_excel(workbook, sheet_name=excel.sheet_names[2])

    sales_records = build_sales_records(sales)
    inventory_records = build_inventory_records(inventory)
    store_records = build_store_records(stores)

    summary = {
        "workbook": str(workbook),
        "sheets": excel.sheet_names,
        "salesRows": len(sales_records),
        "inventoryRows": len(inventory_records),
        "storeRows": len(store_records),
        "salesAmount": round(sum(item["salesAmount"] for item in sales_records), 2),
        "salesQuantity": sum(item["quantity"] for item in sales_records),
        "inventoryQuantity": sum(item["availableInventory"] for item in inventory_records),
        "inventoryValue": round(sum(item["inventoryValue"] for item in inventory_records), 2),
        "periods": sorted({item["periodKey"] for item in sales_records}),
    }

    json_dump(output_dir / "sales.json", sales_records)
    json_dump(output_dir / "inventory.json", inventory_records)
    json_dump(output_dir / "stores.json", store_records)
    json_dump(output_dir / "summary.json", summary)

    print(json.dumps(summary, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
