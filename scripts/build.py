"""data/*.csv を検査・集計し、公開用のページを _site/ に書き出す。

使い方: python scripts/build.py
標準ライブラリだけで動く。
"""
import csv
import json
import re
import shutil
import sys
import unicodedata
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
COLUMNS = ["date", "my_character", "opponent_character", "result", "score", "mr"]
RESULTS = {"win": True, "勝ち": True, "lose": False, "負け": False}


def load_characters(path):
    """別名 → 正式な表記 の辞書を作る。"""
    names = {}
    for name, aliases in json.loads(path.read_text(encoding="utf-8")).items():
        for alias in [name, *aliases]:
            names[character_key(alias)] = name
    return names


def character_key(text):
    return unicodedata.normalize("NFKC", text).strip().upper()


def parse_date(text):
    match = re.fullmatch(r"(\d{4})[-/](\d{1,2})[-/](\d{1,2})", text)
    if not match:
        raise ValueError
    return date(*map(int, match.groups())).isoformat()


def read_matches(paths, characters):
    """CSVを読み、(試合のリスト, エラーのリスト) を返す。

    メモや名前が誤って入った場合に備え、エラーにはセルの中身を出さない。
    """
    matches, errors = [], []
    for path in paths:
        with path.open(encoding="utf-8-sig", newline="") as f:
            reader = csv.reader(f)
            if next(reader, None) != COLUMNS:
                errors.append(f"{path.name}: 1行目は {','.join(COLUMNS)} にしてください")
                continue
            for row in reader:
                where = f"{path.name} {reader.line_num}行目"
                row = [cell.strip() for cell in row]
                if not any(row):
                    continue
                if len(row) != len(COLUMNS):
                    errors.append(f"{where}: 列の数が{len(COLUMNS)}つではありません")
                    continue
                day, mine, opponent, result, score, mr = row
                bad = []
                try:
                    day = parse_date(day)
                except ValueError:
                    bad.append("date は 2026-10-17 の形にしてください")
                mine = characters.get(character_key(mine))
                opponent = characters.get(character_key(opponent))
                if not mine:
                    bad.append("my_character が characters.json にありません")
                if not opponent:
                    bad.append("opponent_character が characters.json にありません")
                if result not in RESULTS:
                    bad.append("result は win か lose にしてください")
                if score and not re.fullmatch(r"\d-\d", score):
                    bad.append("score は 2-1 の形にしてください")
                if mr and not re.fullmatch(r"\d{1,4}", mr):
                    bad.append("mr は数字だけにしてください")
                if bad:
                    errors.extend(f"{where}: {message}" for message in bad)
                    continue
                matches.append({
                    "date": day,
                    "mine": mine,
                    "opponent": opponent,
                    "win": RESULTS[result],
                    "mr": int(mr) if mr else None,
                })
    matches.sort(key=lambda m: m["date"])  # 同じ日の中ではCSVの順番を保つ
    return matches, errors


def tally(matches, key):
    groups = {}
    for m in matches:
        group = groups.setdefault(key(m), {"games": 0, "wins": 0})
        group["games"] += 1
        group["wins"] += m["win"]
    return groups


def summarize(matches):
    rated = [m["mr"] for m in matches if m["mr"] is not None]
    opponents = tally(matches, lambda m: m["opponent"])
    months = tally(matches, lambda m: m["date"][:7])
    return {
        "games": len(matches),
        "wins": sum(m["win"] for m in matches),
        "latest_mr": rated[-1] if rated else None,
        "best_mr": max(rated, default=None),
        "opponents": sorted(
            ({"name": name, **t} for name, t in opponents.items()),
            key=lambda o: (-o["games"], o["name"]),
        ),
        "months": [{"month": month, **months[month]} for month in sorted(months)],
    }


def mr_by_day(matches):
    """日付と自キャラごとの、その日最後のMR。"""
    days = {}
    for m in matches:
        day = days.setdefault((m["date"], m["mine"]), {"games": 0, "wins": 0, "mr": None})
        day["games"] += 1
        day["wins"] += m["win"]
        if m["mr"] is not None:
            day["mr"] = m["mr"]
    return [
        {"date": d, "character": c, **v} for (d, c), v in days.items() if v["mr"] is not None
    ]


def build_stats(matches):
    mine = list(dict.fromkeys(m["mine"] for m in matches))  # 使い始めた順
    return {
        "first_date": matches[0]["date"],
        "last_date": matches[-1]["date"],
        "characters": mine,
        "all": summarize(matches),
        "by_character": {c: summarize([m for m in matches if m["mine"] == c]) for c in mine},
        "mr_days": mr_by_day(matches),
    }


def main():
    paths = sorted((ROOT / "data").glob("*.csv"))
    matches, errors = read_matches(paths, load_characters(ROOT / "characters.json"))
    if not matches and not errors:
        errors.append("data/ に戦績のCSVがありません")
    if errors:
        for error in errors:
            print(f"::error::{error}")
        sys.exit(1)
    out = ROOT / "_site"
    shutil.rmtree(out, ignore_errors=True)
    shutil.copytree(ROOT / "site", out)
    (out / "stats.json").write_text(
        json.dumps(build_stats(matches), ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )
    print(f"{len(paths)}個のCSVから{len(matches)}試合を集計しました")


if __name__ == "__main__":
    main()
