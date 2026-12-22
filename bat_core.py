"""Pure data and text shared by the Streamlit app (streamlit_app.py) and the static site build
(site_build/build.py): constants, translations and the score/table functions. No Streamlit here,
so the site's numbers come from the same functions the app uses (tests/test_site_data.py).
"""

import re
import unicodedata

import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

BLUE = "#1f4e79"
RED = "#c0392b"
AVG_COLOR = "#e67e22"   # orange — league average line
PALETTE = plt.cm.tab20.colors

BATTING_METRICS = {
    "avg_bat_speed": "Bat Speed (mph)",
    "attack_angle": "Attack Angle (°)",
    "ideal_attack_angle_rate": "Ideal AA%",
    "swing_tilt": "Swing Tilt (°)",
}
PITCHING_METRICS = {
    "ERA": "ERA (lower=better)",
    "FIP": "FIP (lower=better)",
    "K/9": "K/9",
    "BB/9": "BB/9 (lower=better)",
}

MLB_TEAM_NAMES = {
    "ARI": "Arizona Diamondbacks",
    "ATL": "Atlanta Braves",
    "BAL": "Baltimore Orioles",
    "BOS": "Boston Red Sox",
    "CHC": "Chicago Cubs",
    "CHW": "Chicago White Sox",
    "CIN": "Cincinnati Reds",
    "CLE": "Cleveland Guardians",
    "COL": "Colorado Rockies",
    "DET": "Detroit Tigers",
    "HOU": "Houston Astros",
    "KCR": "Kansas City Royals",
    "LAA": "LA Angels",
    "LAD": "LA Dodgers",
    "MIA": "Miami Marlins",
    "MIL": "Milwaukee Brewers",
    "MIN": "Minnesota Twins",
    "NYM": "New York Mets",
    "NYY": "New York Yankees",
    "OAK": "Oakland Athletics",
    "PHI": "Philadelphia Phillies",
    "PIT": "Pittsburgh Pirates",
    "SDP": "San Diego Padres",
    "SFG": "San Francisco Giants",
    "SEA": "Seattle Mariners",
    "STL": "St. Louis Cardinals",
    "TBR": "Tampa Bay Rays",
    "TEX": "Texas Rangers",
    "TOR": "Toronto Blue Jays",
    "WSN": "Washington Nationals",
    # MLB Stats API abbreviations (team columns come from the Stats API since 2026-12)
    "ATH": "Athletics",
    "AZ": "Arizona Diamondbacks",
    "CWS": "Chicago White Sox",
    "KC": "Kansas City Royals",
    "SD": "San Diego Padres",
    "SF": "San Francisco Giants",
    "TB": "Tampa Bay Rays",
    "WSH": "Washington Nationals",
}


def team_label(abbr: str) -> str:
    """Return 'ABB — Full Name' or just abbr if not found."""
    full = MLB_TEAM_NAMES.get(abbr)
    return f"{abbr} — {full}" if full else abbr


# ── Translations ──────────────────────────────────────────────────────────────
T = {
    "en": {
        "sidebar_title": "⚾ Bat Tracking",
        "season": "Season",
        "player_type": "Player type",
        "handedness": "Handedness",
        "hand_all": "All",
        "wbc_label": "🌍 WBC 2026 Country",
        "wbc_all": "All players",
        "team_label": "🏟️ MLB Team",
        "team_all": "All teams",
        "load_btn": "Load Data",
        "reset_btn": "🔄 Reset All",
        "data_caption": "Data: Baseball Savant · Hawk-Eye (2024–)",
        "fetching": "Fetching bat tracking data...",
        "loaded": "{n} players loaded!",
        "filter_label": "Filters:",
        "players": "players",
        "load_first": "← Load data from the sidebar to get started.",
        "welcome_title": "### What can you do here?",
        "card_tab1_title": "🏆 Leaderboard",
        "card_tab1_desc": "Ranking chart for Bat Speed, Attack Angle, and more",
        "card_tab2_title": "👤 Player Comparison",
        "card_tab2_desc": "Radar & bar chart comparing up to 6 players",
        "card_tab3_title": "🌍 WBC Country Strength",
        "card_tab3_desc": "Batting & pitching scores for all 20 WBC 2026 nations",
        "card_tab4_title": "⚾ Team Lineup Builder",
        "card_tab4_desc": "Build a 9-man lineup and see bat tracking metrics",
        "card_tab5_title": "📅 Monthly Trend",
        "card_tab5_desc": "Month-by-month bat speed trend for any player",
        "start_hint": "👈 Set **Season** and **Player type** in the sidebar, then click **Load Data**",
        "no_players": "No players match the current filters.",
        # Tab 1
        "metric": "Metric",
        "top_n": "Top N",
        "filtered": "Filtered",
        "league_avg": "League avg",
        "filter_avg": "Filter avg",
        # Tab 2
        "select_players": "Select players (up to 6)",
        "select_one": "Select at least one player.",
        "search_placeholder": "Type a name to search...",
        "radar_title": "Player Comparison (vs league)",
        "bar_subtitle": "orange dashed = league avg",
        # Tab 3
        "wbc_subheader": "🌍 WBC 2026 Country Strength Comparison",
        "wbc_caption": "Build each country's lineup from their MLB roster players, then compare batting & pitching strength scores.",
        "mode": "Mode",
        "auto_mode": "⚡ Auto (best available)",
        "manual_mode": "✏️ Manual lineup",
        "select_country": "Select country to build lineup",
        "choose_batters": "Choose up to 9 batters for {country}",
        "batters_selected": "{country}: {n} batters selected",
        "overall_ranking": "### Overall Strength Ranking",
        "batting_pitching": "### Batting vs Pitching Balance",
        "radar_top6": "### Top Countries Radar (Batting)",
        "full_table": "📋 Full Score Table",
        "bat_table": "📋 Batting Details by Country",
        "pitch_table": "📋 Pitching Details by Country",
        "col_pitchers": "# Pitchers",
        "col_batter_names": "Batters (bat tracking)",
        "col_era": "Avg ERA",
        "col_fip": "Avg FIP",
        "col_k9": "Avg K/9",
        "col_bb9": "Avg BB/9",
        "no_pitch_data": "No pitching data available.",
        "no_team_data": "Team data could not be loaded.",
        "col_country": "Country",
        "col_team": "Team",
        "col_batters": "# Batters",
        "col_bat_speed": "Avg Bat Speed",
        "col_bat_score": "Batting Score",
        "col_pit_score": "Pitching Score",
        "col_overall": "Overall Score",
        # Tab 4
        "lineup_subheader": "⚾ MLB Team Lineup Builder",
        "lineup_caption": "Place 9 players into position slots and compare bat tracking metrics. Position matching is not required — any player can fill any slot.",
        "view_mode": "View",
        "build_mode": "🔧 Build single team lineup",
        "compare_mode": "📊 Compare all teams (auto top-9)",
        "select_team": "Select team",
        "lineup_header": "{team} Lineup — {n} players with bat tracking data",
        "pos_caption": "Positions are reference only — place any player in any slot.",
        "no_bat_data": "No bat tracking data for this team.",
        "compare_caption": "Comparing top-9 batters (by wRC+) per team.",
        "cmp_metric": "Comparison metric",
        "vs_league": "{delta:+.2f} vs league",
        # Tab 5
        "monthly_caption": "Fetches month-by-month data (~30 sec). Select players after loading.",
        "load_monthly": "Load Monthly Data",
        "overlay_players": "Overlay players",
        "monthly_loaded": "Loaded: {n} rows.",
        # Glossary
        "glossary_title": "📖 Metric Guide",
        "term_bat_speed": "**Bat Speed (mph)** — Speed of the bat's sweet spot, averaged over a player's fastest 90% of swings. Higher = more power potential.",
        "term_attack_angle": "**Attack Angle (°)** — Bat trajectory angle at impact. Positive = upward swing. ~5–20° is the optimal range for loft and hard contact.",
        "term_ideal_aa": "**Ideal AA%** — Percentage of swings with an attack angle between 5° and 20°. Higher = more consistently ideal swing plane.",
        "term_swing_tilt": "**Swing Tilt (°)** — Tilt of the overall swing plane. 0° = flat, higher = steeper. Not good or bad in itself.",
        "term_wrc": "**wRC+** — Weighted Runs Created Plus. Offensive production adjusted for park and league. 100 = league average; 120 = 20% above average.",
        "term_era": "**ERA** — Earned Run Average. Earned runs allowed per 9 innings. Lower = better.",
        "term_fip": "**FIP** — Fielding Independent Pitching. ERA-like stat based only on strikeouts, walks, and home runs — removes defensive influence. Lower = better.",
        "term_k9": "**K/9** — Strikeouts per 9 innings pitched. Higher = better.",
        "term_bb9": "**BB/9** — Walks per 9 innings pitched. Lower = better (better control).",
        # Color legends
        "color_vs_avg": "🔴 Red = above league avg  ·  🔵 Blue = below league avg",
        "color_top3": "🔴 Red = Top 3  ·  🔵 Blue = Others",
        "color_top5": "🔴 Red = Top 5  ·  🔵 Blue = Others",
        "color_vs_lineup": "🔴 Red = above lineup avg  ·  🔵 Blue = below lineup avg",
        # Graph captions
        "cap_ideal_aa": "💡 Ideal AA%: % of swings with attack angle 5–20° (the optimal range for hard contact and loft)",
        "cap_radar_note": "💡 Radar chart is normalized across all players — outer = higher (for Attack Angle and Swing Tilt higher is not better). Bat Speed: swing power. Attack Angle: upward tilt at impact. Ideal AA%: % in optimal 5–20° range. Swing Tilt: overall swing plane angle.",
        "cap_bar_note": "💡 Orange dashed line = league average. Bat Speed (mph): higher = more power. Attack Angle (°): ~5–20° is optimal. Ideal AA%: higher = more consistent. Swing Tilt (°): higher = steeper swing.",
        "cap_wbc_overall": "💡 Overall Score = average of Batting Score + Pitching Score (0–100, MLB roster players only). Batting score always uses batter data regardless of the Player type setting. ⚠️ Countries with fewer MLB players have less reliable scores — treat as provisional.",
        "cap_wbc_scatter": "💡 Batting Score: Bat Speed + Ideal AA%. Pitching Score: ERA + FIP + K/9 + BB/9 (all normalized to 0–100)",
        "cap_composite": "💡 Composite Batting Score: Bat Speed + Ideal AA% combined and normalized to 0–100",
        # Tab names
        "tab1_name": "🏆 Leaderboard",
        "tab2_name": "👤 Player Comparison",
        "tab3_name": "🌍 WBC Country Strength",
        "tab4_name": "⚾ Team Lineup Builder",
        "tab5_name": "📅 Monthly Trend",
        # Graph text
        "graph_strength_score": "Strength Score (0–100)",
        "graph_wbc_overall_title": "WBC 2026 — Overall Strength Score ({year} MLB data)",
        "graph_batting_score": "Batting Score",
        "graph_pitching_score": "Pitching Score",
        "graph_batting_vs_pitching": "Batting vs Pitching Strength",
        "graph_top6_radar": "Top 6 Countries — Batting Radar",
        "graph_lineup_title": "{team} Lineup — Bat Tracking Metrics",
        "graph_avg_bat_speed": "Avg Bat Speed (mph)",
        "graph_attack_angle": "Attack Angle (°)",
        "graph_ideal_aa": "Ideal AA%",
        "graph_swing_tilt": "Swing Tilt (°)",
        "graph_all_teams_metric": "All Teams — Top-9 {metric} ({year})",
        "graph_composite_score": "Composite Batting Score (0–100)",
        "graph_all_teams_strength": "All Teams — Overall Batting Strength Score ({year})",
        "graph_team_overall": "All Teams — Overall Score (Batting + Pitching) ({year})",
        "graph_team_bp_scatter": "Batting vs Pitching Strength by Team",
        "team_bat_table": "📋 Batting Details by Team",
        "team_pitch_table": "📋 Pitching Details by Team",
        "filter_radar_countries": "Select countries for radar (max 8)",
        "filter_radar_teams": "Select teams for radar (max 8)",
        "radar_bat_title": "Batting Radar",
        "radar_pit_title": "Pitching Radar (ERA / FIP / K9 / BB9)",
        "graph_monthly_ylabel": "Avg Bat Speed (mph)",
        "graph_monthly_title": "Monthly Bat Speed — {year}",
        # Pitcher mode
        "pitcher_leaderboard_note": "💡 **Pitcher mode**: Showing ERA / FIP / K/9 / BB/9 for pitchers (min 20 IP — includes starters & relievers). Lower ERA/FIP/BB9 = better. MLB official qualifier = 162 IP (starters only).",
        "pitcher_compare_note": "💡 Radar is normalized so outer = always better (ERA/FIP/BB9 inverted: lower → outer).",
        "tab5_pitcher_note": "📅 Monthly trend uses **bat tracking data** (batter mode). Switch to **Batter** to see monthly bat speed trends.",
        "color_pitcher_lower": "🔴 Red = better than league avg (lower)  ·  🔵 Blue = worse than avg",
        "color_pitcher_higher": "🔴 Red = better than league avg (higher)  ·  🔵 Blue = worse than avg",
        "radar_title_pitcher": "Pitcher Comparison (vs league)",
        # App guide
        "guide_title": "ℹ️ About this app / How to use  ← click to collapse",
        "guide_content": """\
**MLB Bat Tracking Dashboard** visualizes swing metrics captured by Hawk-Eye sensors (2024–), \
powered by [savant-extras](https://github.com/yasumorishima/savant-extras).

**🚀 Getting started**
1. Choose **Season**, **Player type** (batter / pitcher), and optional filters in the sidebar
2. Click **Load Data** — data loads in ~5 seconds
3. Switch between tabs to explore

**📊 Tabs**
| Tab | Description |
|---|---|
| 🏆 Leaderboard | Top-N ranking bar chart for any batting metric |
| 👤 Player Comparison | Radar chart + bar chart comparing up to 6 players |
| 🌍 WBC Country Strength | Batting & pitching strength scores for all 20 WBC 2026 nations |
| ⚾ Team Lineup Builder | Build a 9-man lineup and compare bat tracking metrics |
| 📅 Monthly Trend | Month-by-month bat speed trend for selected players |
""",
    },
    "ja": {
        "sidebar_title": "⚾ バットトラッキング",
        "season": "シーズン",
        "player_type": "選手タイプ",
        "handedness": "打席",
        "hand_all": "全体",
        "wbc_label": "🌍 WBC 2026 国",
        "wbc_all": "全選手",
        "team_label": "🏟️ MLBチーム",
        "team_all": "全チーム",
        "load_btn": "データ読み込み",
        "reset_btn": "🔄 リセット",
        "data_caption": "データ: Baseball Savant · Hawk-Eye（2024年以降）",
        "fetching": "バットトラッキングデータを取得中...",
        "loaded": "{n}人の選手データを読み込みました！",
        "filter_label": "フィルタ:",
        "players": "選手",
        "load_first": "← サイドバーからデータを読み込んでください。",
        "welcome_title": "### このアプリでできること",
        "card_tab1_title": "🏆 リーダーボード",
        "card_tab1_desc": "バットスピード・アタックアングルなどのランキング表示",
        "card_tab2_title": "👤 選手比較",
        "card_tab2_desc": "最大6選手をレーダー＆棒グラフで比較",
        "card_tab3_title": "🌍 WBC国別戦力",
        "card_tab3_desc": "WBC 2026全20カ国の打撃・投球スコア比較",
        "card_tab4_title": "⚾ チームラインナップ",
        "card_tab4_desc": "9人のラインナップを組んでバット指標を確認",
        "card_tab5_title": "📅 月次トレンド",
        "card_tab5_desc": "選手ごとの月別バットスピード推移を表示",
        "start_hint": "👈 サイドバーで **シーズン** と **選手タイプ** を選んで **データ読み込み** をクリック",
        "no_players": "条件に一致する選手がいません。",
        # Tab 1
        "metric": "指標",
        "top_n": "上位 N 人",
        "filtered": "対象選手",
        "league_avg": "リーグ平均",
        "filter_avg": "フィルタ平均",
        # Tab 2
        "select_players": "選手を選択（最大6人）",
        "select_one": "選手を1人以上選んでください。",
        "search_placeholder": "名前を入力して検索...",
        "radar_title": "選手比較（リーグ全体で正規化）",
        "bar_subtitle": "オレンジ点線 = リーグ平均",
        # Tab 3
        "wbc_subheader": "🌍 WBC 2026 国別戦力比較",
        "wbc_caption": "各国のMLB所属選手データから打撃・投球スコアを算出して比較します。",
        "mode": "モード",
        "auto_mode": "⚡ 自動（上位選手）",
        "manual_mode": "✏️ 手動選択",
        "select_country": "ラインナップを組む国を選択",
        "choose_batters": "{country} の打者を最大9人選択",
        "batters_selected": "{country}: {n}人の打者を選択中",
        "overall_ranking": "### 総合ランキング",
        "batting_pitching": "### 打撃 vs 投球 バランス",
        "radar_top6": "### 上位国 レーダーチャート（打撃）",
        "full_table": "📋 スコア一覧",
        "bat_table": "📋 国別打球詳細",
        "pitch_table": "📋 国別投球詳細",
        "col_pitchers": "投手数",
        "col_batter_names": "打者（バットトラッキング）",
        "col_era": "平均ERA",
        "col_fip": "平均FIP",
        "col_k9": "平均K/9",
        "col_bb9": "平均BB/9",
        "no_pitch_data": "投球データがありません。",
        "no_team_data": "チームのデータを読み込めませんでした。",
        "col_country": "国",
        "col_team": "チーム",
        "col_batters": "打者数",
        "col_bat_speed": "平均バットスピード",
        "col_bat_score": "打撃スコア",
        "col_pit_score": "投球スコア",
        "col_overall": "総合スコア",
        # Tab 4
        "lineup_subheader": "⚾ MLBチーム ラインナップビルダー",
        "lineup_caption": "9つのポジションスロットに選手を配置してバット指標を比較。ポジション厳密マッチ不要 — 好きな選手を好きなスロットに。",
        "view_mode": "表示モード",
        "build_mode": "🔧 チームラインナップを組む",
        "compare_mode": "📊 全チーム比較（自動top-9）",
        "select_team": "チームを選択",
        "lineup_header": "{team} ラインナップ — バットトラッキングデータあり: {n}人",
        "pos_caption": "ポジションは参考枠。どのスロットにどの選手を置いてもOK。",
        "no_bat_data": "このチームのバットトラッキングデータがありません。",
        "compare_caption": "各チームのwRC+上位9打者の平均値で比較。",
        "cmp_metric": "比較指標",
        "vs_league": "vs リーグ平均 {delta:+.2f}",
        # Tab 5
        "monthly_caption": "月次データを取得します（約30秒）。読み込み後に選手を選択してください。",
        "load_monthly": "月次データを読み込む",
        "overlay_players": "選手を重ねて表示",
        "monthly_loaded": "{n}行のデータを読み込みました。",
        # Glossary
        "glossary_title": "📖 指標解説",
        "term_bat_speed": "**Bat Speed（バットスピード, mph）** — バットの芯の速さ。速いほうから90%のスイングの平均。高いほどパワーポテンシャルが大きい。",
        "term_attack_angle": "**Attack Angle（アタックアングル, °）** — インパクト時のバット軌道の角度。正値 = 上向きスイング。5〜20°がフライボール打球に最適とされる。",
        "term_ideal_aa": "**Ideal AA%（理想アタックアングル率）** — アタックアングルが5〜20°（理想範囲）に入るスイングの割合。高いほど安定して好条件の打球を生みやすい。",
        "term_swing_tilt": "**Swing Tilt（スイング傾斜, °）** — スイング面の傾き角度。0°は地面と平行、大きいほど縦振り。良し悪しを示す数字ではない。",
        "term_wrc": "**wRC+（加重得点創出力）** — 球場・リーグ補正済みの打撃貢献指標。100 = リーグ平均。120 = 平均より20%優秀。",
        "term_era": "**ERA（防御率）** — 9イニングあたりの自責点。低いほど優秀。",
        "term_fip": "**FIP（守備無関係防御率）** — 三振・四球・本塁打のみで算出するERA類似指標。守備の影響を排除して投手の実力を測る。低いほど優秀。",
        "term_k9": "**K/9（奪三振率）** — 9イニングあたりの奪三振数。高いほど優秀。",
        "term_bb9": "**BB/9（与四球率）** — 9イニングあたりの与四球数。低いほど制球力が高い。",
        # Color legends
        "color_vs_avg": "🔴 赤 = リーグ平均以上  ·  🔵 青 = リーグ平均未満",
        "color_top3": "🔴 赤 = 上位3カ国  ·  🔵 青 = それ以外",
        "color_top5": "🔴 赤 = 上位5チーム  ·  🔵 青 = それ以外",
        "color_vs_lineup": "🔴 赤 = ラインナップ平均以上  ·  🔵 青 = 平均未満",
        # Graph captions
        "cap_ideal_aa": "💡 理想AA%（Ideal AA%）: アタックアングルが5〜20°（強い打球・フライが生まれやすい理想範囲）に入るスイングの割合",
        "cap_radar_note": "💡 レーダーチャートは全選手で正規化済み — 外側ほど値が大きい（アタックアングルとスイング傾斜は大きいほど良いわけではない）。バットスピード: スイングの力強さ。アタックアングル: インパクト時の上向き角度。理想AA%: 5〜20°（最適範囲）に入る割合。スイング傾斜: スイング面の傾き角度。",
        "cap_bar_note": "💡 オレンジ点線 = リーグ平均。バットスピード（mph）: 高いほどパワー大。アタックアングル（°）: 5〜20°が最適。理想AA%: 高いほど安定。スイング傾斜（°）: 大きいほど縦振り。",
        "cap_wbc_overall": "💡 総合スコア = 打撃スコア + 投球スコアの平均（各0〜100、MLB所属選手のみ）。打撃スコアは選手タイプの設定に関係なく常に打者データを使用。⚠️ MLB在籍選手が少ない国はスコアの信頼性が低く、暫定値として参考程度に。",
        "cap_wbc_scatter": "💡 打撃スコア: バットスピード + 理想AA%を正規化。投球スコア: ERA + FIP + K/9 + BB/9を正規化（各0〜100）",
        "cap_composite": "💡 複合打撃スコア: バットスピード + 理想AA%を組み合わせて0〜100に正規化",
        # Tab names
        "tab1_name": "🏆 リーダーボード",
        "tab2_name": "👤 選手比較",
        "tab3_name": "🌍 WBC国別戦力",
        "tab4_name": "⚾ チームラインナップ",
        "tab5_name": "📅 月次トレンド",
        # Graph text
        "graph_strength_score": "戦力スコア（0〜100）",
        "graph_wbc_overall_title": "WBC 2026 — 総合戦力スコア（{year}年 MLBデータ）",
        "graph_batting_score": "打撃スコア",
        "graph_pitching_score": "投球スコア",
        "graph_batting_vs_pitching": "打撃 vs 投球 バランス",
        "graph_top6_radar": "上位6カ国 — 打撃レーダーチャート",
        "graph_lineup_title": "{team} ラインナップ — バットトラッキング指標",
        "graph_avg_bat_speed": "平均バットスピード（mph）",
        "graph_attack_angle": "アタックアングル（°）",
        "graph_ideal_aa": "理想AA%",
        "graph_swing_tilt": "スイング傾斜（°）",
        "graph_all_teams_metric": "全チーム — Top-9 {metric}（{year}年）",
        "graph_composite_score": "複合打撃スコア（0〜100）",
        "graph_all_teams_strength": "全チーム — 総合打撃スコア（{year}年）",
        "graph_team_overall": "全チーム — 総合スコア（打撃＋投球）（{year}年）",
        "graph_team_bp_scatter": "チーム別 打撃 vs 投球 バランス",
        "team_bat_table": "📋 チーム別打撃詳細",
        "team_pitch_table": "📋 チーム別投球詳細",
        "filter_radar_countries": "レーダーに表示する国を選択（最大8）",
        "filter_radar_teams": "レーダーに表示するチームを選択（最大8）",
        "radar_bat_title": "打撃レーダーチャート",
        "radar_pit_title": "投球レーダーチャート（ERA / FIP / K9 / BB9）",
        "graph_monthly_ylabel": "平均バットスピード（mph）",
        "graph_monthly_title": "月次バットスピード — {year}年",
        # Pitcher mode
        "pitcher_leaderboard_note": "💡 **投手モード**: ERA / FIP / K/9 / BB/9 を表示（20投球回以上 — 先発・リリーバー含む）。ERA・FIP・BB/9 は低いほど優秀。MLB公式規定投球回は162IP（先発のみ対象）。",
        "pitcher_compare_note": "💡 レーダーは正規化済み（外側 = 常に優秀）。ERA・FIP・BB/9 は反転（低い = 外側）。",
        "tab5_pitcher_note": "📅 月次トレンドは **バットトラッキングデータ**（打者モード）専用です。月次推移を見るには **打者（Batter）** に切り替えてください。",
        "color_pitcher_lower": "🔴 赤 = リーグ平均より優秀（低い）  ·  🔵 青 = 平均より劣る",
        "color_pitcher_higher": "🔴 赤 = リーグ平均より優秀（高い）  ·  🔵 青 = 平均より劣る",
        "radar_title_pitcher": "投手比較（リーグ全体で正規化）",
        # App guide
        "guide_title": "ℹ️ このアプリについて / 使い方  ← クリックで折りたたむ",
        "guide_content": """\
**MLB Bat Tracking Dashboard** は、Hawk-Eyeセンサーで計測したスイング指標（2024年〜）を可視化するダッシュボードです。\
データは [savant-extras](https://github.com/yasumorishima/savant-extras) 経由で Baseball Savant から取得しています。

**🚀 使い方**
1. サイドバーで **シーズン**・**選手タイプ**（打者 / 投手）・フィルタを設定
2. **データ読み込み** ボタンをクリック（約5秒で読み込み完了）
3. タブを切り替えて分析・比較

**📊 タブ一覧**
| タブ | 内容 |
|---|---|
| 🏆 Leaderboard | 任意の指標でTop-Nランキングを棒グラフ表示 |
| 👤 Player Comparison | 最大6選手をレーダーチャート・棒グラフで比較 |
| 🌍 WBC Country Strength | WBC 2026全20カ国の打撃・投球スコアを比較 |
| ⚾ Team Lineup Builder | 9人のラインナップを組んでバット指標を比較 |
| 📅 Monthly Trend | 選手ごとの月別バットスピード推移を表示 |
""",
    },
}



# ── Helpers ──────────────────────────────────────────────────────────────────
def pitching_table(stats: pd.DataFrame) -> pd.DataFrame:
    """Pitchers with IP >= 20 from mlb_stats.pitching(), with a "Last, First" name for WBC rosters."""
    df = stats
    df = df[df["IP"] >= 20].reset_index(drop=True)
    df["name_lf"] = df["Name"].apply(
        lambda n: f"{n.split()[-1]}, {' '.join(n.split()[:-1])}"
    )
    return df


def team_roster(bt: pd.DataFrame, hitting: pd.DataFrame) -> pd.DataFrame:
    """Bat-tracking batters joined by MLBAM id to their team and wRC+ (PA >= 10)."""
    bt = bt.copy()
    bt["name_normal"] = bt["name"].apply(normalize_name)
    bs = hitting[hitting["PA"] >= 10][["id", "Name", "Team", "wRC+"]]
    merged = bt.merge(bs, on="id", how="inner")
    merged = merged[merged["Team"] != "—"]
    return merged


def normalize_name(last_first: str) -> str:
    if ", " in last_first:
        parts = last_first.split(", ", 1)
        return f"{parts[1]} {parts[0]}"
    return last_first


def name_key(name: str) -> str:
    """Spelling-independent key of a player name ("Last, First" or "First Last"): no accents,
    dots, apostrophes or Jr./II, tokens sorted. The WBC rosters, Savant and the Stats API spell the
    same player differently (Tatis Jr. / Tatis, Sánchez / Sanchez, De Jesus)."""
    n = unicodedata.normalize("NFKD", name).encode("ascii", "ignore").decode().lower()
    tokens = re.split(r"[\s,\-]+", n.replace(".", "").replace("'", ""))
    return " ".join(sorted(x for x in tokens if x and x not in {"jr", "sr", "ii", "iii"}))


# Same name as a WBC player, another person: the Panama roster's Logan Allen is 671106 (Stats API,
# sportId 51, 2026), not 663531.
WBC_NAMESAKES = {663531}


def on_roster(df: pd.DataFrame, roster: list[str], col: str = "name") -> pd.Series:
    """Mask of the rows whose player is on a WBC roster."""
    keys = {name_key(n) for n in roster}
    return df[col].map(lambda n: name_key(n) in keys) & ~df["id"].isin(WBC_NAMESAKES)


def compute_batting_score(df_players: pd.DataFrame, df_all: pd.DataFrame) -> float:
    scores = []
    # attack_angle is not scored: the good range is 5-20 deg (MLB glossary), so "higher = better" is wrong for it
    for col in ["avg_bat_speed", "ideal_attack_angle_rate"]:
        if col not in df_players.columns or df_players[col].isna().all():
            continue
        mn, mx = df_all[col].min(), df_all[col].max()
        if mx == mn:
            continue
        score = (df_players[col].mean() - mn) / (mx - mn) * 100
        scores.append(score)
    return np.mean(scores) if scores else 0.0


def compute_pitching_score(df_players: pd.DataFrame, df_all: pd.DataFrame) -> float:
    scores = []
    for col, invert in [("ERA", True), ("FIP", True), ("K/9", False), ("BB/9", True)]:
        if col not in df_players.columns or df_players[col].isna().all():
            continue
        mn, mx = df_all[col].min(), df_all[col].max()
        if mx == mn:
            continue
        raw = (df_players[col].mean() - mn) / (mx - mn)
        score = (1 - raw) * 100 if invert else raw * 100
        scores.append(score)
    return np.mean(scores) if scores else 0.0
