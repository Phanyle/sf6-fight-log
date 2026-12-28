# sf6-fight-log

ストリートファイター6の戦績CSVを置くと、GitHub Actionsが勝率を集計し、GitHub Pagesにグラフを表示します。

ページ: https://phanyle.github.io/sf6-fight-log/

## 戦績を足す

スプレッドシートに書いた試合は、Claudeが1日1回、`data/matches.csv` の末尾に足します（`scripts/append.py`）。足し終えた試合をスプレッドシートで直しても反映されないので、そのときはCSVも直します。

手で足すときは、`data/matches.csv` の末尾に行を足すか、同じ列のCSVを `data/` に追加して、`main` に入れます。数分でページが更新されます。

```csv
date,my_character,opponent_character,result,score,mr
2026-10-17,テリー,ケン,win,1-0,1218
```

| 列 | 内容 |
|---|---|
| `date` | 対戦した日（`2026/10/17` でも可） |
| `my_character` | 自分のキャラ |
| `opponent_character` | 相手のキャラ |
| `result` | `win` か `lose`（`勝ち`、`負け` でも可） |
| `score` | `2-1` の形。空でも可 |
| `mr` | 試合後のMR。空でも可 |

- 同じ日の試合は、CSVに書いた順に並びます。
- 同じ試合を2つのCSVに入れると、2回数えられます。
- 勝敗は `result` だけで数えます。`score` は集計に使いません。
- キャラ名の表記ゆれは `characters.json` でそろえます。新しいキャラもここに足します。

このリポジトリは公開されています。相手のプレイヤー名やメモは書かないでください。列が増えていたり、知らないキャラ名があったりすると、集計を止めてページは更新しません。ただし、CSVに書いた内容はリポジトリ上では見えます。

## ページが更新されないとき

- [Actions](https://github.com/Phanyle/sf6-fight-log/actions)で、最新の実行を開きます。CSVに直すところがあれば、行番号と理由が出ています。
- 公開だけが失敗しているときは、[Pagesの設定](https://github.com/Phanyle/sf6-fight-log/settings/pages)の「Source」がGitHub Actionsになっているか確かめ、「Re-run jobs」でやり直します。

## 手元で確認する

```sh
python scripts/build.py
python -m http.server -d _site
```
