"""スプレッドシートの末尾の行を読み、まだない試合だけを data/matches.csv に足す。

使い方: python scripts/append.py < rows.json
rows.json は A〜F列（日付、自キャラ、相手キャラ、勝敗、結果詳細、ポイント）の行の配列。
CSVの最後の5試合が rows.json に含まれるように、少し前の行から渡す。
"""
import csv
import json
import sys

import build

CSV_PATH = build.ROOT / "data" / "matches.csv"
OVERLAP = 5  # CSVの最後の何試合を目印にして、続きの位置を決めるか


def convert(rows, characters):
    """シートの行をCSVの行に直す。勝敗が空の行は数えない。"""
    converted, errors = [], []
    for i, row in enumerate(rows, 1):
        cells = [str(cell).strip() for cell in row] + [""] * (6 - len(row))
        if len(cells) != 6:
            errors.append(f"渡した行の{i}行目: 列が6つより多くあります")
            continue
        result, score, mr = cells[3:]
        if not result:
            continue
        match, bad = build.parse_row(cells, characters)
        if bad:
            errors.extend(f"渡した行の{i}行目: {message}" for message in bad)
            continue
        converted.append([
            match["date"], match["mine"], match["opponent"],
            "win" if match["win"] else "lose", score, mr,
        ])
    return converted, errors


def new_rows(existing, rows):
    """rows のうち、existing の最後の5試合より後ろを返す。"""
    tail = existing[-OVERLAP:]
    ends = [i + len(tail) for i in range(len(rows) - len(tail) + 1) if rows[i:i + len(tail)] == tail]
    if len(ends) != 1:
        raise ValueError("CSVの最後の5試合が見つからないか、複数あります")
    return rows[ends[0]:]


def main():
    characters = build.load_characters(build.ROOT / "characters.json")
    rows, errors = convert(json.load(sys.stdin), characters)
    if errors:
        sys.exit("\n".join(errors))
    with CSV_PATH.open(encoding="utf-8", newline="") as f:
        existing = list(csv.reader(f))[1:]
    try:
        added = new_rows(existing, rows)
    except ValueError as error:
        sys.exit(str(error))
    with CSV_PATH.open("a", encoding="utf-8", newline="") as f:
        csv.writer(f, lineterminator="\n").writerows(added)
    print(f"{len(added)}試合を足しました")


if __name__ == "__main__":
    main()
