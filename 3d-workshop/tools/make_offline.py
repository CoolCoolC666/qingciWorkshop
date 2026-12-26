#!/usr/bin/env python3
"""把打上 3D 补丁的开发态 3d-workshop/ 转为正式离线版（title/眉题/移除测试条/新档铜币 0）。
在仓库根目录执行：python3 3d-workshop/tools/make_offline.py
"""
import re
import sys
from pathlib import Path

W = Path(sys.argv[1] if len(sys.argv) > 1 else '3d-workshop')

h = (W / 'index.html').read_text(encoding='utf-8')
h = h.replace('<title>青瓷制作工坊 3D 经典五步 · 测试版</title>', '<title>青瓷制作工坊 3D重制版</title>')
h = h.replace('<p class="eyebrow">龙泉青瓷 · 数字工坊 · 3D 经典五步测试</p>',
              '<p class="eyebrow">龙泉青瓷 · 数字工坊 · 3D 重制版</p>')
h, n = re.subn(
    r'\n\s*<div class="qc-testbar" id="qcTestBar">.*?</div>\n\s*<div class="atlas-section-title workshop-sec">',
    '\n      <div class="atlas-section-title workshop-sec">',
    h, count=1, flags=re.S)
assert n == 1, 'qcTestBar block not found'
assert 'qcTestBar' not in h
(W / 'index.html').write_text(h, encoding='utf-8')

a = (W / 'assets/js/qingci-app.js').read_text(encoding='utf-8')
old = 'var workshop = { coins: 999, unlocked: {}, selected: {}, firstBonus: false };'
assert old in a, 'workshop init not found'
a = a.replace(old, 'var workshop = { coins: 0, unlocked: {}, selected: {}, firstBonus: false };', 1)
a = a.replace('3D 测试版', '3D 重制版')
assert '3D 测试版' not in a
(W / 'assets/js/qingci-app.js').write_text(a, encoding='utf-8')
print('make_offline ok')
