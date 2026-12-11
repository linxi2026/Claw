# -*- coding: utf-8 -*-
"""分析源 logo 截图的主色与几何比例，为矢量复刻提供精确参数。"""
from PIL import Image
from collections import Counter

SRC = r'C:\Users\Administrator\.workbuddy\clipboard-images\clipboard-2026-12-05T03-18-12-519Z-adc4042e.png'
im = Image.open(SRC).convert('RGBA')
W, H = im.size
px = im.load()
print('size', W, H)

# 1. 统计主色
cnt = Counter()
for y in range(H):
    for x in range(W):
        r, g, b, a = px[x, y]
        if a < 200:
            continue
        cnt[(r, g, b)] += 1
print('top colors:')
for c, n in cnt.most_common(6):
    print('   #%02X%02X%02X' % c, n)

# 2. 判定绿色主体区域（g 明显大于 r、b）
def is_green(p):
    r, g, b, a = p
    return a > 200 and g > 100 and g - r > 25 and g - b > 25

def is_white(p):
    r, g, b, a = p
    return a > 200 and r > 225 and g > 225 and b > 225

xs = [x for y in range(H) for x in range(W) if is_green(px[x, y])]
ys = [y for y in range(H) for x in range(W) if is_green(px[x, y])]
print('green box: x %d..%d  y %d..%d  (w=%d h=%d)' % (min(xs), max(xs), min(ys), max(ys), max(xs)-min(xs)+1, max(ys)-min(ys)+1))

# 3. 白色区域（哑铃）几何
wx = [x for y in range(H) for x in range(W) if is_white(px[x, y])]
wy = [y for y in range(H) for x in range(W) if is_white(px[x, y])]
print('white glyph: x %d..%d  y %d..%d  (w=%d h=%d)' % (min(wx), max(wx), min(wy), max(wy), max(wx)-min(wx)+1, max(wy)-min(wy)+1))

# 4. 逐行扫描白色像素，找出两侧竖条与横杆的纵向分布
print('row profile (white count per row):')
for y in range(min(wy), max(wy) + 1):
    c = sum(1 for x in range(W) if is_white(px[x, y]))
    if y % 4 == 0:
        print('   y=%3d  white=%3d' % (y, c))

# 5. 逐列扫描，定位竖条边界
print('col profile (white count per col) - 只打印变化点:')
prev = None
for x in range(min(wx), max(wx) + 1):
    c = sum(1 for y in range(H) if is_white(px[x, y]))
    bucket = 0 if c == 0 else (1 if c < 30 else 2)
    if bucket != prev:
        print('   x=%3d  white=%3d  bucket=%d' % (x, c, bucket))
        prev = bucket

# 6. 圆角半径估算：方块左上角开始出现绿色的位置
for y in range(min(ys), min(ys) + 20):
    row = [x for x in range(W) if is_green(px[x, y])]
    if row:
        print('corner scan y=%d  first green x=%d' % (y, min(row)))
