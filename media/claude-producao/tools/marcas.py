import json, sys
for c in sys.argv[1:]:
    m = json.load(open(f'{c}/capture.json', encoding='utf8'))
    ks = [(round(x['t'], 1), x['label']) for x in m['marks'] if x.get('kind') not in ('tap', 'drag', 'type-end') and x['label'] not in ('cursor', 'code', 'arrasta', 'swipe')]
    print(c, round(m['frames'][-1]['t'], 1), 's', ks, m['errors'][:3])
