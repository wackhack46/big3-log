# AGENTS.md — BIG3 350 ログ

このリポジトリで作業するエージェント（Codex など）向けのルールです。作業の前に必ず読んでください。

## このアプリについて
- BIG3（スクワット・ベンチプレス・デッドリフト）のトータル350kgを目指す、12週プログラムの記録アプリ。
- 使うのは持ち主1人。スマホ（ジムで片手で記録）とPC（見返し・グラフ）の両方で使う。
- GitHub Pages で公開している静的サイト。**ビルドなし・フレームワークなし・npm なし**。ファイルを置くだけで動くこと。
- UIの文言は日本語。

## ファイル
| ファイル | 中身 | 担当 |
|---|---|---|
| `index.html` | HTML・CSS（各セクションの `<style>`）・JavaScript（最後の `<script>`）がすべて入った本体 | デザイン：Codex / 機能：Claude |
| `config.js` | Firebase の設定（`window.BIG3_FIREBASE`）。**触らない** | 持ち主 |
| `scoreboard.css` | デザインの上書きスタイル | デザイン：Codex |
| `sw.js` | オフラインでも開けるようにするキャッシュ（Service Worker） | 機能：Claude |
| `manifest.webmanifest`, `icon-*.png`, `apple-touch-icon.png` | ホーム画面用 | デザイン変更に合わせて更新可 |

CSS を `styles.css` に分けるのは可。JavaScript は `index.html` の中に残してください（機能担当が編集するため）。

## 役割分担
- **デザイン（見た目・レイアウト・タイポグラフィ・色・動き）**：Codex
- **機能（計算・データ・同期・保存・画面の挙動）**：Claude
- デザイン作業では、JavaScript の**処理**を変えない。JS 内の HTML テンプレート文字列（`exHTML`, `condHTML`, `loadHTML`, `renderRib`, `renderLog`, `renderProgress`, `fatigueHTML`, `renderCalGrid`, `renderCalDetail`, `renderNow`, `renderGraphs`, `renderHeat`, `lineChart`, `renderPlan`）の**見た目のためのマークアップ（クラス名・入れ子の要素・SVG の線や色）**は変更してよい。

## 壊してはいけない約束
### データと同期（絶対に変更しない）
- Firestore のパス：`u/{同期コード}/settings/main`, `u/{同期コード}/sessions/*`, `u/{同期コード}/checkins/*`, `u/{同期コード}/weights/*`
- localStorage のキー：`big3:key`（同期コード）、`big3:data`（同期なしモードの保存先）
- URL の `?k=同期コード` の扱い、`fireDB()`, `localDB()`, `subscribe()`, `write()`, `pushDoc()`, `queue()` の処理
- バックアップ JSON の形式（`{app, version, exported, docs}`）
- 設定 `settings/main` の `rest`（休憩タイマー：`auto`, `sound`, `ios`, `big3`（スクワット・デッド）, `bench`, `back`, `legs`, `arms` 秒、`rv` は移行済みの印）と `minw`（BIG3の最低重量 kg。0で無効）、`accw`（補助種目の基準重量 kg。0なら前回の重量。キーは種目キー）。`start` が空のときは、そのサイクルで一番古いセッションの日付を開始日として扱う（`startD()`）。今の週 `curWeek()` は日付ではなく進み具合（3つの Day が完了・終了していない最初の週）で決まり、現在地の週の日付は実際に記録した日から出す（`weekSpan()`）
- iPhone のショートカット名の決まり：`BIG3休憩{分}分{秒}秒`（例 `BIG3休憩3分`）。`iosName()` で作る。変えるとユーザーが作ったショートカットが動かなくなる
- localStorage の `big3:timer`（休憩タイマーの残り時間）
- セッションの `closed`（手動で終了した日。`closedAt` は終了した時刻）。カレンダーや次の Day の判定では「完了」と同じ扱い
- 種目の `ex[キー].alt`（その日だけの代わりの種目名）。`alt` がある記録は BIG3 の推定1RM・使用重量・週のセット数に含めない
- プログラムの種目は `x(種目キー, セット, 回数, %, メモ)`。`nm`（画面の種目名を変える。例：W1〜W2 の Day C の懸垂枠＝ラットプルダウン）と `ak`（基準重量のキー）を付けることがある。種目キー `dip` はアシストディップス（重さはアシスト量）
- 現在地は保存しない。`nowAt(種目, 週)` が、その週までの記録（回数＋きつさから見た余力で推定1RM）と、自動調整後の基準の1RMの高い方を返す。グラフの推定1RM・トータル、記録タブの BIG3 トータルも同じ値。`checkins/*` は以前の手入力の記録で、表示と削除だけ（新しく書かない）
- 予定にない、その日だけ追加した種目は `ex['x番号_種目キー']`（例 `x1_dip`）に `extra: true` 付きで保存する。BIG3 の集計・自動調整には含めない。種目キーが分からない名前は `other`
- 補助種目の自動の重量アップ `PROG`・種目ごとの `pg`（`all`：全セットがその回数以上なら次回 +`inc`kg。懸垂 `PU()` は同じ Day の前回が全セット10回以上で+2.5kg。`bw` は自重を0kgとして数える印）（例：ライイングエクステンションは3セット目が10回で次回 +2.5kg）。最後のセットが「限界」なら翌週の同じ Day は同じ重量
- セッションの種目キーは `番号_種目キー`（番号はその Day の並び順）。**プログラムに種目を足すときは必ず最後に足す**（途中に入れると過去の記録とずれる）
- Day C のデッドリフトはフォーム練習の軽い日なので、「余裕」でも基準の1RMを上げない（`isLight()`）
- サイクルの途中で種目を外す・入れ替えるときは、消さずに `to`（その週まで）・`from`（その週から）を付ける（`inWk()`）。`own` は前回の重量を同じ Day の記録だけから探す印、`w0` は記録がないときの最初の重量
- 週ごとのボリュームは `volWeeks()` が毎回記録から計算する（重量×回数。懸垂・ディップスは回数）。グラフの数字の吹き出しは `showTip()` / `.tip` / `.fig .xh`。`.fig` の中に `svg` を1つだけ置く形を保つ
- 種目の `ex[キー].skip`（その日やらなかった種目。true のとき。セットが1つも完了していないときだけ付けられる）。完了の判定ではやらなかった BIG3 は除いて数える
- 種目の `ex[キー].feel`（BIG3の最後のセットのきつさ。1=余裕・2=ちょうど・3=限界）と、設定の `auto`（記録からの自動調整。false でオフ）。翌週の目標重量は保存せず、毎回記録から計算する（`adj()` / `tgt()`）
- `sw.js` の動き。**ファイルを追加・改名したら `sw.js` の `CORE` を直し、`V` の番号を1つ上げる**（例 `big3-v1` → `big3-v2`）

### JavaScript が参照している ID（名前を変えない・消さない）
`sync` `synct` `cyc` `rib` `days` `follow` `stitle` `srpe` `sdate` `sbw` `snote` `condw` `condd` `cd-sleep` `exl`
`tot` `goal` `rest` `stk` `lifts` `bwline` `fatigue` `vtitle` `vol` `recent`
`calm` `calp` `calt` `caln` `cgrid` `msum` `det` `cdt` `cal-bw` `cdl`
`n-week` `n-card` `n-lifts` `n-manual` `c-hist`（現在地。記録から自動計算するので入力欄はない）
`range` `gstats` `g-bw` `g-vol` `voltab` `volacc` `g-tot` `g-1rm` `g-top` `heat` `pbase` `vt` `phases`
`setf` `tm-sq` `tm-bp` `tm-dl` `goal-sq` `goal-bp` `goal-dl` `st-start` `st-pull` `st-auto` `min-sq` `min-bp` `min-dl` `acw-vp` `acw-dip` `acw-side` `acw-curl` `acw-ham` `acw-ext` `acw-bul` `acw-rdl` `st-cycle` `setmsg` `nextc` `nextmsg`
`sy-mode` `sy-sync` `qr` `sy-link` `sy-copy` `sy-msg` `sy-key` `sy-set` `bk-out` `bk-in` `bk-msg`
`rs-big3` `rs-bench` `rs-back` `rs-legs` `rs-arms` `rs-auto` `rs-snd` `rs-ios` `ios-n1` `ios-n2`（休憩タイマーの設定。`rs-ios` はiPhoneの時計アプリのタイマーをショートカット経由で開始する設定）
`rt` `rt-lab` `rt-t` `rt-p` `rt-plus` `rt-end`（休憩タイマーのバー。`body.rt-on` のときに表示）
`sesend` `ses-close`（セッションを終える・再開する）、`ses-add` `xadd-in`（種目を加える）、`adjbox`（プログラムタブの自動調整の一覧）、`ai-copy` `ai-msg` `ai-text`（Claude に渡す：直近の記録をコピー）、`alt-in-{種目キー}`（代わりの種目名の入力欄。クラス `alt-in`）
画面のセクション：`v-log` `v-progress` `v-cal` `v-now` `v-graphs` `v-plan` `v-prefs`

### data 属性とセレクタ（そのまま残す）
- `data-nw`（現在地の週を選ぶ）、`data-k` `data-i` `data-f`（セットの入力）、`data-rest`（休憩タイマーを手動で開始）、`data-alt-open` `data-alt-pick` `data-alt-set` `data-alt-clear`（代わりの種目）、`data-feel` + `data-v`（きつさ）、`data-skip` + `data-v`（やらない＝1・元に戻す＝0）、`data-xadd` `data-xadd-set` `data-xrm`（追加した種目を加える・外す）、`data-add` `data-rm`、`data-day`、`data-w`、`data-cf` `data-v`（コンディション）、`data-date`、`data-open`、`data-del`、`data-r`（グラフの期間）
- クラス `ck`（セット完了ボタン）、`fig`（グラフの箱。ResizeObserver が監視）、`nav.tabs a`（タブ）、`#range button`
- `aria-pressed` / `aria-current` は状態を表すので残す（見た目はこれをセレクタに使ってよい）
- 下のタブの「記録」（`nav.tabs a[href="#log"]`）を押すと、今のセッションに移動する（`jumpCurrent()`）。リンク先は `#log` のまま
- `body[data-view]` と URL ハッシュ：`#log` `#cal` `#now` `#graphs` `#plan` `#prefs`
- 入力欄には `inputmode` と 16px 以上の文字サイズを保つ（iPhone で拡大されないように）

## 守ってほしい品質
- `select` と `input[type=date]` は `appearance: none` にして高さ44px・列の幅に収めている（iPhone の Safari では標準の見た目のままだと select が低くなり、日付欄が隣にはみ出すため）。標準の見た目に戻さない。矢印は `select` の背景で描いている
- 幅 360px で横スクロールが出ない。主な確認幅は 390×844（iPhone）と 1280×800（PC）。
- タップできるものは 44px 以上。
- ダーク・ライト両方で読める（`prefers-color-scheme` と `:root[data-theme]`）。本文コントラストは WCAG AA 以上。
- `prefers-reduced-motion: reduce` で動きを止める。
- 外部から読み込めるのは Google Fonts、gstatic（Firebase SDK）、cdnjs（QRコード）だけ。画像は data URI か同梱ファイル。

## 動作確認
```
python3 -m http.server 8000
# http://localhost:8000/index.html を開く
```
- 6つのタブ（記録・カレンダー・現在地・グラフ・プログラム・設定）がすべて表示され、コンソールにエラーがない。
- `#sync` の `data-s` は `ok` / `busy` / `off`（端末に保存済み・未送信あり、またはオフライン）/ `err` の4種類。見た目を変えるときは4つとも区別できるようにする。
- 記録タブでセットの ✓、＋セット、コンディションの選択、朝の体重の入力ができる。
- `config.js` が `null` の状態（同期なしモード）で、再読み込みしても記録が残る。
- 変更後の画面を 390px と 1280px でスクリーンショットして PR に添付する。
