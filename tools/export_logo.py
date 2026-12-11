# -*- coding: utf-8 -*-
"""把 1024px 主图缩放导出多尺寸 logo，保存到桌面与工程 assets。"""
import os
import shutil
from PIL import Image, ImageDraw, ImageFont

TMP = os.environ.get('TEMP') or r'C:\Users\Administrator\AppData\Local\Temp'
SRC = os.path.join(TMP, 'logo-1024.png')
PROJ = r'C:\Users\Administrator\WorkBuddy\Claw\fitplan-miniprogram\assets\logo'
DESK = r'C:\Users\Administrator\Desktop\练档手册-logo'
SIZES = [1024, 512, 256, 144, 96, 64, 32]

im = Image.open(SRC).convert('RGBA')
print('source:', im.size, 'mode:', im.mode)

# 检查是否真的透明背景（四角 alpha 应为 0）
w, h = im.size
corners = [im.getpixel((0, 0)), im.getpixel((w - 1, 0)), im.getpixel((0, h - 1)), im.getpixel((w - 1, h - 1))]
print('corner pixels:', corners, '-> transparent' if all(c[3] == 0 for c in corners) else '-> NOT transparent')

for d in (DESK, os.path.join(PROJ, 'png')):
    os.makedirs(d, exist_ok=True)

for s in SIZES:
    out = im.resize((s, s), Image.LANCZOS)
    name = 'logo-%d.png' % s
    out.save(os.path.join(DESK, name), 'PNG', optimize=True)
    out.save(os.path.join(PROJ, 'png', name), 'PNG', optimize=True)
    print('  %-14s %5dx%-5d %6.1f KB' % (name, s, s, os.path.getsize(os.path.join(DESK, name)) / 1024))

# 矢量源文件一同放到桌面
shutil.copyfile(os.path.join(PROJ, 'logo.svg'), os.path.join(DESK, 'logo.svg'))
print('  logo.svg       vector        %.1f KB' % (os.path.getsize(os.path.join(DESK, 'logo.svg')) / 1024))

# 多尺寸对照图（白底 / 深底各一行），便于检查小尺寸是否还认得出
def contact_sheet():
    # 只对比真正需要看辨识度的小尺寸，1024/512 单图查看即可
    show = [256, 144, 96, 64, 32]
    pad = 32
    row_h = 336
    total_w = pad * 2 + sum(s + pad for s in show)
    canvas = Image.new('RGBA', (total_w, row_h * 2 + pad * 3), (245, 247, 246, 255))
    font = ImageFont.load_default(size=15)

    canvas = Image.new('RGBA', (total_w, row_h * 2 + pad * 3), (245, 247, 246, 255))
    font = ImageFont.load_default(size=15)
    draw = ImageDraw.Draw(canvas)

    for row, (bg, label_color) in enumerate((((255, 255, 255, 255), (70, 82, 77, 255)),
                                            ((24, 28, 27, 255), (206, 216, 211, 255)))):
        top = pad + row * (row_h + pad)
        strip = Image.new('RGBA', (total_w, row_h), bg)
        canvas.paste(strip, (0, top))
        x = pad
        for s in show:
            thumb = im.resize((s, s), Image.LANCZOS)
            canvas.alpha_composite(thumb, (x, top + 24))
            draw.text((x + s // 2, top + row_h - 32), '%dpx' % s,
                      font=font, fill=label_color, anchor='mm')
            x += s + pad
    return canvas


sheet = contact_sheet()
sheet_path = os.path.join(DESK, 'logo-尺寸对照.png')
sheet.save(sheet_path, 'PNG', optimize=True)
print('  contact sheet  %dx%d  %.1f KB' % (sheet.width, sheet.height, os.path.getsize(sheet_path) / 1024))

print('\n桌面目录:', DESK)
for f in sorted(os.listdir(DESK)):
    print('   ', f)
