import gzip
import struct
import sys

HEIGHT = 16
WANTED = (
    [chr(code) for code in range(0xA0, 0x100)]
    + list('─│┌┐└┘├┤┬┴┼█░▒●•■→←↑↓…–—“”‘’€√≤≥')
)
LOWER_BLOCKS = '▁▂▃▄▅▆▇'


def read_font(path):
    data = gzip.open(path).read()
    if data[:2] != b'\x36\x04' or data[3] != HEIGHT:
        raise SystemExit(f'{path} is not a PSF1 font with {HEIGHT} rows')
    count = 512 if data[2] & 1 else 256
    glyphs = [data[4 + index * HEIGHT: 4 + (index + 1) * HEIGHT] for index in range(count)]
    codes = struct.iter_unpack('<H', data[4 + count * HEIGHT:])
    known, index = {}, 0
    for (code,) in codes:
        if code == 0xFFFF:
            index += 1
        elif code != 0xFFFE and index < count:
            known.setdefault(chr(code), glyphs[index])
    return known


def build(source, target):
    known = read_font(source)
    empty = bytes(HEIGHT)
    slots = {code: chr(code) for code in range(32, 127)}
    glyphs = {character: known[character] for character in slots.values()}
    for rows, character in enumerate(LOWER_BLOCKS, 1):
        glyphs[character] = bytes(HEIGHT - 2 * rows) + b'\xff' * (2 * rows)
    extra = [character for character in WANTED if character in known]
    glyphs.update({character: known[character] for character in extra})
    free = [code for code in range(1, 256) if code not in slots]
    characters = [*LOWER_BLOCKS, *dict.fromkeys(reversed(extra))]
    slots.update(zip(free, characters))
    with gzip.open(target, 'wb') as file:
        file.write(b'\x36\x04\x02' + bytes([HEIGHT]))
        for code in range(256):
            file.write(glyphs[slots[code]] if code in slots else empty)
        for code in range(256):
            file.write((struct.pack('<H', ord(slots[code])) if code in slots else b'') + b'\xff\xff')


build(sys.argv[1], sys.argv[2])
