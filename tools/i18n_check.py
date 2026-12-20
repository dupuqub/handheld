"""i18n_check.py: checks that every language dictionary has the same keys.

Looks at the console's i18n/<code>.json and each cartridge's games/<id>/i18n/<code>.json.
In each folder the first language (pt if present) is the reference. Reports keys missing
or extra in the others, empty texts, and {placeholders} that differ. Exits 1 on a problem.

    python3 tools/i18n_check.py
"""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PLACEHOLDER = re.compile(r"\{(\w+)\}")


def check(folder):
    files = sorted(folder.glob('*.json'), key=lambda p: (p.stem != 'pt', p.stem))
    if not files:
        return []
    problems = []
    dictionaries = {}
    for path in files:
        try:
            dictionaries[path.stem] = json.loads(path.read_text(encoding='utf-8'))
        except json.JSONDecodeError as error:
            problems.append(f'{path.relative_to(ROOT)}: invalid JSON ({error})')
    if not dictionaries:
        return problems
    reference, base = next(iter(dictionaries.items()))
    for code, texts in dictionaries.items():
        where = f'{folder.relative_to(ROOT)}/{code}.json'
        for key in sorted(base.keys() - texts.keys()):
            problems.append(f'{where}: missing "{key}" (present in {reference})')
        for key in sorted(texts.keys() - base.keys()):
            problems.append(f'{where}: extra "{key}" (not in {reference})')
        for key in sorted(base.keys() & texts.keys()):
            if not str(texts[key]).strip():
                problems.append(f'{where}: "{key}" is empty')
            if set(PLACEHOLDER.findall(str(texts[key]))) != set(PLACEHOLDER.findall(str(base[key]))):
                problems.append(f'{where}: "{key}" has different {{placeholders}} than {reference}')
    return problems


def main():
    folders = [ROOT / 'i18n', *sorted((ROOT / 'games').glob('*/i18n'))]
    problems = [problem for folder in folders if folder.is_dir() for problem in check(folder)]
    for problem in problems:
        print(problem)
    checked = [str(f.relative_to(ROOT)) for f in folders if f.is_dir()]
    print(f'{len(problems)} problem(s) in {", ".join(checked)}')
    return 1 if problems else 0


if __name__ == '__main__':
    sys.exit(main())
