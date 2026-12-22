# MLB Bat Tracking Dashboard

2024年からMLBが導入した **Bat Tracking（バットトラッキング）** データをインタラクティブに可視化するダッシュボード（GitHub Pages の静的サイト）。
Hawk-Eye 光学システムで計測される「バットスピード・スイング角度・アタックアングル」などの指標を探索できます。

**Live:** [https://yasumorishima.github.io/mlb-bat-tracking-dashboard/](https://yasumorishima.github.io/mlb-bat-tracking-dashboard/)

English / 日本語 対応 | スマホ対応 | 待ち時間なし（数字はすべて事前計算）

## ひと目でわかる

**何ができる？** MLB の打者が「どれだけ速く、どんな角度でバットを振っているか」を、ブラウザで選手ごとに見比べられるアプリです。インストール不要で、[サイト](https://yasumorishima.github.io/mlb-bat-tracking-dashboard/)を開くだけですぐ使えます（サーバーがないので、起動待ちはありません）。

- **バットトラッキングとは**: 2024 年から MLB の全球場で、カメラ（Hawk-Eye）がバットの動きを計測しています。代表的な指標は **バットスピード**（スイングの速さ、mph）と **アタックアングル**（バットがボールに向かって入る上下の角度）です。
- **使い方**: 開くと、その年にいちばん速く振った打者と上位20人が出ます。名前（漢字でも可）で選手を探すと順位がわかり、選手を押すとほかの選手と並べて比べられます。
- データは Baseball Savant（MLB 公式の Statcast サイト）と MLB Stats API から毎週自動で作り直しています。

![サイトの使い方（上位20人 → 選手を探す → 数字を切り替える → 選手を比べる → チーム → WBC出場国）](docs/images/app_demo.gif)

*2026-12-22 にこのサイト（`site/` と本番と同じ手順で作ったデータ）をクラウドから Playwright で操作して撮影したものです（`docs/demo/capture.js` で撮影、`docs/demo/make_gif.py` で GIF に合成。字幕以外は実際の画面そのまま）。*

```mermaid
flowchart LR
  A["Baseball Savant<br>（Hawk-Eye の計測データ）<br>＋ MLB Stats API"] --> B["毎週データを作る<br>（GitHub Actions・site_build）"]
  B --> C["ランキング<br>（平均との差）"]
  B --> D["選手を比べる<br>（全選手の中の位置・月ごとの推移）"]
  B --> E["チーム・WBC 出場国"]
```

## ページの構成

| ページ | わかること | できること |
|---|---|---|
| **ランキング** | 打者はバットスピード・理想の角度で振れた割合・アタックアングル・スイングの傾き、投手は防御率・FIP・奪三振率・与四球率の上位（下位）と平均との差 | 選手を探す、打席・チーム・WBC代表・スイング数で絞り込む、表で見る |
| **選手を比べる** | 選んだ選手（6人まで）が全選手の中のどこにいるか、月ごとのバットスピード | 選手を加える・外す |
| **チーム** | 全30球団の打線（wRC+ 上位9人）の比較、打撃と投球のバランス | 表の並べ替え、9人の打線を組んで平均と比べる |
| **WBC出場国** | WBC 2026 の代表選手の、MLBでの数字を国ごとに平均した点数 | 打者を選び直して計算し直す |

- 線の長さは平均との差を表します（軸の始まりの位置で差が大きく見えることがありません）。
- WBC出場国の順位は、MLB に数字のある打者が5人以上、投手が3人以上いる国だけに付けます。
- 「打撃」「投球」の点数はこのサイト独自のもので、MLB の選手の最低を0、最高を100としています。
- 見ている画面はアドレスに入るので、そのまま共有できます。

## Tech Stack

- **Site:** static HTML / JS without libraries on GitHub Pages (`site/`: `calc.js` numbers, `charts.js` drawing, `text.js` texts, `app.js` pages). `site_build/build.py` fetches each season and computes the season tables with the same functions as the Streamlit app (`bat_core.py`); `.github/workflows/pages.yml` rebuilds and deploys on every change and every Monday (a fetch error fails the run and the previous site stays up). `tests/test_site_data.py` checks that the site's numbers equal the app's; `tests/site_browser_check.js` drives every control in Chromium.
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
