from pathlib import Path

from openpyxl import Workbook
from openpyxl.comments import Comment
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


ROOT = Path(__file__).resolve().parents[1]
OUTPUT_PATHS = [
    ROOT / "html-offline" / "商品分析看板-Excel导入模板.xlsx",
    ROOT / "public" / "商品分析看板-Excel导入模板.xlsx",
]

HEADER_FILL = PatternFill(fill_type="solid", fgColor="1F2937")
HEADER_FONT = Font(color="FFFFFF", bold=True)
HEADER_ALIGNMENT = Alignment(horizontal="center", vertical="center")

SHEETS = [
    {
        "name": "销售数据",
        "headers": [
            "销售日期",
            "大区",
            "仓店上级编号",
            "仓店上级名称",
            "仓店编号",
            "仓店名称",
            "款式年份",
            "款式季节名称",
            "款式小类名称",
            "款式编号",
            "颜色名称",
            "颜色编号",
            "尺码名称",
            "尺码编号",
            "吊牌价",
            "数量",
            "吊牌金额",
            "实销金额",
            "实销折扣",
            "销售年份",
            "销售月份",
            "销售周",
            "款色",
        ],
        "widths": [14, 10, 14, 18, 12, 18, 10, 12, 14, 14, 12, 10, 10, 10, 10, 8, 12, 12, 10, 10, 10, 10, 16],
        "notes": {
            "A1": "日期建议使用 Excel 日期格式，例如 2026-03-26。",
            "H1": "季节建议填写：春 / 夏 / 秋 / 冬。",
            "S1": "实销折扣支持填写 0.85 或 85，系统会自动归一化。",
            "W1": "款色建议使用 款式编号 + 颜色编号，例如 BDS1WD1765G20。",
        },
    },
    {
        "name": "库存数据",
        "headers": [
            "区域",
            "仓店上级编号",
            "仓店上级名称",
            "仓店编号",
            "仓店名称",
            "款式年份",
            "款式季节名称",
            "款式大类名称",
            "款式小类名称",
            "上市时间",
            "款式编号",
            "款式名称",
            "颜色编号",
            "颜色名称",
            "吊牌价",
            "尺码编号",
            "可用库存",
            "首次到货时间",
        ],
        "widths": [10, 14, 18, 12, 18, 10, 12, 14, 14, 14, 14, 18, 10, 12, 10, 10, 10, 14],
        "notes": {
            "A1": "区域建议与销售数据口径一致，例如 西北 / 西北区。",
            "J1": "上市时间建议使用 Excel 日期格式。",
            "R1": "首次到货时间用于生命周期判断，建议尽量完整填写。",
        },
    },
    {
        "name": "门店信息数据",
        "headers": [
            "区域",
            "门店代码",
            "门店名称",
        ],
        "widths": [10, 14, 22],
        "notes": {
            "A1": "区域建议与销售、库存口径保持一致。",
        },
    },
    {
        "name": "填写说明",
        "headers": ["模块", "说明"],
        "widths": [18, 96],
        "rows": [
            ["导入顺序", "前 3 个 sheet 的顺序必须保持为：销售数据、库存数据、门店信息数据。"],
            ["文件格式", "只支持 1 个 .xlsx 文件，页面会按固定字段名校验。"],
            ["空白模板", "前三个 sheet 默认只有表头，没有示例数据，避免示例行被误导入。"],
            ["销售数据", "销售日期、销售年份、销售月份、销售周必须可解析；实销折扣支持 0.85 或 85 两种写法。"],
            ["库存数据", "上市时间、首次到货时间建议填写完整，便于生命周期和库存风险分析。"],
            ["门店信息", "至少保留 区域 / 门店代码 / 门店名称 三列。"],
        ],
    },
]


def style_header_row(worksheet, headers):
    worksheet.append(headers)
    worksheet.freeze_panes = "A2"
    worksheet.auto_filter.ref = f"A1:{get_column_letter(len(headers))}1"

    for column_index, _ in enumerate(headers, start=1):
        cell = worksheet.cell(row=1, column=column_index)
        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.alignment = HEADER_ALIGNMENT


def apply_widths(worksheet, widths):
    for column_index, width in enumerate(widths, start=1):
        worksheet.column_dimensions[get_column_letter(column_index)].width = width


def add_notes(worksheet, notes):
    for cell_ref, message in notes.items():
        worksheet[cell_ref].comment = Comment(message, "Codex")


def build_workbook():
    workbook = Workbook()
    default_sheet = workbook.active
    workbook.remove(default_sheet)

    for sheet_definition in SHEETS:
        worksheet = workbook.create_sheet(sheet_definition["name"])
        style_header_row(worksheet, sheet_definition["headers"])
        apply_widths(worksheet, sheet_definition["widths"])

        for row in sheet_definition.get("rows", []):
            worksheet.append(row)

        if "notes" in sheet_definition:
            add_notes(worksheet, sheet_definition["notes"])

    for output_path in OUTPUT_PATHS:
        output_path.parent.mkdir(parents=True, exist_ok=True)
        workbook.save(output_path)


if __name__ == "__main__":
    build_workbook()
    for output_path in OUTPUT_PATHS:
        print(output_path)
