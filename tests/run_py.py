import json, sys, math
from pathlib import Path
ROOT = Path(__file__).resolve().parents[1]
src = open(ROOT / "legacy/formulator_1.1.py", encoding='utf-8').read().split('\n')
ns = {}; exec('\n'.join(src[2495:2687]), ns)
out = []
for c in json.load(open('cases.json')):
    try:
        if c['kind'] == 'fwd':
            r = ns['calculate_formulation']([ns['Component'](**x) for x in c['comps']])
        else:
            anc = [x for x in c['comps'] if x['rel_mode'] == 'Primary'][0]
            objs = [ns['InvComponent'](**{k: v for k, v in x.items() if k in ('name','density','rel_mode','value','ref_name')}) for x in c['comps']]
            r = ns['solve_inverse'](objs, c['target'][0], c['target'][1], anc['name'], anc.get('anchor_mode','Mass (g)'), anc['value'])
        out.append(r)
    except ValueError as e: out.append({'error': str(e)})
    except ZeroDivisionError as e: out.append({'error': 'ZeroDivisionError'})
    except Exception as e: out.append({'error': 'PY-CRASH ' + type(e).__name__ + ': ' + str(e)})
json.dump(out, open('py.json', 'w'), default=lambda o: None, allow_nan=True)
