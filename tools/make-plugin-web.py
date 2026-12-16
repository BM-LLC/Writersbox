#!/usr/bin/env python3
"""Copies the WritersBox window (src/) into plugin/web/ as plain ASCII,
so every web view shows the symbols right whatever text encoding it guesses.
Run after changing anything in src/."""
import os, re, shutil, sys
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src, out = os.path.join(root, 'src'), os.path.join(root, 'plugin', 'web')
def js(s): return ''.join(c if ord(c) < 128 else ''.join('\\u%04x' % u for u in (
    [ord(c)] if ord(c) < 0x10000 else [0xD800 + ((ord(c) - 0x10000) >> 10), 0xDC00 + ((ord(c) - 0x10000) & 0x3FF)])) for c in s)
def html(s): return ''.join(c if ord(c) < 128 else '&#x%x;' % ord(c) for c in s)
def page(s):
    parts = re.split(r'(<script\b[^>]*>.*?</script>)', s, flags=re.S)
    return ''.join(js(p) if p.startswith('<script') else html(p) for p in parts)
if os.path.isdir(out): shutil.rmtree(out)
os.makedirs(os.path.join(out, 'bricks'))
for dp, _, files in os.walk(src):
    for f in files:
        a = os.path.join(dp, f); b = os.path.join(out, os.path.relpath(a, src))
        os.makedirs(os.path.dirname(b), exist_ok=True)
        if f.endswith('.js'): open(b, 'w', encoding='ascii').write(js(open(a, encoding='utf-8').read()))
        elif f.endswith('.html'): open(b, 'w', encoding='ascii').write(page(open(a, encoding='utf-8').read()))
        else: shutil.copyfile(a, b)
print('plugin/web ready:', sorted(os.listdir(out)), sorted(os.listdir(os.path.join(out, 'bricks'))))
