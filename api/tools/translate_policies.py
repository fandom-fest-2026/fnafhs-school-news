"""Traduce expresiones SQL de Postgres (políticas/funciones de Supabase) a MySQL/MariaDB.

Histórico: se usó una sola vez en la migración. Los permisos vigentes se editan en contextos/<contexto>/infraestructura/permisos.php."""
import re, json, sys

def find_close(s, i):
    # s[i] == '(' -> index of matching ')'
    d = 0; q = False
    for k in range(i, len(s)):
        c = s[k]
        if c == "'" : q = not q
        if q: continue
        if c == '(': d += 1
        elif c == ')':
            d -= 1
            if d == 0: return k
    raise ValueError('unbalanced: ' + s[i:i+80])

def split_args(s):
    out, d, q, cur = [], 0, False, ''
    for c in s:
        if c == "'": q = not q
        if not q:
            if c in '([': d += 1
            elif c in ')]': d -= 1
            elif c == ',' and d == 0:
                out.append(cur.strip()); cur = ''; continue
        cur += c
    if cur.strip(): out.append(cur.strip())
    return out

def array_list(a):
    a = a.strip()
    m = re.fullmatch(r"ARRAY\[(.*)\]", a, re.S)
    if m: return m.group(1)
    m = re.fullmatch(r"array\[(.*)\]", a, re.S)
    if m: return m.group(1)
    return a

ADMIN_UID = "'56eed30d-24de-41e5-af65-093b9512b1f7'"
def macro(name, args):
    if name == 'fnafhs_is_community_admin' or name == 'fnafhs_dept_is_admin':
        return "EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role='admin')"
    if name == 'fnafhs_is_admin':
        return f"(EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role='admin') OR @uid={ADMIN_UID})"
    if name in ('fnafhs_dept_is_member', 'fnafhs_is_department_member'):
        return f"EXISTS(SELECT 1 FROM department_members dm_ WHERE dm_.department_id=({args[0]}) AND dm_.user_id=@uid AND dm_.status='active')"
    if name == 'fnafhs_department_role':
        return f"EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=({args[0]}) AND dr_.user_id=@uid AND dr_.status='active' AND dr_.role IN ({array_list(args[1])}))"
    if name == 'fnafhs_dept_can_view':
        return f"(@uid IS NOT NULL AND EXISTS(SELECT 1 FROM departments dv_ WHERE dv_.id=({args[0]})) AND (EXISTS(SELECT 1 FROM profiles pa_ WHERE pa_.id=@uid AND pa_.role='admin') OR EXISTS(SELECT 1 FROM department_members dm2_ WHERE dm2_.department_id=({args[0]}) AND dm2_.user_id=@uid AND dm2_.status='active')))"
    if name == 'fnafhs_can_manage_department':
        return f"({macro('fnafhs_is_admin', [])} OR EXISTS(SELECT 1 FROM department_members dr_ WHERE dr_.department_id=({args[0]}) AND dr_.user_id=@uid AND dr_.status='active' AND dr_.role IN ('president','vice_president')))"
    return None

def tr(e, top=True):
    if e is None: return None
    s = e
    s = re.sub(r"\(\s*SELECT auth\.uid\(\) AS uid\)", "@uid", s)
    s = s.replace("auth.uid()", "@uid")
    s = re.sub(r"public\.", "", s)
    # casts
    s = re.sub(r"::(text|uuid|date|integer|bigint|timestamp with time zone|timestamptz|boolean|smallint|numeric|jsonb|json)(\[\])?", "", s)
    s = re.sub(r"\(\(@uid\)\)", "@uid", s)
    # = ANY (ARRAY[...]) -> IN (...)
    while True:
        m = re.search(r"=\s*ANY\s*\(", s)
        if not m: break
        i = m.end() - 1; j = find_close(s, i)
        inner = s[i+1:j]
        s = s[:m.start()] + " IN (" + array_list(inner) + ")" + s[j+1:]
    # macros
    for name in ['fnafhs_can_manage_department','fnafhs_dept_can_view','fnafhs_department_role','fnafhs_dept_is_member','fnafhs_is_department_member','fnafhs_is_community_admin','fnafhs_dept_is_admin','fnafhs_is_admin']:
        while True:
            m = re.search(r"\b" + name + r"\s*\(", s)
            if not m: break
            i = m.end() - 1; j = find_close(s, i)
            args = split_args(s[i+1:j])
            s = s[:m.start()] + macro(name, [tr(a, False) for a in args]) + s[j+1:]
    s = re.sub(r"\bbtrim\(", "TRIM(", s)
    s = re.sub(r"\bjsonb?_array_length\(", "JSON_LENGTH(", s)
    s = re.sub(r"\bnow\(\)", "UTC_TIMESTAMP(6)", s)
    s = re.sub(r"\bCURRENT_DATE\b", "UTC_DATE()", s)
    if top and ('ARRAY[' in s or '::' in s or 'storage.' in s):
        raise ValueError('untranslated: ' + s)
    return s

if __name__ == '__main__':
    j = json.load(open(sys.argv[1]))
    pol = {}
    for p in j['policies']:
        t = p['table']
        if t == 'objects': continue
        cmds = ['SELECT','INSERT','UPDATE','DELETE'] if p['cmd'] == 'ALL' else [p['cmd']]
        roles = p['roles']
        if 'public' in roles: who = 'any'
        elif 'anon' in roles and 'authenticated' in roles: who = 'any'
        elif roles == ['authenticated']: who = 'auth'
        elif roles == ['anon']: who = 'anon'
        else: raise ValueError(roles)
        for c in cmds:
            pol.setdefault(t, {}).setdefault(c, []).append({'who': who, 'using': tr(p['using']), 'check': tr(p['check']), 'name': p['name']})
    def php(v, ind=0):
        if v is None: return 'null'
        if isinstance(v, str): return "'" + v.replace('\\','\\\\').replace("'","\\'") + "'"
        if isinstance(v, list): return '[' + ', '.join(php(x) for x in v) + ']'
        return '[' + ', '.join(php(k) + ' => ' + php(x) for k, x in v.items()) + ']'
    out = ["<?php", "// Generado desde las políticas RLS de Supabase (no editar a mano; ver tools/translate.py).",
           "// Cada política: who = any|auth|anon; using = filtro para leer/editar/borrar; check = condición de la fila nueva.",
           "return ["]
    for t in sorted(pol):
        out.append(f"  '{t}' => [")
        for c in sorted(pol[t]):
            out.append(f"    '{c}' => " + php(pol[t][c]) + ",")
        out.append("  ],")
    out.append("];")
    open(sys.argv[2], 'w').write('\n'.join(out) + '\n')
    print(len(pol), 'tables')
