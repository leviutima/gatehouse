LEVELS = ' ▁▂▃▄▅▆▇█'


def fit(text, width, align='left'):
    text = str(text)
    if width <= 0:
        return ''
    if len(text) > width:
        return text[: width - 1] + '…'
    return text.rjust(width) if align == 'right' else text.ljust(width)


class Canvas:
    def __init__(self, width, height):
        self.width = width
        self.height = height
        self._text = [[' '] * width for _ in range(height)]
        self._style = [['text'] * width for _ in range(height)]

    def put(self, x, y, text, style='text', width=None, align='left'):
        text = str(text) if width is None else fit(text, width, align)
        if 0 <= y < self.height:
            for offset, character in enumerate(text):
                if 0 <= x + offset < self.width:
                    self._text[y][x + offset] = character
                    self._style[y][x + offset] = style
        return x + len(text)

    def box(self, x, y, width, height, title, note=''):
        self.put(x, y, '┌' + '─' * (width - 2) + '┐', 'line')
        for row in range(y + 1, y + height - 1):
            self.put(x, row, '│', 'line')
            self.put(x + width - 1, row, '│', 'line')
        self.put(x, y + height - 1, '└' + '─' * (width - 2) + '┘', 'line')
        end = self.put(x + 2, y, f' {title} ', 'title', min(len(title) + 2, width - 4))
        if note and end + len(note) + 4 <= x + width:
            self.put(x + width - len(note) - 4, y, f' {note} ', 'faint')

    def bar(self, x, y, width, fraction, style):
        filled = min(width, max(0, round(width * fraction)))
        if fraction > 0.005:
            filled = max(1, filled)
        self.put(x, y, '■' * filled, style)
        self.put(x + filled, y, '■' * (width - filled), 'line')
        return x + width

    def graph(self, x, y, width, height, values, style, maximum=None, least=1):
        maximum = maximum or max(least, max(values, default=0))
        self.put(x, y + height - 1, '▁' * width, 'line')
        for column, value in enumerate(values[-width:], width - len(values[-width:])):
            units = round(min(value / maximum, 1) * (height * 8 if height > 1 else 6))
            if value > 0:
                units = max(1, units)
            for row in range(height):
                level = max(0, min(8, units - 8 * row))
                if level:
                    self.put(x + column, y + height - 1 - row, LEVELS[level], style)

    def lines(self):
        for texts, styles in zip(self._text, self._style):
            runs, start = [], 0
            for column in range(1, self.width + 1):
                if column == self.width or styles[column] != styles[start]:
                    runs.append((''.join(texts[start:column]), styles[start]))
                    start = column
            yield runs
