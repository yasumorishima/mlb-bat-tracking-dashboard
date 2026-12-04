# MLB Bat Tracking Dashboard

2024年からMLBが導入した **Bat Tracking（バットトラッキング）** データをインタラクティブに可視化するダッシュボード（GitHub Pages の静的サイト）。
Hawk-Eye 光学システムで計測される「バットスピード・スイング角度・アタックアングル」などの指標を探索できます。

**Live:** [https://yasumorishima.github.io/mlb-bat-tracking-dashboard/](https://yasumorishima.github.io/mlb-bat-tracking-dashboard/)

English / 日本語 対応 | スマホ対応 | 待ち時間なし（数字はすべて事前計算）

## ひと目でわかる

**何ができる？** MLB の打者が「どれだけ速く、どんな角度でバットを振っているか」を、ブラウザで選手ごとに見比べられるアプリです。インストール不要で、[サイト](https://yasumorishima.github.io/mlb-bat-tracking-dashboard/)を開くだけですぐ使えます（サーバーがないので、起動待ちはありません）。

- **バットトラッキングとは**: 2024 年から MLB の全球場で、カメラ（Hawk-Eye）がバットの動きを計測しています。代表的な指標は **バットスピード**（スイングの速さ、mph）と **アタックアングル**（バットがボールに向かって入る上下の角度）です。
- **使い方**: 上の欄でシーズン（2026 / 2025 / 2024）を選ぶと、指標ごとの上位選手が棒グラフで出ます。指標を切り替えたり、選手同士・国・チームを比べたりできます。
- データは Baseball Savant（MLB 公式の Statcast サイト）と MLB Stats API から毎週自動で作り直しています。

![サイトの使い方（シーズン → 指標 → 選手比較 → WBC → チーム）](docs/images/app_demo.gif)

*2026-12-04 にこのサイト（`site/` と本番と同じ手順で作ったデータ）をクラウドから Playwright で操作して撮影したものです（`docs/demo/capture.js` で撮影、`docs/demo/make_gif.py` で GIF に合成。字幕以外は実際の画面そのまま）。*

```mermaid
flowchart LR
  A["Baseball Savant<br>（Hawk-Eye の計測データ）<br>＋ MLB Stats API"] --> B["毎週データを作る<br>（GitHub Actions・site_build）"]
  B --> C["リーダーボード<br>（上位選手の棒グラフ）"]
  B --> D["選手比較<br>（レーダーチャート）"]
  B --> E["WBC 国別・チーム打線<br>・月ごとの推移"]
```

## 主な機能（5タブ構成）

| タブ | 目的 | 主な操作 |
|---|---|---|
| **Leaderboard** | バットスピード等の指標でリーグ全体を一覧 | シーズン・利き手・WBC国・MLBチームでフィルタ、TOP N 棒グラフ（リーグ平均ライン付き） |
| **Player Comparison** | 最大6選手を同時比較 | レーダーチャート + 指標別棒グラフを横並びで表示 |
| **WBC Country Strength** | WBC 2026 参加国の打撃・投球総合力を比較 | 自動計算（データ平均）または手動スコア入力、散布図・レーダーチャート |
| **Team Lineup Builder** | 9ポジションの打線を編成して全30球団と比較 | 選手を9枠に配置 → チーム総合スコアで順位付け |
| **Monthly Trend** | 月別のバットトラッキング推移を追跡 | 複数選手を重ね表示してシーズン通じた変化を確認 |

## Tech Stack

- **Site:** static HTML / JS + [Plotly](https://plotly.com/javascript/) on GitHub Pages (`site/`). `site_build/build.py` fetches each season and computes the season tables with the same functions as the Streamlit app (`bat_core.py`); `.github/workflows/pages.yml` rebuilds and deploys on every change and every Monday (a fetch error fails the run and the previous site stays up). `tests/test_site_data.py` checks that the site's numbers equal the app's.
- [Streamlit](https://streamlit.io/) — `streamlit_app.py`, the original app, kept for local use
- [savant-extras](https://github.com/yasumorishima/savant-extras) — bat tracking data retrieval with date range support
- [MLB Stats API](https://statsapi.mlb.com/) — teams, wRC+ and pitching stats (ERA / FIP / K/9 / BB/9), keyless; Data © MLB Advanced Media, terms <http://gdx.mlb.com/components/copyright.txt> (`mlb_stats.py`; until 2026-12 these came from FanGraphs via pybaseball, which cloud hosts can no longer reach)
- [matplotlib](https://matplotlib.org/) + [matplotlib-fontja](https://pypi.org/project/matplotlib-fontja/) — charts of the Streamlit app
- Data source: [Baseball Savant](https://baseballsavant.mlb.com/) (Hawk-Eye) and the MLB Stats API

## Local Setup

```bash
pip install -r requirements.txt
# static site
python -m site_build.build --out _site/data && cp -r site/. _site/ && (cd _site && python -m http.server 8000)
# or the Streamlit app
streamlit run streamlit_app.py
```

## License

MIT
