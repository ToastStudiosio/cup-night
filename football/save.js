/* The match on this phone, so that a reload does not lose it. One slot for each tab: two tabs never take each other's match. */
const PRE = 'football-1v1-match-', DAY = 864e5;
/** box and tab are localStorage and sessionStorage. A slot of another tab is only offered once it says it has gone, or has been silent for `silent` ms (a hidden tab still speaks once a minute). */
export function saves({ box = safe(() => localStorage), tab = safe(() => sessionStorage), now = Date.now, silent = 70000 } = {}) {
  let me = null; try { me = tab.getItem('football-1v1-tab'); if (!me) { me = Math.random().toString(36).slice(2, 10); tab.setItem('football-1v1-tab', me); } } catch { me = 'only'; }
  const drop = (k) => { try { box.removeItem(k); } catch { /* storage may be blocked */ } };
  let mine = PRE + me;
  return {
    set(o) { try { box.setItem(mine, JSON.stringify({ ...o, at: now() })); } catch { /* full or blocked: the match goes on, unsaved */ } },
    clear: () => drop(mine),
    /** The match to go on with, or null: first of this tab, else the newest of a tab that is gone. It becomes this tab's. */
    find(ok = () => true) {
      const all = []; try { for (let i = 0; i < box.length; i++) { const k = box.key(i); if (k.startsWith(PRE)) all.push(k); } } catch { return null; }
      const list = all.map((k) => { try { return { k, s: JSON.parse(box.getItem(k)) }; } catch { return { k, s: null }; } }).filter(({ k, s }) => { if (s && now() - s.at < DAY) return true; drop(k); return false; });
      const hit = list.find((q) => q.k === mine && ok(q.s)) ?? list.filter((q) => q.k !== mine && (q.s.gone || now() - q.s.at > silent) && ok(q.s)).sort((a, b) => b.s.at - a.s.at)[0]; if (!hit) return null; if (hit.k !== mine) drop(hit.k); return hit.s;
    },
  };
}
function safe(get) { try { return get(); } catch { return null; } }
