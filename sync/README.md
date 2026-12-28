# スプレッドシートからの自動取り込み

`sync.gs` は、Googleスプレッドシートの「対戦履歴」を1時間ごとに読み、変更があれば `data/matches.csv` を書き換えます。そのあとページが自動で更新されます。

読むのはA〜F列だけで、メモの列は読みません。知らないキャラ名などがあると更新を止め、Googleからメールで知らせます。

## 設定（最初に1回、パソコンで）

1. [GitHubのトークン作成画面](https://github.com/settings/personal-access-tokens/new)で、トークンを作ってコピーします。
   - Repository access は「Only select repositories」で `sf6-fight-log` だけを選びます。
   - Permissions は Repository の「Contents」だけを「Read and write」にします。
   - 期限が切れると取り込みが止まるので、期限の日を控えておきます。
2. [script.new](https://script.new) を開き、最初から入っているコードを消して、[sync.gs](sync.gs) の中身を貼り、保存します。
3. 左の歯車の「プロジェクトの設定」の下にある「スクリプト プロパティ」に、次の2つを足して保存します。
   - `SHEET_ID`: スプレッドシートのURLの `/d/` と `/edit` の間の文字
   - `GITHUB_TOKEN`: 1で作ったトークン
4. エディタに戻り、上の関数の一覧で `setup` を選んで「実行」を押し、アクセスを許可します。

実行ログに「変更はありません」か「〇〇試合を書き込みました」と出れば完了です。

トークンはパスワードと同じです。コード、チャット、このリポジトリには書かないでください。

## 止めるとき

Apps Scriptの左の時計の「トリガー」で `sync` を消し、[トークンの一覧](https://github.com/settings/personal-access-tokens)でトークンも消します。
