/**
 * スプレッドシートの戦績を GitHub の data/matches.csv に写す Google Apps Script。
 *
 * 読むのは A〜F列（日付、自キャラ、相手キャラ、勝敗、スコア、MR）だけ。
 * G列以降のメモは読まない。スプレッドシートには書き込まない。
 *
 * スクリプト プロパティに次の2つが必要:
 *   SHEET_ID      スプレッドシートのURLの /d/ と /edit の間
 *   GITHUB_TOKEN  このリポジトリの Contents だけを読み書きできるトークン
 */
const REPO = 'Phanyle/sf6-fight-log';
const CSV_PATH = 'data/matches.csv';
const SHEET_NAME = '対戦履歴';
const HEADER = 'date,my_character,opponent_character,result,score,mr';
// 自分のメールアドレスが公開のコミットに載らないよう、GitHubの公開用アドレスを使う
const AUTHOR = { name: 'sf6-fight-log sync', email: '57798552+Phanyle@users.noreply.github.com' };

/** 最初に1回だけ実行する。1時間ごとの自動実行を登録し、すぐに1回写す。 */
function setup() {
  ScriptApp.getProjectTriggers()
    .filter((t) => t.getHandlerFunction() === 'sync')
    .forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('sync').timeBased().everyHours(1).create();
  sync();
}

/** 戦績に変更があるときだけ、GitHubのCSVを書き換える。 */
function sync() {
  const sheet = SpreadsheetApp.openById(property_('SHEET_ID')).getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error(`「${SHEET_NAME}」シートがありません`);
  const rows = sheet.getRange(1, 1, sheet.getLastRow(), 6).getDisplayValues().slice(1);
  const csv = toCsv_(rows, characterNames_(JSON.parse(readFile_('characters.json').text)));

  const current = readFile_(CSV_PATH);
  if (current.text === csv) {
    console.log('変更はありません');
    return;
  }
  github_(CSV_PATH, {
    method: 'put',
    contentType: 'application/json',
    payload: JSON.stringify({
      message: 'スプレッドシートから戦績を更新',
      content: Utilities.base64Encode(csv, Utilities.Charset.UTF_8),
      sha: current.sha,
      branch: 'main',
      author: AUTHOR,
      committer: AUTHOR,
    }),
  });
  console.log(`${csv.split('\n').length - 2}試合を書き込みました`);
}

/**
 * 知らないキャラ名などが1つでもあれば止め、何も公開しない。
 * エラーには行番号だけを出し、セルの中身は出さない。
 */
function toCsv_(rows, names) {
  const results = { 勝ち: 'win', 負け: 'lose' };
  const lines = [HEADER];
  const errors = [];
  rows.forEach((row, i) => {
    const [day, mine, opponent, result, score, mr] = row.map((cell) => cell.trim());
    if (!result) return; // 勝敗が空の行は数えない
    const date = day.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    const bad = [];
    if (!date) bad.push('日付');
    if (!names[key_(mine)]) bad.push('自キャラ');
    if (!names[key_(opponent)]) bad.push('相手キャラ');
    if (!results[result]) bad.push('勝敗');
    if (score && !/^\d-\d$/.test(score)) bad.push('結果詳細');
    if (mr && !/^\d{1,4}$/.test(mr)) bad.push('ポイント');
    if (bad.length) {
      errors.push(`${i + 2}行目: ${bad.join('、')}`);
      return;
    }
    const iso = [date[1], date[2].padStart(2, '0'), date[3].padStart(2, '0')].join('-');
    lines.push([iso, names[key_(mine)], names[key_(opponent)], results[result], score, mr].join(','));
  });
  if (errors.length) throw new Error(`直すまで更新を止めます。${errors.join(' / ')}`);
  if (lines.length === 1) throw new Error('戦績が1件も読めないため、更新を止めました');
  return lines.join('\n') + '\n';
}

function characterNames_(characters) {
  const names = {};
  Object.entries(characters).forEach(([name, aliases]) => {
    [name, ...aliases].forEach((alias) => { names[key_(alias)] = name; });
  });
  return names;
}

function key_(text) {
  return text.normalize('NFKC').trim().toUpperCase();
}

function readFile_(path) {
  const file = JSON.parse(github_(`${path}?ref=main`, { method: 'get' }));
  const bytes = Utilities.base64Decode(file.content.replace(/\s/g, ''));
  return { sha: file.sha, text: Utilities.newBlob(bytes).getDataAsString('UTF-8') };
}

function github_(path, options) {
  const response = UrlFetchApp.fetch(`https://api.github.com/repos/${REPO}/contents/${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${property_('GITHUB_TOKEN')}`,
      Accept: 'application/vnd.github+json',
    },
    muteHttpExceptions: true,
  });
  const code = response.getResponseCode();
  if (code >= 300) throw new Error(`GitHubへの接続に失敗しました（${code}）`);
  return response.getContentText();
}

function property_(name) {
  const value = PropertiesService.getScriptProperties().getProperty(name);
  if (!value) throw new Error(`スクリプト プロパティ ${name} がありません`);
  return value;
}
