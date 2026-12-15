#!/usr/bin/env python3
"""Build jaschord.com/web (JasChord Web) from the desktop app's own code.
Usage: build_web.py APP_INDEX_HTML SITE_INDEX_HTML OUT_HTML
The chord detection, notation, keyboard, audio and Web MIDI code are copied
verbatim from the app (app/index.html); only the page shell is new."""
import re, sys
app = open(sys.argv[1], encoding='utf-8').read()
site = open(sys.argv[2], encoding='utf-8').read()
out = sys.argv[3]

def seg(start, end):
    i = app.index(start); j = app.index(end, i)
    return app[i:j]

A = seg("const $=id=>document.getElementById(id);", "// ---------- audio ----------")
B = seg("// ---------- audio ----------", "// ---------- state ----------")
C = seg("// ---------- state ----------", "// ---------- keyboard ----------")
D = seg("// ---------- keyboard ----------", "// ---------- MIDI ----------")
E = seg("// ---------- MIDI ----------", "const KEYS=")
F = seg("function dgName(", "// ---------- chart")
# smaller keyboard range on small screens (MIDI outside the range is still read and notated)
assert "lo=21,hi=108" in D
D = D.replace("lo=21,hi=108", "lo=KBLO,hi=KBHI")
font = re.search(r"@font-face\{font-family:'BravuraJC';[^}]*\}", app).group(0)
# site look: its <style> block, icon and logo defs
site_style = re.search(r"<style>.*?</style>", site, re.S).group(0)
icon = re.search(r'<link rel="icon"[^>]*>', site).group(0)
defs = re.search(r'<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>.*?</svg>', site, re.S).group(0)
logo = re.search(r'<svg class="logo" viewBox[^>]*>.*?</svg>', site, re.S).group(0)

tpl = open(sys.argv[4], encoding='utf-8').read()
html = (tpl.replace('/*@FONT@*/', font).replace('<!--@SITESTYLE@-->', site_style)
        .replace('<!--@ICON@-->', icon).replace('<!--@DEFS@-->', defs).replace('<!--@LOGO@-->', logo)
        .replace('/*@APPCODE@*/', '\n'.join([A, B, C, D, E, F])))
for k in ['@FONT@', '@SITESTYLE@', '@ICON@', '@DEFS@', '@LOGO@', '@APPCODE@']:
    assert k not in html, k
open(out, 'w', encoding='utf-8').write(html)
print('wrote', out, len(html))
