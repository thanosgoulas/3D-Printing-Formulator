# Random recipe generator (forward + inverse), including nasty edge cases.
import json, random, sys
random.seed(int(sys.argv[2]) if len(sys.argv) > 2 else 1)
N = int(sys.argv[1])
FWD = ["Mass (g)", "Volume (cm3)", "wt.% to Reference", "vol.% to Reference", "wt.% of Total", "vol.% of Total"]
INV = ["Balance", "wt.% to Reference", "vol.% to Reference", "wt.% of Total Suspension", "vol.% of Total Suspension", "Independent Mass (g)", "Independent Vol (cm3)"]
def val(mode):
    r = random.random()
    if r < 0.03: return 0
    if r < 0.05: return random.choice([1e-9, 1e9, 99.999, 100, 150])
    if "%" in mode: return round(random.uniform(0.01, 40 if "Total" in mode else 120), 3)
    return round(random.uniform(0.001, 1000), 3)
def dens(): return random.choice([round(random.uniform(0.6, 8), 4), 1e-6 if random.random() < .01 else 1.0])
cases = []
for i in range(N):
    n = random.randint(1, 9)
    names = [f"C{j}" for j in range(n)]
    if random.random() < 0.3:
        kind = "fwd"; comps = []
        for j, nm in enumerate(names):
            m = random.choice(FWD)
            ref = random.choice([x for x in names if x != nm]) if "Reference" in m and n > 1 else ""
            if "Reference" in m and not ref: m = "Mass (g)"
            comps.append({"name": nm, "density": dens(), "input_mode": m, "value": val(m), "ref_name": ref})
        cases.append({"kind": kind, "comps": comps})
    else:
        comps = []
        for j, nm in enumerate(names):
            if j == 0: m = "Primary"
            else:
                m = random.choice(INV + ["wt.% to Reference"] * 2)
            ref = random.choice([x for x in names if x != nm]) if "Reference" in m and n > 1 else ""
            c = {"name": nm, "density": dens(), "rel_mode": m, "value": 0 if m == "Balance" else val(m), "ref_name": ref}
            if m == "Primary": c["anchor_mode"] = random.choice(["Mass (g)", "Volume (cm3)"]); c["value"] = round(random.uniform(1, 500), 2)
            comps.append(c)
        random.shuffle(comps)
        cases.append({"kind": "inv", "target": [random.choice(["vol.%", "wt.%"]), random.choice([round(random.uniform(1, 70), 2), 0.5, 99, 45])], "comps": comps})
json.dump(cases, open("cases.json", "w"))
print(len(cases))
