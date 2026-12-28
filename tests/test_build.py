import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import append  # noqa: E402
import build  # noqa: E402

HEADER = "date,my_character,opponent_character,result,score,mr\n"


class BuildTest(unittest.TestCase):
    def read(self, text):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "a.csv"
            path.write_text(text, encoding="utf-8")
            return build.read_matches([path], build.load_characters(ROOT / "characters.json"))

    def test_counts_and_unifies_names(self):
        matches, errors = self.read(
            HEADER
            + "2026/10/2,テリー,アキ,勝ち,2-0,1210\n"
            + "2026-10-01,ジュリ,A.K.I.,lose,0-2,\n"
            + "2026-10-02,テリー,DJ,lose,1-2,1200\n"
        )
        self.assertEqual(errors, [])
        stats = build.build_stats(matches)
        self.assertEqual(stats["characters"], ["ジュリ", "テリー"])
        self.assertEqual((stats["all"]["games"], stats["all"]["wins"]), (3, 1))
        self.assertEqual(stats["all"]["opponents"][0], {"name": "A.K.I.", "games": 2, "wins": 1})
        self.assertEqual(stats["all"]["best_mr"], 1210)
        self.assertEqual(
            stats["mr_days"],
            [{"date": "2026-10-02", "character": "テリー", "games": 2, "wins": 1, "mr": 1200}],
        )

    def test_rejects_extra_columns(self):
        matches, errors = self.read(HEADER.strip() + ",memo\n2026-10-01,テリー,ケン,win,2-0,1210,ひみつ\n")
        self.assertEqual(matches, [])
        self.assertEqual(len(errors), 1)

    def test_errors_do_not_print_cell_contents(self):
        _, errors = self.read(HEADER + "2026-10-01,テリー,だれかの名前,win,ひみつ,メモ\n")
        self.assertEqual(len(errors), 3)
        self.assertNotIn("だれか", "".join(errors))
        self.assertNotIn("ひみつ", "".join(errors))

    def test_append_finds_only_new_rows(self):
        characters = build.load_characters(ROOT / "characters.json")
        sheet = [["2026/10/17", "テリー", "マイ", "勝ち", "2-0", str(1200 + i)] for i in range(7)]
        sheet.insert(6, ["2026/10/17", "テリー", "ケン"])  # 勝敗が空の行は数えない
        rows, errors = append.convert(sheet, characters)
        self.assertEqual(errors, [])
        self.assertEqual(rows[0], ["2026-10-17", "テリー", "舞", "win", "2-0", "1200"])
        self.assertEqual(append.new_rows(rows[:6], rows), rows[6:])
        self.assertEqual(append.new_rows(rows, rows), [])
        with self.assertRaises(ValueError):
            append.new_rows(rows[:6], rows[3:])


if __name__ == "__main__":
    unittest.main()
