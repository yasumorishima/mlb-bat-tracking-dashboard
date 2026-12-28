# MLB Bat Tracking Dashboard

2024年からMLBが導入した **Bat Tracking（バットトラッキング）** データをインタラクティブに可視化するダッシュボード（GitHub Pages の静的サイト）。
Hawk-Eye 光学システムで計測される「バットスピード・スイング角度・アタックアングル」などの指標を探索できます。

**Live:** [https://yasumorishima.github.io/mlb-bat-tracking-dashboard/](https://yasumorishima.github.io/mlb-bat-tracking-dashboard/)

English / 日本語 対応 | スマホ対応 | ライト／ダーク切り替え | 待ち時間なし（数字はすべて事前計算）

## ひと目でわかる

**何ができる？** 大リーグの打者のスイングを、計測された速さと角度のまま **3D で並べて見比べる** サイトです。[開く](https://yasumorishima.github.io/mlb-bat-tracking-dashboard/)だけで、大谷翔平とアーロン・ジャッジ、平均的な打者が同時にバットを振ります。

![3Dのスイング（速さ → 上向きの角度 → 振りの傾き → 当てる位置 → ランキング）](docs/images/app_demo.gif)

- **速さ**: 全員が同時に振り始めたとして、だれのバットが先にボールへ届くか（約12倍のスロー。本当の速さでも見られます）
- **上向きの角度**: 当たる瞬間にバットがどちらへ進むか。緑が、ライナーや伸びるフライになりやすいとされる範囲（上向き5〜20度）
- **振りの傾き**: 縦振りか、横振りか（良し悪しではなく、打者の型）
- **当てる位置**: 前で打つか、引きつけて打つか（真上から）
- 選手は名前（漢字でも可）で6人まで選べます。「日本の打者」「いちばん速い打者と遅い打者」などの組み合わせも用意しています。

**どこまでが計測値？** バットの速さ、当たる瞬間の向き、振りの傾き、立つ位置、当てる位置は、Hawk-Eye（全球場のカメラ）の計測の平均です。体の動き、構え、振り終わり、球の動きは、だれでも同じ形で描いた絵です。

**まわりの球場は？** 最初の選手の球団の本拠地と、まわりの街です（大谷翔平ならドジャー・スタジアム）。フェンスの距離は Baseball Savant、建物の場所は © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)（[ODbL](https://opendatacommons.org/licenses/odbl/)）、客席・色・屋根は実物に似せて描いた絵です。

*GIF は 2026-12-23 に `docs/demo/capture.js` でサイトの画面を1コマずつ撮り、`docs/demo/make_gif.py` で字幕を付けたものです。*

```mermaid
flowchart LR
  A["Baseball Savant<br>（Hawk-Eye の計測データ）<br>＋ MLB Stats API"] --> B["毎週データを作る<br>（GitHub Actions・site_build）"]
  B --> D["3Dで見る<br>（スイング・全選手の中の位置・月ごとの推移）"]
  B --> C["ランキング<br>（平均との差）"]
  B --> E["チーム・WBC 出場国"]
```

## ページの構成

| ページ | わかること | できること |
|---|---|---|
| **3Dで見る**（最初のページ） | 選んだ打者（6人まで）のスイングを3Dで。4つの数字と速い順の順位を並べて比べる。全選手の中のどこにいるか、月ごとのバットスピードも | 「選手をかえる」で選手を選ぶ、見る場所を切り替える、向きを変える、止める・戻す。投手は「9回を投げると三振がいくつか」の図 |
| **ランキング** | 打者はバットスピード・理想の角度で振れた割合・アタックアングル・スイングの傾き、投手は防御率・FIP・奪三振率・与四球率の上位（下位）と平均との差。バットが速い打者ほど成績が良いか、同じ打者が次の年に速くなったら成績も上がったか | 上位3人を3Dで見る、選手を探す、絞り込む、表で見る |
| **チーム** | 全30球団の打線（wRC+ 上位9人）の比較、打撃と投球のバランス、その数字を作っている選手 | 表の並べ替え、9人の打線を組んで平均と比べる |
| **WBC出場国** | WBC 2026 の代表選手の、MLBでの数字を国ごとに平均した点数と、2位の国とくらべた点数の内わけ | 打者を選び直して計算し直す |

- 線の長さは平均との差を表します（軸の始まりの位置で差が大きく見えることがありません）。
- 同じ打者の続いた2年（654組、どちらの年も200スイング以上）では、バットが速くなった218人のうち120人、遅くなった218人のうち83人の成績（wRC+）が上がりました。けがや体調の影響は除けていないので、速さが原因とまでは言えません。
- WBC出場国の順位は、MLB に数字のある打者が5人以上、投手が3人以上いる国だけに付けます。
- 「打撃」「投球」の点数はこのサイト独自のもので、MLB の選手の最低を0、最高を100としています。
- 日本語の画面ではバットの速さを時速（km）、英語の画面では mph で出します。
- 3Dを表示できない端末では、数字と図だけで比べられます。
- 見ている画面はアドレスに入るので、そのまま共有できます。

## Tech Stack

- **Site:** static HTML / JS on GitHub Pages; the only library is [three.js](https://threejs.org/) r170 (MIT, in `site/vendor/`) (`site/`: `swing.js` motion from the measurements, `stage.js` 3D drawing, `calc.js` numbers, `charts.js` drawing, `text.js` texts, `app.js` pages). `site_build/build.py` fetches each season and computes the season tables with the same functions as the Streamlit app (`bat_core.py`); `.github/workflows/pages.yml` rebuilds and deploys on every change and every Monday (a fetch error fails the run and the previous site stays up). `tests/test_site_data.py` checks that the site's numbers equal the app's and that every drawn swing has the measured speed, direction, tilt and place at contact (`tests/site_swing_check.js`); `tests/site_browser_check.js` drives every control in Chromium.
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
