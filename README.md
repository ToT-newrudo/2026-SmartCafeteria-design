# 2026-SmartCafeteria-designA
2026年度のSMART食堂実運用化プロジェクト

## WEBサイトのURL
[https://tot-newrudo.github.io/2026-SmartCafeteria-design/](https://tot-newrudo.github.io/2026-SmartCafeteria-design/)


## ランチタイムの人数推移

`.github/workflows/fetch-data.yml` が毎日11:30〜13:30（日本時間）に5分おきに人数を取得し、`data/history.json` に記録します。GitHub Actions の実行が混雑などで遅れる場合があるため、記録時刻は取得時刻に対応する5分枠です。

Actions が記録をコミットできるよう、リポジトリの **Settings → Actions → General → Workflow permissions** で **Read and write permissions** を有効にしてください。ワークフローを手動実行する場合も、ランチタイム外は記録しません。

`index.html` は最新の記録日のランチタイムのデータをグラフに表示します。履歴の各要素は `timestamp`（日本時間）と `occupancy`（人数）を持つJSONオブジェクトです。
