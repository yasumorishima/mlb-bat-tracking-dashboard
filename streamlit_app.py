"""
MLB Bat Tracking Dashboard — powered by savant-extras
"""

import streamlit as st
import pandas as pd
import matplotlib.pyplot as plt
import numpy as np
import matplotlib_fontja  # noqa: F401  — enables Japanese fonts in matplotlib (Python 3.12+ compatible)
import mlb_stats

from savant_extras import bat_tracking, bat_tracking_monthly
from wbc_rosters import WBC_ROSTERS
from mlb_lineups_2025 import MLB_LINEUPS_2025

st.set_page_config(
    page_title="MLB Bat Tracking Dashboard",
    page_icon="⚾",
    layout="wide",
    initial_sidebar_state="collapsed",
)

st.markdown("""
<style>
@media (max-width: 768px) {
    .block-container { padding: 1rem 0.5rem !important; }
    [data-testid="column"] { min-width: 45% !important; flex: 1 1 45% !important; }
    [data-testid="stHorizontalBlock"] { flex-wrap: wrap !important; }
}
</style>
""", unsafe_allow_html=True)

from bat_core import (  # constants, translations and score functions shared with the static site
    AVG_COLOR, BATTING_METRICS, BLUE, PALETTE, PITCHING_METRICS, RED, T,
    compute_batting_score, compute_pitching_score, normalize_name, pitching_table, team_label,
    team_roster,
)

# ── Helpers ──────────────────────────────────────────────────────────────────
@st.cache_data(show_spinner=False)
def load_bat_data(year: int, player_type: str) -> pd.DataFrame:
    df = bat_tracking(f"{year}-03-01", f"{year}-11-01",
                      player_type=player_type, min_swings=50)
    return df


# Team, wRC+ and pitching stats come from the MLB Stats API (mlb_stats.py). These raise on a
# network/API error; the caller shows the error instead of an empty table.
@st.cache_data(show_spinner=False, ttl=6 * 3600)
def load_hitting_stats(year: int) -> pd.DataFrame:
    return mlb_stats.hitting(year)


@st.cache_data(show_spinner=False, ttl=6 * 3600)
def load_pitching_stats(year: int) -> pd.DataFrame:
    return mlb_stats.pitching(year)


def load_team_lookup(year: int) -> dict[int, str]:
    """MLBAM id -> team abbreviation (team at the end of the season)."""
    combined = pd.concat([load_hitting_stats(year)[["id", "Team"]],
                          load_pitching_stats(year)[["id", "Team"]]]).drop_duplicates("id")
    return dict(zip(combined["id"], combined["Team"]))


def load_pitching_data(year: int) -> pd.DataFrame:
    return pitching_table(load_pitching_stats(year))


# ── Sidebar ──────────────────────────────────────────────────────────────────
with st.sidebar:
    _col_lang, _col_theme = st.columns([3, 1])
    with _col_lang:
        _lang_sel = st.radio(
            "Language / 言語",
            ["🇺🇸 English", "🇯🇵 日本語"],
            horizontal=True,
            label_visibility="collapsed",
        )
    with _col_theme:
        dark_mode = st.toggle("🌙", key="dark_mode_toggle")
    lang = "ja" if "日本語" in _lang_sel else "en"
    t = T[lang]

    st.title(t["sidebar_title"])
    st.caption("Powered by [savant-extras](https://github.com/yasumorishima/savant-extras)")
    st.divider()

    year = st.selectbox(t["season"], [2026, 2025, 2024])
    player_type = st.selectbox(t["player_type"], ["batter", "pitcher"])
    load_btn = st.button(t["load_btn"], type="primary", use_container_width=True)
    if st.button(t["reset_btn"], use_container_width=True):
        st.session_state.clear()
        st.rerun()
    st.caption(t["data_caption"])

    st.divider()

    side_options = [t["hand_all"], "R", "L"]
    side_filter = st.selectbox(t["handedness"], side_options)

    wbc_options = [t["wbc_all"]] + list(WBC_ROSTERS.keys())
    wbc_filter = st.selectbox(t["wbc_label"], wbc_options)

    team_placeholder = st.empty()


# ── Theme CSS injection ───────────────────────────────────────────────────────
if dark_mode:
    st.markdown("""
<style>
.stApp { background-color: #0e1117 !important; }
.stApp p, .stApp span, .stApp li,
.stApp h1, .stApp h2, .stApp h3, .stApp h4,
.stApp label, .stApp div, .stMarkdown,
[data-testid="stText"], [data-testid="stMarkdownContainer"] { color: #e0e0e0 !important; }
section[data-testid="stSidebar"] { background-color: #1a1d24 !important; }
section[data-testid="stSidebar"] * { color: #e0e0e0 !important; }
[data-testid="stAlert"] { background-color: #1e2130 !important; }
[data-testid="stAlert"] * { color: #e0e0e0 !important; }
[data-testid="stExpander"] { background-color: #1e2130 !important; }
[data-testid="stExpander"] * { color: #e0e0e0 !important; }
.stTabs [data-baseweb="tab-list"] { background-color: #1a1d24 !important; }
.stTabs [data-baseweb="tab"] { color: #e0e0e0 !important; }
.stTabs [data-baseweb="tab-panel"] { background-color: #0e1117 !important; }
div[data-testid="stMetric"] { background-color: #1e2130 !important; border-radius: 8px; padding: 8px; }
div[data-testid="stMetric"] * { color: #e0e0e0 !important; }
div[data-baseweb="select"] > div { background-color: #1e2130 !important; color: #e0e0e0 !important; }
div[data-baseweb="select"] input { color: #e0e0e0 !important; caret-color: #e0e0e0 !important; }
div[data-baseweb="select"] [data-baseweb="tag"] { background-color: #2a2d3e !important; color: #e0e0e0 !important; }
div[data-baseweb="popover"] li { background-color: #1e2130 !important; color: #e0e0e0 !important; }
div[data-baseweb="popover"] li:hover { background-color: #2a2d3e !important; }
.stButton button { background-color: #1e2130 !important; color: #e0e0e0 !important; border: 1px solid #444 !important; }
.stButton button:hover { background-color: #2a2d3e !important; border-color: #888 !important; }
.stButton button[kind="primary"] { background-color: #c0392b !important; color: #ffffff !important; border: none !important; }
.stButton button[kind="primary"]:hover { background-color: #e74c3c !important; }
[data-testid="stElementToolbarButtonIcon"] {
    fill: #e0e0e0 !important;
    color: #e0e0e0 !important;
}
[data-testid="stElementToolbarButton"],
button[data-testid="stElementToolbarButton"] {
    background-color: rgba(80,80,80,0.85) !important;
    border-radius: 4px !important;
    opacity: 1 !important;
}
</style>
""", unsafe_allow_html=True)


# ── Load data ────────────────────────────────────────────────────────────────
# Auto-load on first visit; reload when button is clicked
if load_btn or "df_raw" not in st.session_state:
    with st.spinner(t["fetching"]):
        try:
            df_raw = load_bat_data(year, player_type)
            df_raw["name_normal"] = df_raw["name"].apply(normalize_name)
            st.session_state.pop("stats_error", None)
            try:
                team_lookup = load_team_lookup(year)
                df_pitch_loaded = load_pitching_data(year)
            except Exception as e:  # shown above the tabs, never hidden as an empty table
                team_lookup, df_pitch_loaded = {}, pd.DataFrame()
                st.session_state["stats_error"] = f"MLB Stats API: {e}"
            df_raw["team"] = df_raw["id"].map(team_lookup).fillna("—")
            st.session_state["df_raw"] = df_raw
            st.session_state["df_pitch"] = df_pitch_loaded
            st.session_state["year"] = year
            # Always store batter data for WBC/Team tabs (independent of player_type)
            df_batter = load_bat_data(year, "batter")  # cache hit if player_type=="batter"
            df_batter["name_normal"] = df_batter["name"].apply(normalize_name)
            df_batter["team"] = df_batter["id"].map(team_lookup).fillna("—")
            st.session_state["df_batter"] = df_batter
            st.sidebar.success(f"✅ " + t["loaded"].format(n=len(df_raw)))
        except Exception as e:
            st.sidebar.error(f"Error: {e}")


# ── Apply filters ────────────────────────────────────────────────────────────
if "df_raw" in st.session_state:
    df_raw = st.session_state["df_raw"]
    df_pitch = st.session_state.get("df_pitch", pd.DataFrame())
    df_batter = st.session_state.get("df_batter", df_raw)  # batter-only for WBC/Team
    teams = sorted([t_ for t_ in df_batter["team"].unique() if t_ != "—"])
    with team_placeholder:
        team_filter = st.selectbox(
            t["team_label"],
            [t["team_all"]] + teams,
            key="team_sel",
        )

    df = df_raw.copy()
    if side_filter != t["hand_all"]:
        df = df[df["side"] == side_filter]
    if wbc_filter != t["wbc_all"]:
        df = df[df["name"].isin(WBC_ROSTERS[wbc_filter])]
    if st.session_state.get("team_sel", t["team_all"]) != t["team_all"]:
        df = df[df["team"] == st.session_state["team_sel"]]
    player_count = len(df)
else:
    df = None
    df_raw = None
    df_batter = None
    player_count = 0
    df_pitch = pd.DataFrame()

if df is not None:
    badges = []
    if side_filter != t["hand_all"]:
        badges.append(f"✋ {side_filter}")
    if wbc_filter != t["wbc_all"]:
        badges.append(f"🌍 {wbc_filter}")
    if st.session_state.get("team_sel", t["team_all"]) != t["team_all"]:
        badges.append(f"🏟️ {st.session_state['team_sel']}")
    if badges:
        st.info(f"{t['filter_label']} {' · '.join(badges)} — **{player_count} {t['players']}**")


# ── Welcome cards (shown only before data is loaded) ─────────────────────────
def _welcome_card(col, title_key: str, desc_key: str, color: str = "#1f4e79") -> None:
    col.markdown(
        f"""<div style="border:1px solid {color}; border-radius:10px; padding:14px 16px; height:90px;">
  <p style="font-size:1.05rem; font-weight:700; margin:0 0 4px 0;">{t[title_key]}</p>
  <p style="font-size:0.85rem; margin:0; opacity:0.8;">{t[desc_key]}</p>
</div>""",
        unsafe_allow_html=True,
    )

if df is None:
    st.markdown(t["welcome_title"])
    c1, c2, c3 = st.columns(3)
    _welcome_card(c1, "card_tab1_title", "card_tab1_desc")
    _welcome_card(c2, "card_tab2_title", "card_tab2_desc")
    _welcome_card(c3, "card_tab3_title", "card_tab3_desc")
    st.write("")
    c1b, c2b, _ = st.columns(3)
    _welcome_card(c1b, "card_tab4_title", "card_tab4_desc")
    _welcome_card(c2b, "card_tab5_title", "card_tab5_desc", color="#27ae60")
    st.caption(t["start_hint"])
    st.divider()

# ── App Guide ────────────────────────────────────────────────────────────────
with st.expander(t["guide_title"], expanded=False):
    st.markdown(t["guide_content"])

if st.session_state.get("stats_error"):
    st.warning(f"{t['no_team_data']} {st.session_state['stats_error']}")

# ── Tabs ─────────────────────────────────────────────────────────────────────
tab1, tab2, tab3, tab4, tab5 = st.tabs([
    t["tab1_name"],
    t["tab2_name"],
    t["tab3_name"],
    t["tab4_name"],
    t["tab5_name"],
])


# ── Tab 1: Leaderboard ───────────────────────────────────────────────────────
with tab1:
    if df is None:
        st.info(t["load_first"])
    elif player_type == "pitcher":
        # ── Pitcher Leaderboard ───────────────────────────────────────────────
        if df_pitch.empty:
            st.warning(t["no_pitch_data"])
        else:
            with st.expander(t["glossary_title"]):
                st.markdown(t["term_era"])
                st.markdown(t["term_fip"])
                st.markdown(t["term_k9"])
                st.markdown(t["term_bb9"])

            st.caption(t["pitcher_leaderboard_note"])

            # Apply team / WBC filters to df_pitch
            dp = df_pitch.copy()
            if st.session_state.get("team_sel", t["team_all"]) != t["team_all"]:
                dp = dp[dp["Team"] == st.session_state["team_sel"]]
            if wbc_filter != t["wbc_all"]:
                dp = dp[dp["name_lf"].isin(WBC_ROSTERS[wbc_filter])]
            if dp.empty:  # e.g. a WBC country without MLB pitchers (was a ValueError on an empty chart)
                st.warning(t["no_players"])
            else:
                p_metric = st.selectbox(
                    t["metric"],
                    list(PITCHING_METRICS.keys()),
                    format_func=lambda x: PITCHING_METRICS[x],
                    index=list(PITCHING_METRICS.keys()).index("BB/9"),
                    key="tab1_p_metric",
                )
                lower_is_better = {"ERA": True, "FIP": True, "K/9": False, "BB/9": True}
                lib = lower_is_better[p_metric]

                n_max_p = min(50, len(dp))
                top_n_p = st.slider(t["top_n"], 5, n_max_p, min(20, n_max_p), step=5,
                                    key="tab1_p_topn") if n_max_p >= 5 else n_max_p

                top_p = dp.nsmallest(top_n_p, p_metric) if lib else dp.nlargest(top_n_p, p_metric)
                top_p = top_p.sort_values(p_metric, ascending=not lib)
                league_avg_p = df_pitch[p_metric].mean()

                fig, ax = plt.subplots(figsize=(9, top_n_p * 0.40 + 1.2))
                colors_p = [RED if (v <= league_avg_p if lib else v >= league_avg_p) else BLUE
                            for v in top_p[p_metric]]
                bars_p = ax.barh(top_p["Name"], top_p[p_metric], color=colors_p)
                ax.bar_label(bars_p, fmt="%.2f", padding=4, fontsize=8)
                ax.axvline(league_avg_p, color=AVG_COLOR, linestyle="--", linewidth=2.0,
                           label=f"{t['league_avg']}: {league_avg_p:.2f}")
                ax.set_title(f"Top {top_n_p} — {PITCHING_METRICS[p_metric]} ({year})",
                             fontsize=13, fontweight="bold")
                ax.legend(fontsize=9)
                ax.grid(axis="x", alpha=0.3)
                p_vals = top_p[p_metric].values
                p_pad = (p_vals.max() - p_vals.min()) * 0.15 + 0.1
                ax.set_xlim(left=p_vals.min() - p_pad * 0.3, right=p_vals.max() + p_pad)
                fig.tight_layout()
                st.pyplot(fig, use_container_width=True)
                plt.close(fig)
                st.caption(t["color_pitcher_lower"] if lib else t["color_pitcher_higher"])

                c1, c2, c3, c4 = st.columns(4)
                c1.metric(t["filtered"], len(dp))
                c2.metric(t["league_avg"], f"{league_avg_p:.2f}")
                best_row = top_p.iloc[-1]  # last row = top of chart = best
                c3.metric("#1", best_row["Name"], f"{best_row[p_metric]:.2f}")
                c4.metric(t["filter_avg"], f"{dp[p_metric].mean():.2f}")

    elif df.empty:
        st.warning(t["no_players"])
    else:
        # ── Batter Leaderboard ────────────────────────────────────────────────
        with st.expander(t["glossary_title"]):
            st.markdown(t["term_bat_speed"])
            st.markdown(t["term_attack_angle"])
            st.markdown(t["term_ideal_aa"])
            st.markdown(t["term_swing_tilt"])

        col_left, col_right = st.columns([3, 1])
        with col_left:
            metric = st.selectbox(
                t["metric"],
                list(BATTING_METRICS.keys()),
                format_func=lambda x: BATTING_METRICS[x],
            )
        with col_right:
            n_max = min(50, len(df))
        top_n = st.slider(t["top_n"], 5, n_max, min(20, n_max), step=5) if n_max >= 5 else n_max

        top = df.nlargest(top_n, metric).sort_values(metric)
        league_avg = df_raw[metric].mean()

        fig, ax = plt.subplots(figsize=(9, top_n * 0.40 + 1.2))
        colors = [RED if v >= league_avg else BLUE for v in top[metric]]
        bars = ax.barh(top["name"], top[metric], color=colors)
        ax.bar_label(bars, fmt="%.1f", padding=4, fontsize=8)
        ax.axvline(league_avg, color=AVG_COLOR, linestyle="--", linewidth=2.0,
                   label=f"{t['league_avg']}: {league_avg:.1f}")
        title = f"Top {top_n} — {BATTING_METRICS[metric]} ({year})"
        if wbc_filter != t["wbc_all"]:
            title += f"  [{wbc_filter.split(' ', 1)[-1]}]"
        ax.set_title(title, fontsize=13, fontweight="bold")
        ax.legend(fontsize=9)
        ax.grid(axis="x", alpha=0.3)
        vals = top[metric].values
        pad = (vals.max() - vals.min()) * 0.15 + 0.5
        ax.set_xlim(left=vals.min() - pad * 0.3, right=vals.max() + pad)
        fig.tight_layout()
        st.pyplot(fig, use_container_width=True)
        plt.close(fig)
        st.caption(t["color_vs_avg"])
        if metric == "ideal_attack_angle_rate":
            st.caption(t["cap_ideal_aa"])

        c1, c2, c3, c4 = st.columns(4)
        c1.metric(t["filtered"], player_count)
        c2.metric(t["league_avg"], f"{league_avg:.2f}")
        c3.metric("#1", top.iloc[-1]["name"], f"{top.iloc[-1][metric]:.2f}")
        c4.metric(t["filter_avg"], f"{df[metric].mean():.2f}")


# ── Tab 2: Player Comparison ─────────────────────────────────────────────────
with tab2:
    if df is None:
        st.info(t["load_first"])
    elif player_type == "pitcher":
        # ── Pitcher Comparison ────────────────────────────────────────────────
        if df_pitch.empty:
            st.warning(t["no_pitch_data"])
        else:
            with st.expander(t["glossary_title"]):
                st.markdown(t["term_era"])
                st.markdown(t["term_fip"])
                st.markdown(t["term_k9"])
                st.markdown(t["term_bb9"])

            p_metrics = list(PITCHING_METRICS.keys())   # ["ERA","FIP","K/9","BB/9"]
            p_labels = list(PITCHING_METRICS.values())
            p_invert = [True, True, False, True]        # lower=better → invert for radar

            pitcher_list = sorted(df_pitch["Name"].tolist())
            sel_p = st.multiselect(
                t["select_players"],
                options=pitcher_list,
                default=[],
                max_selections=6,
                placeholder=t["search_placeholder"],
                key="tab2_p_sel",
            )
            if not sel_p:
                st.warning(t["select_one"])
            else:
                sub_p = df_pitch[df_pitch["Name"].isin(sel_p)].set_index("Name")
                norm_p = {m: (df_pitch[m].max() - df_pitch[m].min()) or 1 for m in p_metrics}

                N_p = len(p_metrics)
                angles_p = np.linspace(0, 2 * np.pi, N_p, endpoint=False).tolist() + [0]
                fig, ax = plt.subplots(figsize=(6, 6), subplot_kw=dict(polar=True))

                for i, name in enumerate(sel_p):
                    if name not in sub_p.index:
                        continue
                    radar_vals = []
                    for m, inv in zip(p_metrics, p_invert):
                        normalized = (sub_p.loc[name, m] - df_pitch[m].min()) / norm_p[m]
                        radar_vals.append(1 - normalized if inv else normalized)
                    radar_vals += radar_vals[:1]
                    ax.plot(angles_p, radar_vals, color=PALETTE[i], linewidth=2, label=name)
                    ax.fill(angles_p, radar_vals, color=PALETTE[i], alpha=0.08)

                ax.set_xticks(angles_p[:-1])
                ax.set_xticklabels([lb.split(" ")[0] for lb in p_labels], fontsize=11)
                ax.set_yticklabels([])
                ax.set_title(t["radar_title_pitcher"], fontsize=12, fontweight="bold", pad=20)
                ax.legend(loc="upper right", bbox_to_anchor=(1.35, 1.15), fontsize=9)
                st.pyplot(fig, use_container_width=True)
                plt.close(fig)
                st.caption(t["pitcher_compare_note"])

                fig2, axes2 = plt.subplots(1, N_p, figsize=(min(4 * N_p, 12), 4.5))
                for ax2, m, label in zip(axes2, p_metrics, p_labels):
                    vals2 = [sub_p.loc[n, m] if n in sub_p.index else np.nan for n in sel_p]
                    bars2 = ax2.bar(range(len(sel_p)), vals2, color=PALETTE[:len(sel_p)])
                    ax2.bar_label(bars2, fmt="%.2f", padding=2, fontsize=8)
                    ax2.set_xticks(range(len(sel_p)))
                    ax2.set_xticklabels([n.split(" ")[-1] for n in sel_p],
                                        rotation=30, ha="right", fontsize=9)
                    ax2.set_title(label, fontsize=10, fontweight="bold")
                    avg_p = df_pitch[m].mean()
                    ax2.axhline(avg_p, color=AVG_COLOR, linestyle="--", linewidth=2.0,
                                label=f"avg {avg_p:.2f}")
                    ax2.legend(fontsize=7)
                    ax2.grid(axis="y", alpha=0.3)
                    valid2 = [v for v in vals2 if not np.isnan(v)]
                    if valid2:
                        v_pad2 = (max(valid2) - min(valid2)) * 0.2 + 0.1
                        ax2.set_ylim(bottom=min(valid2) - v_pad2 * 0.3,
                                     top=max(valid2) + v_pad2)
                fig2.suptitle(f"Metric Comparison  ({t['bar_subtitle']})", fontsize=11)
                fig2.tight_layout()
                st.pyplot(fig2, use_container_width=True)
                plt.close(fig2)
                st.caption(t["cap_bar_note"])

    elif df.empty:
        st.warning(t["no_players"])
    else:
        # ── Batter Comparison ─────────────────────────────────────────────────
        with st.expander(t["glossary_title"]):
            st.markdown(t["term_bat_speed"])
            st.markdown(t["term_attack_angle"])
            st.markdown(t["term_ideal_aa"])
            st.markdown(t["term_swing_tilt"])

        player_list = sorted(df["name"].tolist())
        selected = st.multiselect(
            t["select_players"],
            options=player_list,
            default=[],
            max_selections=6,
            placeholder=t["search_placeholder"],
        )
        if not selected:
            st.warning(t["select_one"])
        else:
            metrics = list(BATTING_METRICS.keys())
            labels = list(BATTING_METRICS.values())
            sub = df[df["name"].isin(selected)].set_index("name")

            N = len(metrics)
            angles = np.linspace(0, 2 * np.pi, N, endpoint=False).tolist() + [0]
            fig, ax = plt.subplots(figsize=(6, 6), subplot_kw=dict(polar=True))
            norm = {m: (df_raw[m].max() - df_raw[m].min()) or 1 for m in metrics}

            for i, name in enumerate(selected):
                if name not in sub.index:
                    continue
                vals = [(sub.loc[name, m] - df_raw[m].min()) / norm[m] for m in metrics]
                vals += vals[:1]
                ax.plot(angles, vals, color=PALETTE[i], linewidth=2, label=name)
                ax.fill(angles, vals, color=PALETTE[i], alpha=0.08)

            ax.set_xticks(angles[:-1])
            ax.set_xticklabels([l.split(" ")[0] for l in labels], fontsize=11)
            ax.set_yticklabels([])
            ax.set_title(t["radar_title"], fontsize=12, fontweight="bold", pad=20)
            ax.legend(loc="upper right", bbox_to_anchor=(1.35, 1.15), fontsize=9)
            st.pyplot(fig, use_container_width=True)
            plt.close(fig)
            st.caption(t["cap_radar_note"])

            fig2, axes = plt.subplots(1, N, figsize=(min(4 * N, 12), 4.5))
            for ax2, m, label in zip(axes, metrics, labels):
                vals = [sub.loc[n, m] if n in sub.index else np.nan for n in selected]
                bars2 = ax2.bar(range(len(selected)), vals, color=PALETTE[:len(selected)])
                ax2.bar_label(bars2, fmt="%.1f", padding=2, fontsize=8)
                ax2.set_xticks(range(len(selected)))
                ax2.set_xticklabels([n.split(",")[0] for n in selected],
                                    rotation=30, ha="right", fontsize=9)
                ax2.set_title(label, fontsize=10, fontweight="bold")
                avg_val = df_raw[m].mean()
                ax2.axhline(avg_val, color=AVG_COLOR, linestyle="--", linewidth=2.0,
                            label=f"avg {avg_val:.1f}")
                ax2.legend(fontsize=7)
                ax2.grid(axis="y", alpha=0.3)
                valid_vals = [v for v in vals if not np.isnan(v)]
                if valid_vals:
                    v_pad = (max(valid_vals) - min(valid_vals)) * 0.2 + 0.5
                    ax2.set_ylim(bottom=min(valid_vals) - v_pad * 0.3,
                                 top=max(valid_vals) + v_pad)
            fig2.suptitle(f"Metric Comparison  ({t['bar_subtitle']})", fontsize=11)
            fig2.tight_layout()
            st.pyplot(fig2, use_container_width=True)
            plt.close(fig2)
            st.caption(t["cap_bar_note"])


# ── Tab 3: WBC Country Strength ──────────────────────────────────────────────
with tab3:
    if df_batter is None:
        st.info(t["load_first"])
    else:
        st.subheader(t["wbc_subheader"])
        st.caption(t["wbc_caption"])

        with st.expander(t["glossary_title"]):
            st.markdown("**Batting metrics**" if lang == "en" else "**打撃指標**")
            st.markdown(t["term_bat_speed"])
            st.markdown(t["term_attack_angle"])
            st.markdown(t["term_ideal_aa"])
            st.markdown("**Pitching metrics**" if lang == "en" else "**投球指標**")
            st.markdown(t["term_era"])
            st.markdown(t["term_fip"])
            st.markdown(t["term_k9"])
            st.markdown(t["term_bb9"])

        mode = st.radio(t["mode"], [t["auto_mode"], t["manual_mode"]], horizontal=True)

        country_batting: dict[str, pd.DataFrame] = {}
        country_pitching: dict[str, pd.DataFrame] = {}

        for country, roster in WBC_ROSTERS.items():
            bat = df_batter[df_batter["name"].isin(roster)]
            country_batting[country] = bat
            if not df_pitch.empty:
                pit = df_pitch[df_pitch["name_lf"].isin(roster)]
                country_pitching[country] = pit

        if mode == t["manual_mode"]:
            st.markdown("---")
            sel_country = st.selectbox(
                t["select_country"],
                [c for c in WBC_ROSTERS if not country_batting[c].empty],
            )
            available = sorted(country_batting[sel_country]["name"].tolist())
            lineup = st.multiselect(
                t["choose_batters"].format(country=sel_country),
                options=available,
                default=available[:min(9, len(available))],
                max_selections=9,
                key="lineup_sel",
            )
            if lineup:
                sub_bat = country_batting[sel_country][
                    country_batting[sel_country]["name"].isin(lineup)
                ]
                country_batting[sel_country] = sub_bat
                st.success(t["batters_selected"].format(country=sel_country, n=len(lineup)))

        rows = []
        for country in WBC_ROSTERS:
            bat = country_batting.get(country, pd.DataFrame())
            pit = country_pitching.get(country, pd.DataFrame())
            b_score = compute_batting_score(bat, df_batter) if not bat.empty else None
            p_score = compute_pitching_score(pit, df_pitch) if not pit.empty and not df_pitch.empty else None
            bat_speed = bat["avg_bat_speed"].mean() if not bat.empty else None
            bat_n = len(bat)
            pit_n = len(pit)
            batter_names = ", ".join(bat["name"].apply(normalize_name).tolist()) if not bat.empty else "—"
            rows.append({
                "country": country,
                "batting_score": b_score,
                "pitching_score": p_score,
                "avg_bat_speed": bat_speed,
                "n_batters": bat_n,
                "n_pitchers": pit_n,
                "batter_names": batter_names,
            })

        df_scores = pd.DataFrame(rows).dropna(subset=["batting_score"])
        df_scores["overall_score"] = df_scores[["batting_score", "pitching_score"]].mean(axis=1)
        df_scores = df_scores.sort_values("overall_score", ascending=False)
        # Strip flag emoji for matplotlib (emojis are not renderable in standard fonts)
        df_scores["country_label"] = df_scores["country"].str.split(" ", n=1).str[-1]

        with st.expander(t["full_table"], expanded=True):
            display = df_scores[["country", "n_batters", "n_pitchers", "avg_bat_speed",
                                  "batting_score", "pitching_score", "overall_score",
                                  "batter_names"]].copy()
            display.columns = [
                t["col_country"], t["col_batters"], t["col_pitchers"], t["col_bat_speed"],
                t["col_bat_score"], t["col_pit_score"], t["col_overall"],
                t["col_batter_names"],
            ]
            display = display.set_index(t["col_country"])
            st.dataframe(display.style.format({
                t["col_bat_speed"]: "{:.1f}",
                t["col_bat_score"]: "{:.1f}",
                t["col_pit_score"]: lambda x: f"{x:.1f}" if pd.notna(x) else "—",
                t["col_overall"]: "{:.1f}",
            }), use_container_width=True)
            st.caption(t["cap_wbc_overall"])

        df_both = df_scores.dropna(subset=["batting_score", "pitching_score"])
        if not df_both.empty:
            st.markdown(t["batting_pitching"])
            fig2, ax2 = plt.subplots(figsize=(8, 6))
            ax2.scatter(df_both["batting_score"], df_both["pitching_score"],
                        s=120, color=BLUE, alpha=0.8)
            for _, row in df_both.iterrows():
                ax2.annotate(row["country_label"],
                             (row["batting_score"], row["pitching_score"]),
                             fontsize=8, ha="left", va="bottom",
                             xytext=(4, 4), textcoords="offset points")
            ax2.axvline(df_both["batting_score"].mean(), color="gray",
                        linestyle="--", linewidth=1, alpha=0.5)
            ax2.axhline(df_both["pitching_score"].mean(), color="gray",
                        linestyle="--", linewidth=1, alpha=0.5)
            ax2.set_xlabel(t["graph_batting_score"])
            ax2.set_ylabel(t["graph_pitching_score"])
            ax2.set_title(t["graph_batting_vs_pitching"], fontsize=12, fontweight="bold")
            fig2.tight_layout()
            st.pyplot(fig2, use_container_width=True)
            plt.close(fig2)
            st.caption(t["cap_wbc_scatter"])

        # ── Radar section ──
        st.markdown("---")
        radar_options = [c for c in df_scores["country"].tolist()
                         if not country_batting[c].empty]
        top6_default = radar_options[:min(6, len(radar_options))]
        sel_radar = st.multiselect(
            t["filter_radar_countries"],
            options=radar_options,
            default=top6_default,
            max_selections=8,
            key="wbc_radar_sel",
        )
        bat_r_metrics = ["avg_bat_speed", "ideal_attack_angle_rate", "attack_angle"]
        bat_r_labels  = ["Bat Speed", "Ideal AA%", "Attack Angle"]
        pit_r_metrics = ["ERA", "FIP", "K/9", "BB/9"]
        pit_r_labels  = ["ERA", "FIP", "K/9", "BB/9"]
        pit_r_invert  = [True, True, False, True]  # lower=better → invert for radar

        if len(sel_radar) >= 2:
            rc1, rc2 = st.columns(2)

            # Batting radar
            valid_bat = [c for c in sel_radar
                         if all(m in country_batting[c].columns for m in bat_r_metrics)]
            if len(valid_bat) >= 2:
                N = len(bat_r_metrics)
                angles = np.linspace(0, 2 * np.pi, N, endpoint=False).tolist() + [0]
                norm_bat = {m: (df_batter[m].max() - df_batter[m].min()) or 1 for m in bat_r_metrics}
                fig_rb, ax_rb = plt.subplots(figsize=(5, 5), subplot_kw=dict(polar=True))
                for i, country in enumerate(valid_bat):
                    bat = country_batting[country]
                    vals = [(bat[m].mean() - df_batter[m].min()) / norm_bat[m] for m in bat_r_metrics]
                    vals += vals[:1]
                    ax_rb.plot(angles, vals, color=PALETTE[i], linewidth=2,
                               label=country.split(" ", 1)[-1])
                    ax_rb.fill(angles, vals, color=PALETTE[i], alpha=0.07)
                ax_rb.set_xticks(angles[:-1])
                ax_rb.set_xticklabels(bat_r_labels, fontsize=10)
                ax_rb.set_yticklabels([])
                ax_rb.set_title(t["radar_bat_title"], fontsize=12, fontweight="bold", pad=20)
                ax_rb.legend(loc="upper right", bbox_to_anchor=(1.45, 1.15), fontsize=8)
                fig_rb.tight_layout()
                rc1.pyplot(fig_rb)
                plt.close(fig_rb)

            # Pitching radar
            if not df_pitch.empty:
                valid_pit = [c for c in sel_radar if not country_pitching.get(c, pd.DataFrame()).empty]
                if len(valid_pit) >= 2:
                    N = len(pit_r_metrics)
                    angles = np.linspace(0, 2 * np.pi, N, endpoint=False).tolist() + [0]
                    norm_pit = {}
                    for m in pit_r_metrics:
                        mn, mx = df_pitch[m].min(), df_pitch[m].max()
                        norm_pit[m] = (mn, mx, (mx - mn) or 1)
                    fig_rp, ax_rp = plt.subplots(figsize=(5, 5), subplot_kw=dict(polar=True))
                    for i, country in enumerate(valid_pit):
                        pit = country_pitching[country]
                        vals = []
                        for m, inv in zip(pit_r_metrics, pit_r_invert):
                            mn, mx, rng = norm_pit[m]
                            v = (pit[m].mean() - mn) / rng
                            vals.append(1 - v if inv else v)
                        vals += vals[:1]
                        ax_rp.plot(angles, vals, color=PALETTE[i], linewidth=2,
                                   label=country.split(" ", 1)[-1])
                        ax_rp.fill(angles, vals, color=PALETTE[i], alpha=0.07)
                    ax_rp.set_xticks(angles[:-1])
                    ax_rp.set_xticklabels(pit_r_labels, fontsize=10)
                    ax_rp.set_yticklabels([])
                    ax_rp.set_title(t["radar_pit_title"], fontsize=12, fontweight="bold", pad=20)
                    ax_rp.legend(loc="upper right", bbox_to_anchor=(1.45, 1.15), fontsize=8)
                    fig_rp.tight_layout()
                    rc2.pyplot(fig_rp)
                    plt.close(fig_rp)

        with st.expander(t["bat_table"]):
            bat_rows = []
            for country in WBC_ROSTERS:
                bat = country_batting.get(country, pd.DataFrame())
                if bat.empty:
                    continue
                bat_rows.append({
                    t["col_country"]: country,
                    t["col_batters"]: len(bat),
                    t["col_bat_speed"]: bat["avg_bat_speed"].mean(),
                    t["graph_attack_angle"]: bat["attack_angle"].mean(),
                    t["graph_ideal_aa"]: bat["ideal_attack_angle_rate"].mean(),
                    t["graph_swing_tilt"]: bat["swing_tilt"].mean(),
                    t["col_bat_score"]: compute_batting_score(bat, df_batter),
                })
            if bat_rows:
                df_bat_display = pd.DataFrame(bat_rows).sort_values(
                    t["col_bat_score"], ascending=False
                ).set_index(t["col_country"])
                st.dataframe(df_bat_display.style.format("{:.2f}", subset=[
                    t["col_bat_speed"], t["graph_attack_angle"],
                    t["graph_ideal_aa"], t["graph_swing_tilt"], t["col_bat_score"],
                ]), use_container_width=True)

        with st.expander(t["pitch_table"]):
            pit_rows = []
            for country in WBC_ROSTERS:
                pit = country_pitching.get(country, pd.DataFrame())
                if pit.empty:
                    continue
                pit_rows.append({
                    t["col_country"]: country,
                    t["col_pitchers"]: len(pit),
                    t["col_era"]: pit["ERA"].mean(),
                    t["col_fip"]: pit["FIP"].mean(),
                    t["col_k9"]: pit["K/9"].mean(),
                    t["col_bb9"]: pit["BB/9"].mean(),
                    t["col_pit_score"]: compute_pitching_score(pit, df_pitch),
                })
            if pit_rows:
                df_pit_display = pd.DataFrame(pit_rows).sort_values(
                    t["col_pit_score"], ascending=False
                ).set_index(t["col_country"])
                st.dataframe(df_pit_display.style.format({
                    t["col_era"]: "{:.2f}",
                    t["col_fip"]: "{:.2f}",
                    t["col_k9"]: "{:.2f}",
                    t["col_bb9"]: "{:.2f}",
                    t["col_pit_score"]: "{:.1f}",
                }), use_container_width=True)
            else:
                st.info(t["no_pitch_data"])


# ── Tab 4: Team Lineup Builder ───────────────────────────────────────────────
POSITIONS = ["C", "1B", "2B", "SS", "3B", "LF", "CF", "RF", "DH"]
POS_ORDER = ["DH", "1B", "RF", "LF", "CF", "3B", "2B", "SS", "C"]

with tab4:
    if df_batter is None:
        st.info(t["load_first"])
    else:
        st.subheader(t["lineup_subheader"])
        st.caption(t["lineup_caption"])

        with st.expander(t["glossary_title"]):
            st.markdown(t["term_bat_speed"])
            st.markdown(t["term_attack_angle"])
            st.markdown(t["term_ideal_aa"])
            st.markdown(t["term_swing_tilt"])
            st.markdown(t["term_wrc"])

        @st.cache_data(show_spinner=False)
        def build_team_roster(year: int) -> pd.DataFrame:
            return team_roster(load_bat_data(year, "batter"), load_hitting_stats(year))

        try:
            roster_df = build_team_roster(year)
        except Exception as e:
            st.error(f"{t['no_team_data']} (MLB Stats API: {e})")
            roster_df = None
        if roster_df is not None:
            all_teams = sorted(roster_df["Team"].unique().tolist())

            view_mode = st.radio(
                t["view_mode"],
                [t["compare_mode"], t["build_mode"]],
                horizontal=True,
            )

            if view_mode == t["build_mode"]:
                sel_team = st.selectbox(t["select_team"], all_teams)
                team_players = roster_df[roster_df["Team"] == sel_team].sort_values(
                    "wRC+", ascending=False
                )
                player_opts = team_players["name"].tolist()

                if not player_opts:
                    st.warning(t["no_bat_data"])
                else:
                    st.markdown(f"**{t['lineup_header'].format(team=sel_team, n=len(player_opts))}**")
                    st.caption(t["pos_caption"])

                    lineup_selections = {}
                    cols = st.columns(3)
                    hardcoded_lineup = MLB_LINEUPS_2025.get(mlb_stats.LINEUP_KEY.get(sel_team, sel_team), {})
                    for i, pos in enumerate(POSITIONS):
                        hardcoded_name = hardcoded_lineup.get(pos)
                        if hardcoded_name and hardcoded_name in player_opts:
                            default_player = hardcoded_name
                        else:
                            default_idx = POS_ORDER.index(pos) if pos in POS_ORDER else i
                            default_player = (
                                player_opts[default_idx]
                                if default_idx < len(player_opts)
                                else player_opts[0]
                            )
                        with cols[i % 3]:
                            lineup_selections[pos] = st.selectbox(
                                f"**{pos}**",
                                options=player_opts,
                                index=player_opts.index(default_player),
                                key=f"lineup_{pos}",
                            )

                    lineup_names = list(lineup_selections.values())
                    lineup_data = team_players[team_players["name"].isin(lineup_names)]
                    lineup_data = lineup_data.drop_duplicates("name")

                    st.markdown("---")
                    metrics_show = ["avg_bat_speed", "attack_angle",
                                    "ideal_attack_angle_rate", "swing_tilt"]
                    labels_show = ["Bat Speed", "Attack Angle", "Ideal AA%", "Swing Tilt"]

                    c1, c2, c3, c4 = st.columns(4)
                    for col, m, label in zip([c1, c2, c3, c4], metrics_show, labels_show):
                        lineup_val = lineup_data[m].mean() if m in lineup_data else 0
                        league_val = roster_df[m].mean() if m in roster_df else 0
                        delta = lineup_val - league_val
                        col.metric(label, f"{lineup_val:.2f}",
                                   t["vs_league"].format(delta=delta))

                    fig, axes = plt.subplots(1, 4, figsize=(12, 5))
                    for ax_i, (m, label) in enumerate(zip(metrics_show, labels_show)):
                        ax = axes[ax_i]
                        sorted_ld = lineup_data.sort_values(m, ascending=True)
                        avg_val = roster_df[m].mean()
                        colors = [RED if v >= avg_val else BLUE for v in sorted_ld[m]]
                        bars = ax.barh(sorted_ld["name"], sorted_ld[m], color=colors)
                        ax.bar_label(bars, fmt="%.1f", padding=3, fontsize=8)
                        ax.axvline(avg_val, color=AVG_COLOR, linestyle="--",
                                   linewidth=2.0, label=f"{t['league_avg']} {avg_val:.1f}")
                        ax.set_title(label, fontsize=10, fontweight="bold")
                        ax.legend(fontsize=7)
                        ax.grid(axis="x", alpha=0.3)
                        vals = sorted_ld[m].values
                        pad = (vals.max() - vals.min()) * 0.15 + 0.5
                        ax.set_xlim(left=vals.min() - pad * 0.3, right=vals.max() + pad)
                    fig.suptitle(t["graph_lineup_title"].format(team=sel_team), fontsize=12,
                                 fontweight="bold")
                    fig.tight_layout()
                    st.pyplot(fig, use_container_width=True)
                    plt.close(fig)
                    st.caption(t["color_vs_lineup"])

            else:
                st.caption(t["compare_caption"])
                metric_cmp = st.selectbox(
                    t["cmp_metric"],
                    ["avg_bat_speed", "attack_angle", "ideal_attack_angle_rate", "swing_tilt"],
                    format_func=lambda x: {
                        "avg_bat_speed": "Avg Bat Speed (mph)",
                        "attack_angle": "Attack Angle (°)",
                        "ideal_attack_angle_rate": "Ideal AA%",
                        "swing_tilt": "Swing Tilt (°)",
                    }.get(x, x),
                    key="team_cmp_metric",
                )

                team_scores = []
                for team in all_teams:
                    tp = roster_df[roster_df["Team"] == team].sort_values(
                        "wRC+", ascending=False
                    ).head(9)
                    if len(tp) == 0:
                        continue
                    pit_team = df_pitch[df_pitch["Team"] == team] if not df_pitch.empty else pd.DataFrame()
                    p_score = compute_pitching_score(pit_team, df_pitch) if not pit_team.empty else None
                    b_score = compute_batting_score(tp, roster_df)
                    team_scores.append({
                        "team": team,
                        "value": tp[metric_cmp].mean(),
                        "n": len(tp),
                        "bat_score": b_score,
                        "pit_score": p_score,
                        "overall_score": np.mean([s for s in [b_score, p_score] if s is not None]),
                        "avg_bat_speed": tp["avg_bat_speed"].mean() if "avg_bat_speed" in tp.columns else None,
                        "attack_angle": tp["attack_angle"].mean() if "attack_angle" in tp.columns else None,
                        "ideal_aa": tp["ideal_attack_angle_rate"].mean() if "ideal_attack_angle_rate" in tp.columns else None,
                        "swing_tilt": tp["swing_tilt"].mean() if "swing_tilt" in tp.columns else None,
                        "n_pitchers": len(pit_team),
                        "era": pit_team["ERA"].mean() if not pit_team.empty else None,
                        "fip": pit_team["FIP"].mean() if not pit_team.empty else None,
                        "k9": pit_team["K/9"].mean() if not pit_team.empty else None,
                        "bb9": pit_team["BB/9"].mean() if not pit_team.empty else None,
                    })

                df_team_scores = pd.DataFrame(team_scores).sort_values("value", ascending=True)
                league_avg = roster_df[metric_cmp].mean()

                fig, ax = plt.subplots(figsize=(9, len(df_team_scores) * 0.42 + 1.5))
                colors = [RED if v >= league_avg else BLUE for v in df_team_scores["value"]]
                bars = ax.barh(df_team_scores["team"], df_team_scores["value"], color=colors)
                ax.bar_label(bars, fmt="%.2f", padding=3, fontsize=8)
                ax.axvline(league_avg, color=AVG_COLOR, linestyle="--", linewidth=2.0,
                           label=f"{t['league_avg']}: {league_avg:.2f}")
                ax.set_xlabel({
                    "avg_bat_speed": t["graph_avg_bat_speed"],
                    "attack_angle": t["graph_attack_angle"],
                    "ideal_attack_angle_rate": t["graph_ideal_aa"],
                    "swing_tilt": t["graph_swing_tilt"],
                }.get(metric_cmp, metric_cmp))
                ax.set_title(t["graph_all_teams_metric"].format(
                    metric=metric_cmp.replace("_", " ").title(), year=year),
                             fontsize=13, fontweight="bold")
                ax.legend(fontsize=9)
                ax.grid(axis="x", alpha=0.3)
                vals = df_team_scores["value"].values
                pad = (vals.max() - vals.min()) * 0.15 + 0.5
                ax.set_xlim(left=vals.min() - pad * 0.3, right=vals.max() + pad)
                fig.tight_layout()
                st.pyplot(fig, use_container_width=True)
                plt.close(fig)
                st.caption(t["color_vs_avg"])

                df_team_scores_sorted = pd.DataFrame(team_scores).sort_values(
                    "bat_score", ascending=True
                )
                fig2, ax2 = plt.subplots(figsize=(9, len(df_team_scores_sorted) * 0.42 + 1.5))
                colors2 = [RED if i >= len(df_team_scores_sorted) - 5 else BLUE
                           for i in range(len(df_team_scores_sorted))]
                ax2.barh(df_team_scores_sorted["team"], df_team_scores_sorted["bat_score"],
                         color=colors2)
                ax2.set_xlabel(t["graph_composite_score"])
                ax2.set_title(t["graph_all_teams_strength"].format(year=year),
                              fontsize=13, fontweight="bold")
                fig2.tight_layout()
                st.pyplot(fig2, use_container_width=True)
                plt.close(fig2)
                st.caption(t["color_top5"] + "  ·  " + t["cap_composite"])

                # Overall score (batting + pitching)
                df_overall = pd.DataFrame(team_scores).dropna(subset=["pit_score"]).sort_values(
                    "overall_score", ascending=True
                )
                if not df_overall.empty:
                    fig3, ax3 = plt.subplots(figsize=(9, len(df_overall) * 0.42 + 1.5))
                    colors3 = [RED if i >= len(df_overall) - 5 else BLUE for i in range(len(df_overall))]
                    bars3 = ax3.barh(df_overall["team"], df_overall["overall_score"], color=colors3)
                    ax3.bar_label(bars3, fmt="%.1f", padding=3, fontsize=8)
                    ax3.set_xlabel(t["graph_strength_score"])
                    ax3.set_title(t["graph_team_overall"].format(year=year), fontsize=13, fontweight="bold")
                    ax3.grid(axis="x", alpha=0.3)
                    fig3.tight_layout()
                    st.pyplot(fig3, use_container_width=True)
                    plt.close(fig3)
                    st.caption(t["color_top5"] + "  ·  " + t["cap_wbc_overall"])

                    fig4, ax4 = plt.subplots(figsize=(9, 6))
                    ax4.scatter(df_overall["bat_score"], df_overall["pit_score"],
                                s=120, color=BLUE, alpha=0.8)
                    for _, row in df_overall.iterrows():
                        ax4.annotate(row["team"], (row["bat_score"], row["pit_score"]),
                                     fontsize=7, ha="left", va="bottom",
                                     xytext=(4, 4), textcoords="offset points")
                    ax4.axvline(df_overall["bat_score"].mean(), color="gray", linestyle="--", linewidth=1, alpha=0.5)
                    ax4.axhline(df_overall["pit_score"].mean(), color="gray", linestyle="--", linewidth=1, alpha=0.5)
                    ax4.set_xlabel(t["graph_batting_score"])
                    ax4.set_ylabel(t["graph_pitching_score"])
                    ax4.set_title(t["graph_team_bp_scatter"], fontsize=12, fontweight="bold")
                    fig4.tight_layout()
                    st.pyplot(fig4, use_container_width=True)
                    plt.close(fig4)
                    st.caption(t["cap_wbc_scatter"])

                # Radar charts with team filter
                st.markdown("---")
                all_team_list = [r["team"] for r in team_scores]
                default_teams = all_team_list[:min(6, len(all_team_list))]
                sel_radar_teams = st.multiselect(
                    t["filter_radar_teams"],
                    options=all_team_list,
                    default=default_teams,
                    max_selections=8,
                    key="team_radar_sel",
                    format_func=team_label,
                )
                if len(sel_radar_teams) >= 2:
                    tr1, tr2 = st.columns(2)
                    bat_r_metrics = ["avg_bat_speed", "ideal_attack_angle_rate", "attack_angle", "swing_tilt"]
                    bat_r_labels  = ["Bat Speed", "Ideal AA%", "Attack Angle", "Swing Tilt"]
                    pit_r_metrics_t = ["ERA", "FIP", "K/9", "BB/9"]
                    pit_r_invert_t  = [True, True, False, True]

                    # Batting radar
                    N = len(bat_r_metrics)
                    angles = np.linspace(0, 2 * np.pi, N, endpoint=False).tolist() + [0]
                    norm_b = {m: (roster_df[m].max() - roster_df[m].min()) or 1
                              for m in bat_r_metrics if m in roster_df.columns}
                    fig_tr, ax_tr = plt.subplots(figsize=(5, 5), subplot_kw=dict(polar=True))
                    for i, team in enumerate(sel_radar_teams):
                        row = next((r for r in team_scores if r["team"] == team), None)
                        if row is None:
                            continue
                        vals = []
                        for m in bat_r_metrics:
                            v = row.get(m.replace("ideal_attack_angle_rate", "ideal_aa")
                                          .replace("avg_bat_speed", "avg_bat_speed")
                                          .replace("attack_angle", "attack_angle")
                                          .replace("swing_tilt", "swing_tilt"))
                            mn = roster_df[m].min() if m in roster_df.columns else 0
                            rng = norm_b.get(m, 1)
                            vals.append(((v or 0) - mn) / rng if v is not None else 0)
                        vals += vals[:1]
                        ax_tr.plot(angles, vals, color=PALETTE[i], linewidth=2, label=team_label(team))
                        ax_tr.fill(angles, vals, color=PALETTE[i], alpha=0.07)
                    ax_tr.set_xticks(angles[:-1])
                    ax_tr.set_xticklabels(bat_r_labels, fontsize=9)
                    ax_tr.set_yticklabels([])
                    ax_tr.set_title(t["radar_bat_title"], fontsize=12, fontweight="bold", pad=20)
                    ax_tr.legend(loc="upper right", bbox_to_anchor=(1.5, 1.15), fontsize=7)
                    fig_tr.tight_layout()
                    tr1.pyplot(fig_tr)
                    plt.close(fig_tr)

                    # Pitching radar
                    if not df_pitch.empty:
                        norm_p = {}
                        for m in pit_r_metrics_t:
                            mn, mx = df_pitch[m].min(), df_pitch[m].max()
                            norm_p[m] = (mn, mx, (mx - mn) or 1)
                        fig_tp, ax_tp = plt.subplots(figsize=(5, 5), subplot_kw=dict(polar=True))
                        drawn = 0
                        for i, team in enumerate(sel_radar_teams):
                            row = next((r for r in team_scores if r["team"] == team), None)
                            if row is None or row.get("pit_score") is None:
                                continue
                            vals = []
                            for m, inv in zip(pit_r_metrics_t, pit_r_invert_t):
                                key = {"ERA": "era", "FIP": "fip", "K/9": "k9", "BB/9": "bb9"}[m]
                                v = row.get(key) or norm_p[m][0]
                                mn, mx, rng = norm_p[m]
                                nv = (v - mn) / rng
                                vals.append(1 - nv if inv else nv)
                            vals += vals[:1]
                            ax_tp.plot(angles, vals, color=PALETTE[i], linewidth=2, label=team_label(team))
                            ax_tp.fill(angles, vals, color=PALETTE[i], alpha=0.07)
                            drawn += 1
                        if drawn >= 2:
                            ax_tp.set_xticks(angles[:-1])
                            ax_tp.set_xticklabels(pit_r_metrics_t, fontsize=10)
                            ax_tp.set_yticklabels([])
                            ax_tp.set_title(t["radar_pit_title"], fontsize=12, fontweight="bold", pad=20)
                            ax_tp.legend(loc="upper right", bbox_to_anchor=(1.5, 1.15), fontsize=7)
                            fig_tp.tight_layout()
                            tr2.pyplot(fig_tp)
                        plt.close(fig_tp)

                # Batting details table
                with st.expander(t["team_bat_table"]):
                    bat_cols = {
                        t["col_batters"]: "n",
                        t["col_bat_speed"]: "avg_bat_speed",
                        t["graph_attack_angle"]: "attack_angle",
                        t["graph_ideal_aa"]: "ideal_aa",
                        t["graph_swing_tilt"]: "swing_tilt",
                        t["col_bat_score"]: "bat_score",
                    }
                    df_bt = pd.DataFrame(team_scores).set_index("team")[list(bat_cols.values())].copy()
                    df_bt.index.name = t["col_team"]
                    df_bt.columns = list(bat_cols.keys())
                    df_bt = df_bt.sort_values(t["col_bat_score"], ascending=False)
                    st.dataframe(df_bt.style.format("{:.2f}", subset=[
                        c for c in df_bt.columns if c != t["col_batters"]
                    ]), use_container_width=True)

                # Pitching details table
                with st.expander(t["team_pitch_table"]):
                    df_pt = pd.DataFrame(team_scores).dropna(subset=["pit_score"]).set_index("team")[[
                        "n_pitchers", "era", "fip", "k9", "bb9", "pit_score"
                    ]].copy()
                    df_pt.index.name = t["col_team"]
                    df_pt.columns = [
                        t["col_pitchers"], t["col_era"], t["col_fip"],
                        t["col_k9"], t["col_bb9"], t["col_pit_score"],
                    ]
                    df_pt = df_pt.sort_values(t["col_pit_score"], ascending=False)
                    st.dataframe(df_pt.style.format({
                        t["col_era"]: "{:.2f}", t["col_fip"]: "{:.2f}",
                        t["col_k9"]: "{:.2f}", t["col_bb9"]: "{:.2f}",
                        t["col_pit_score"]: "{:.1f}",
                    }), use_container_width=True)


# ── Tab 5: Monthly Trend ─────────────────────────────────────────────────────
with tab5:
    if df is None:
        st.info(t["load_first"])
    elif player_type == "pitcher":
        st.info(t["tab5_pitcher_note"])
    else:
        st.caption(t["monthly_caption"])

        if st.button(t["load_monthly"], key="mt_btn"):
            with st.spinner(t["fetching"]):
                try:
                    df_m = bat_tracking_monthly(year, player_type=player_type)
                    st.session_state["df_monthly"] = df_m
                    st.success(t["monthly_loaded"].format(n=len(df_m)))
                except Exception as e:
                    st.error(f"Error: {e}")

        if "df_monthly" in st.session_state:
            df_m = st.session_state["df_monthly"]
            month_labels = {4: "Apr", 5: "May", 6: "Jun", 7: "Jul",
                            8: "Aug", 9: "Sep", 10: "Oct"}

            avg_trend = df_m.groupby("month")["avg_bat_speed"].mean()
            fig, ax = plt.subplots(figsize=(10, 4))
            ax.plot([month_labels[m] for m in avg_trend.index], avg_trend.values,
                    color=AVG_COLOR, linestyle="--", linewidth=2.5, label=t["league_avg"], zorder=1)

            default_monthly = []
            if wbc_filter != t["wbc_all"] and df is not None:
                default_monthly = [n for n in df["name"].tolist()
                                   if n in df_m["name"].values][:6]

            player_list_m = sorted(df_m["name"].unique().tolist())
            selected_m = st.multiselect(
                t["overlay_players"], options=player_list_m,
                default=default_monthly, key="mt_players", max_selections=6,
            )
            for i, name in enumerate(selected_m):
                sub = df_m[df_m["name"] == name].sort_values("month")
                ax.plot([month_labels[m] for m in sub["month"]],
                        sub["avg_bat_speed"],
                        marker="o", linewidth=2, color=PALETTE[i], label=name, zorder=2)

            ax.set_ylabel(t["graph_monthly_ylabel"])
            ax.set_title(t["graph_monthly_title"].format(year=year), fontsize=13, fontweight="bold")
            ax.legend(fontsize=9)
            ax.grid(axis="y", alpha=0.3)
            fig.tight_layout()
            st.pyplot(fig, use_container_width=True)
            plt.close(fig)
