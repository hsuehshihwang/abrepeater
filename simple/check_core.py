#!/usr/bin/env python3
"""Fail if a hard word's what_is / short / logic / example (or a core usage
example) uses a lemma that is not in the A1 core list.

Inflections of core lemmas are allowed (finished, bigger, children).
A documented irregular map covers forms such as kept, got, had, has, did,
done, went, came, was, were, been, gave, made, felt, planned (regular
doubling is also handled), better, later, bigger.

The target hard word itself may appear in what_is and in the example
sentence. Words from an optional phrase (e.g. 'set a screen') may appear
in what_is.

Usage:
  python3 check_core.py
  python3 check_core.py --core core.json --words words.json
  python3 check_core.py --quiet
"""
from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent

# Irregular and notable forms of core lemmas. Keys are core lemmas.
# Values are extra surface forms (beyond regular -s/-ed/-ing/-er/-est).
IRREGULAR = {
    "be": "am is are was were been being".split(),
    "have": "has had having".split(),
    "do": "does did done doing".split(),
    "go": "goes went gone going".split(),
    "come": "comes came coming".split(),
    "get": "gets got gotten getting".split(),
    "give": "gives gave given giving".split(),
    "take": "takes took taken taking".split(),
    "make": "makes made making".split(),
    "see": "sees saw seen seeing".split(),
    "look": "looks looked looking".split(),
    "hear": "hears heard hearing".split(),
    "say": "says said saying".split(),
    "tell": "tells told telling".split(),
    "ask": "asks asked asking".split(),
    "know": "knows knew known knowing".split(),
    "think": "thinks thought thinking".split(),
    "feel": "feels felt feeling".split(),
    "become": "becomes became becoming".split(),
    "bring": "brings brought bringing".split(),
    "buy": "buys bought buying".split(),
    "choose": "chooses chose chosen choosing".split(),
    "cut": "cuts cutting".split(),
    "drink": "drinks drank drunk drinking".split(),
    "eat": "eats ate eaten eating".split(),
    "find": "finds found finding".split(),
    "forget": "forgets forgot forgotten forgetting".split(),
    "grow": "grows grew grown growing".split(),
    "hide": "hides hid hidden hiding".split(),
    "hold": "holds held holding".split(),
    "hurt": "hurts hurting".split(),
    "keep": "keeps kept keeping".split(),
    "leave": "leaves left leaving".split(),
    "let": "lets letting".split(),
    "pay": "pays paid paying".split(),
    "put": "puts putting".split(),
    "read": "reads reading".split(),
    "run": "runs ran running".split(),
    "set": "sets setting".split(),
    "show": "shows showed shown showing".split(),
    "sit": "sits sat sitting".split(),
    "sleep": "sleeps slept sleeping".split(),
    "speak": "speaks spoke spoken speaking".split(),
    "stand": "stands stood standing".split(),
    "teach": "teaches taught teaching".split(),
    "write": "writes wrote written writing".split(),
    "wake": "wakes woke woken waking".split(),
    "begin": "begins began begun beginning".split(),
    "win": "wins won winning".split(),
    "wear": "wears wore worn wearing".split(),
    "meet": "meets met meeting".split(),
    "can": "cannot can't".split(),
    "will": "won't".split(),
    "person": "people".split(),
    "man": "men".split(),
    "woman": "women".split(),
    "child": "children".split(),
    "good": "better best".split(),
    "well": "better best".split(),
    "bad": "worse worst".split(),
    "late": "later latest".split(),
    "big": "bigger biggest".split(),
    # "most" is kept out of the core on purpose (say: many, but not all),
    # so it is not allowed as a form of much/many.
    "word": "words".split(),
    "bag": "bags".split(),
}

# Surface forms that are always allowed (spelling variants / contractions).
ALWAYS = {
    "i", "a", "an", "the",
    "don't", "doesn't", "didn't",
    "isn't", "aren't", "wasn't", "weren't",
    "can't", "cannot", "won't",
    "i'm", "you're", "we're", "they're",
    "he's", "she's", "it's", "that's", "there's",
}

TOKEN_RE = re.compile(r"[a-zA-Z]+(?:'[a-zA-Z]+)?")


def tokens(text: str) -> list[str]:
    return [t.lower() for t in TOKEN_RE.findall(text or "")]


def regular_forms(lemma: str) -> set[str]:
    forms = {lemma}
    if lemma.endswith("y") and len(lemma) > 1 and lemma[-2] not in "aeiou":
        forms.add(lemma[:-1] + "ies")
        forms.add(lemma[:-1] + "ied")
        forms.add(lemma + "ing")
        forms.add(lemma[:-1] + "ier")
        forms.add(lemma[:-1] + "iest")
    elif lemma.endswith(("s", "x", "z", "ch", "sh")):
        forms.add(lemma + "es")
        forms.add(lemma + "ed")
        forms.add(lemma + "ing")
    elif lemma.endswith("e"):
        forms.add(lemma + "s")
        forms.add(lemma + "d")
        forms.add(lemma[:-1] + "ing")
        forms.add(lemma + "r")
        forms.add(lemma + "st")
    else:
        forms.add(lemma + "s")
        forms.add(lemma + "ed")
        forms.add(lemma + "ing")
        forms.add(lemma + "er")
        forms.add(lemma + "est")
    # CVC doubling: plan → planned, planning; big → bigger; stop → stopped
    if (
        len(lemma) >= 3
        and lemma[-1] not in "aeiouwxy"
        and lemma[-2] in "aeiou"
        and lemma[-3] not in "aeiou"
    ):
        forms.add(lemma + lemma[-1] + "ed")
        forms.add(lemma + lemma[-1] + "ing")
        forms.add(lemma + lemma[-1] + "er")
        forms.add(lemma + lemma[-1] + "est")
    return forms


def build_allowed(core_lemmas: set[str], extra: set[str] | None = None) -> set[str]:
    allowed = set(ALWAYS)
    for w in core_lemmas:
        allowed |= regular_forms(w)
        allowed.add(w)
        for form in IRREGULAR.get(w, []):
            allowed.add(form.lower())
    if extra:
        for t in extra:
            t = t.lower()
            allowed.add(t)
            allowed |= regular_forms(t)
    return {a.lower() for a in allowed}


def core_lemmas_from(core_obj: dict) -> set[str]:
    return {item["word"].lower() for item in core_obj["words"]}


def violations(text: str, allowed: set[str]) -> list[str]:
    bad = []
    seen = set()
    for t in tokens(text):
        if t not in allowed and t not in seen:
            bad.append(t)
            seen.add(t)
    return bad


def check_words(core_obj: dict, words_obj: dict) -> list[str]:
    lemmas = core_lemmas_from(core_obj)
    errors = []
    for item in words_obj.get("words", []):
        extra = {item.get("word", "")}
        phrase = item.get("phrase") or ""
        extra.update(tokens(phrase))
        allowed = build_allowed(lemmas, extra)
        for field in ("what_is", "short", "logic", "example"):
            text = item.get(field) or ""
            bad = violations(text, allowed)
            if bad:
                errors.append(
                    f"{item.get('id')}.{field}: non-core word(s) {bad} in “{text}”"
                )
    return errors


def check_core_examples(core_obj: dict) -> list[str]:
    lemmas = core_lemmas_from(core_obj)
    allowed = build_allowed(lemmas)
    errors = []
    for item in core_obj.get("words", []):
        for i, ex in enumerate(item.get("examples") or [], 1):
            text = ex.get("en") or ""
            bad = violations(text, allowed)
            if bad:
                errors.append(
                    f"core:{item['word']}.ex{i}: non-core word(s) {bad} in “{text}”"
                )
    return errors


def used_by_index(core_obj: dict, words_obj: dict) -> dict[str, list[str]]:
    """Map each core lemma to hard-word ids that use it in 3-step + example."""
    lemmas = core_lemmas_from(core_obj)
    # surface → lemma (first wins; irregular/regular forms point at the lemma)
    surface_to_lemma: dict[str, str] = {}
    for lemma in lemmas:
        for form in regular_forms(lemma) | {lemma} | set(IRREGULAR.get(lemma, [])):
            surface_to_lemma.setdefault(form.lower(), lemma)
    index: dict[str, list[str]] = {lemma: [] for lemma in lemmas}
    for item in words_obj.get("words", []):
        wid = item.get("id") or item.get("word")
        text = " ".join(
            item.get(f) or "" for f in ("what_is", "short", "logic", "example")
        )
        seen = set()
        for tok in tokens(text):
            lemma = surface_to_lemma.get(tok)
            if lemma and lemma not in seen and lemma != (item.get("word") or "").lower():
                index[lemma].append(wid)
                seen.add(lemma)
    return index


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--core", type=Path, default=ROOT / "core.json")
    p.add_argument("--words", type=Path, default=ROOT / "words.json")
    p.add_argument("--skip-core-examples", action="store_true")
    p.add_argument("--quiet", action="store_true")
    args = p.parse_args(argv)

    core_obj = json.loads(args.core.read_text(encoding="utf-8"))
    words_obj = json.loads(args.words.read_text(encoding="utf-8"))
    errors = check_words(core_obj, words_obj)
    if not args.skip_core_examples:
        errors.extend(check_core_examples(core_obj))

    n_core = len(core_obj["words"])
    n_hard = len(words_obj["words"])
    if errors:
        print(f"check_core.py: FAIL  {len(errors)} problem(s)  (core={n_core}, hard={n_hard})")
        for e in errors:
            print("  ", e)
        return 1
    if not args.quiet:
        print(f"check_core.py: OK  core={n_core}  hard={n_hard}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
