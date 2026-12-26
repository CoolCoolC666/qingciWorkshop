#!/usr/bin/env python3
"""构建「青瓷制作工坊 3D重制版」生产包：xhs（小红书小工具）或 offline（离线可玩/GitHub 附件）。

源目录：/home/user/qingci-h5/3d-workshop
- 标题/眉题改为「3D重制版」，移除测试提示条
- 新档铜币由测试期 999 改回正式值 0
- xhs 模式：localStorage 全部替换为 qc-storage-preload 提供的 __qcStorage；
  将 qingci-app.js 包成 window.__qcBoot 延迟到 xhs Storage 预加载完成后启动
用法：python3 build_prod.py <xhs|offline> <输出目录>
"""
import re
import shutil
import sys
from pathlib import Path

SRC = Path('/home/user/qingci-h5/3d-workshop')
HERE = Path(__file__).resolve().parent


def transform_html(text, mode):
    text = text.replace('<title>青瓷制作工坊 3D 经典五步 · 测试版</title>',
                        '<title>青瓷制作工坊 3D重制版</title>')
    text = text.replace('<p class="eyebrow">龙泉青瓷 · 数字工坊 · 3D 经典五步测试</p>',
                        '<p class="eyebrow">龙泉青瓷 · 数字工坊 · 3D 重制版</p>')
    # 移除测试提示条（含按钮）
    text, n = re.subn(
        r'\n\s*<div class="qc-testbar" id="qcTestBar">.*?</div>\n\s*<div class="atlas-section-title workshop-sec">',
        '\n      <div class="atlas-section-title workshop-sec">',
        text, count=1, flags=re.S)
    assert n == 1, 'qcTestBar block not found'
    if mode == 'xhs':
        marker = '<script src="assets/js/qingci-app.js"></script>'
        assert marker in text
        text = text.replace(marker, '<script src="assets/js/qc-storage-preload.js"></script>\n' + marker, 1)
    return text


def transform_app(text, mode):
    old = 'var workshop = { coins: 999, unlocked: {}, selected: {}, firstBonus: false };'
    new = 'var workshop = { coins: 0, unlocked: {}, selected: {}, firstBonus: false };'
    assert old in text, 'workshop init not found'
    text = text.replace(old, new, 1)
    text = text.replace('3D 测试版', '3D 重制版').replace('3D 测试版', '3D 重制版')
    if mode == 'xhs':
        assert 'window.localStorage' in text
        text = text.replace('window.localStorage', 'window.__qcStorage')
        # 包成可延迟启动的 boot 函数；原立即执行 IIFE 结构替换
        assert text.startswith('(function(){'), 'unexpected app head'
        assert text.rstrip().endswith('})();'), 'unexpected app tail'
        body = text.rstrip()
        body = body[:-len('})();')]
        body = 'window.__qcBoot = function(){' + body[len('(function(){'):]
        body = body.rstrip() + '};\n'
        text = body
    return text


def main():
    if len(sys.argv) != 3 or sys.argv[1] not in ('xhs', 'offline'):
        raise SystemExit('usage: build_prod.py <xhs|offline> <out-dir>')
    mode = sys.argv[1]
    out = Path(sys.argv[2]).resolve()
    if out.exists():
        shutil.rmtree(out)
    out.mkdir(parents=True)

    html = (SRC / 'index.html').read_text(encoding='utf-8')
    (out / 'index.html').write_text(transform_html(html, mode), encoding='utf-8')

    assets = out / 'assets'
    (assets / 'js').mkdir(parents=True)
    app = (SRC / 'assets/js/qingci-app.js').read_text(encoding='utf-8')
    (assets / 'js/qingci-app.js').write_text(transform_app(app, mode), encoding='utf-8')
    for name in ('qingci-ui.js', 'xhs-safe-area.js', 'platform-top.js', 'qingci-3d.js'):
        shutil.copy2(SRC / 'assets/js' / name, assets / 'js' / name)
    shutil.copytree(SRC / 'assets/bg', assets / 'bg')
    shutil.copytree(SRC / 'assets/icons', assets / 'icons')
    if mode == 'xhs':
        shutil.copy2(HERE / 'qc-storage-preload.js', assets / 'js/qc-storage-preload.js')
        # 自检：不得残留 localStorage / 内联脚本 / 外链
        for p in [out / 'index.html', assets / 'js/qingci-app.js']:
            t = p.read_text(encoding='utf-8')
            assert 'localStorage' not in t, f'localStorage remains in {p}'
            if p.name == 'index.html':
                assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>', t), 'inline script in index.html'
                assert not re.search(r'\son[a-z]+\s*=', t, re.I), 'inline event handler in index.html'
    print('built', mode, '->', out)


if __name__ == '__main__':
    main()