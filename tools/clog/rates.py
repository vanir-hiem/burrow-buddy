# 0.15.0: builds src/core/clog-rates.json, the in-game drop rates the in-app collection log rolls with.
# Source: LogItemInfo.java from the Collection Log Luck RuneLite plugin (BSD-2, github.com/peanubnutter/collection-log-luck),
# licence in tools/clog/LICENSE-collection-log-luck.txt. Raid and group-boss modifiers use the plugin's defaults, except
# Chambers at 30,000 points and Tombs at about 300 invocation (X's choice, 2026-12-03).
# Run: python3 tools/clog/rates.py <path to LogItemInfo.java> > src/core/clog-rates.json
import re, sys, json
src = open(sys.argv[1]).read()
blocks = re.split(r'public static LogItemInfo ', src)[1:]
NUM = re.compile(r'^[0-9.\s/*+\-()_eE]+$')
def ev(x):
    x = x.replace('_', '').strip()
    if not NUM.match(x): raise ValueError(x)
    return float(eval(x, {'__builtins__': {}}))
MOD = {  # what the plugin multiplies the per-roll chance by, with its config keys
    'CHAMBERS_OF_XERIC_COMPLETIONS': ('AVG_PERSONAL_COX_POINTS_KEY', 30000 / 867600),
    'CHAMBERS_OF_XERIC_CM_COMPLETIONS': ('AVG_PERSONAL_COX_CM_POINTS_KEY', 30000 / 867600),
    'THEATRE_OF_BLOOD_COMPLETIONS': ('AVG_PERSONAL_TOB_POINTS_KEY', 0.25),
    'THEATRE_OF_BLOOD_HARD_COMPLETIONS': ('AVG_PERSONAL_TOB_HM_POINTS_KEY', 0.2),
    'TOMBS_OF_AMASCUT_ENTRY_COMPLETIONS': ('ENTRY_TOA_UNIQUE_CHANCE_KEY', 0.0076),
    'TOMBS_OF_AMASCUT_COMPLETIONS': ('REGULAR_TOA_UNIQUE_CHANCE_KEY', 0.044),
    'TOMBS_OF_AMASCUT_EXPERT_COMPLETIONS': ('EXPERT_TOA_UNIQUE_CHANCE_KEY', 0.044),
    'NEX_KILLS': ('AVG_NEX_CONTRIBUTION_KEY', 0.204), 'HUEYCOATL_KILLS': ('AVG_HUEYCOATL_CONTRIBUTION_KEY', 0.367),
    'ROYAL_TITAN_KILLS': ('AVG_ROYAL_TITANS_CONTRIBUTION_KEY', 0.5), 'ZALCANO_KILLS': ('AVG_ZALCANO_CONTRIBUTION_KEY', 0.25),
    'CALLISTO_KILLS': ('AVG_CALLISTO_CONTRIBUTION_KEY', 0.2), 'VENENATIS_KILLS': ('AVG_VENENATIS_CONTRIBUTION_KEY', 0.5),
    'VETION_KILLS': ('AVG_VETION_CONTRIBUTION_KEY', 0.5), 'SCURRIUS_KILLS': ('AVG_SCURRIUS_MVP_RATE_KEY', 1.0),
}
def toa_pet(u): u = max(0, min(.55, u)); return 9.266e-02 * u * u + 2.539e-02 * u + 1.269e-04
out, skipped = {}, 0
for b in blocks:
    m = re.match(r'\w+_(\d+)\s*=\s*new LogItemInfo\("((?:[^"\\]|\\.)*)",\s*(\d+),', b)
    if not m: continue
    iid = int(m.group(3)); rolls = []
    if re.search(r'new (MissingKillCountDrop|UnimplementedDrop|DeterministicDrop)', b): skipped += 1; continue
    for r in re.finditer(r'new RollInfo\(LogItemSourceInfo\.(\w+),\s*([^,()]*(?:\([^()]*\)[^,()]*)*?)(?:,\s*(\d+))?\)', b):
        s, p, n = r.group(1), r.group(2), int(r.group(3) or 1)
        try: p = ev(p)
        except Exception: continue
        if s in MOD and MOD[s][0] in b: p *= MOD[s][1]
        if 'TUMEKENS_GUARDIAN_27352.getItemName()' in b and s.startswith('TOMBS_OF_AMASCUT'):
            p = toa_pet({'TOMBS_OF_AMASCUT_ENTRY_COMPLETIONS': .0076}.get(s, .044))
        if s == 'NIGHTMARE_KILLS':
            if 'AVG_NIGHTMARE_CONTRIBUTION_KEY' in b: p *= 1 * .202
            if 'LITTLE_NIGHTMARE_24491.getItemName()' in b: p *= 1 / 5
        if 0 < p <= 1: rolls.append([s, float('%.6g' % p), n])
    if iid == 27352: rolls = [[s2, float('%.6g' % toa_pet(.0076 if 'ENTRY' in s2 else .044)), 1] for s2, _, _ in rolls]  # Tumeken's guardian
    if rolls: out[iid] = rolls
    else: skipped += 1
# Items the plugin has no rate for, but which drop from places the app can see (rates from the OSRS Wiki drop tables)
EXTRA = {25592: [['REWARD_PERMITS_CLAIMED', 1 / 1600, 1]], 25594: [['REWARD_PERMITS_CLAIMED', 1 / 1600, 1]], 25596: [['REWARD_PERMITS_CLAIMED', 1 / 1600, 1]],
         25598: [['REWARD_PERMITS_CLAIMED', 1 / 1600, 1]], 21028: [['REWARD_PERMITS_CLAIMED', 1 / 8000, 1]], 25578: [['REWARD_PERMITS_CLAIMED', 1 / 10, 1]],
         20718: [['REWARDS_CLAIMED', 1 / 6, 1]], 6571: [['ZULRAH_KILLS', 1 / 512, 1]], 12934: [['ZULRAH_KILLS', 1, 1]]}
for k, v in EXTRA.items(): out.setdefault(k, [[a, float('%.6g' % b), c] for a, b, c in v])
json.dump(out, sys.stdout, separators=(',', ':'))
print(f'{len(out)} items with rates, {skipped} without', file=sys.stderr)
