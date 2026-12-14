"""Rebuild the preview artwork from the named SVG groups. Run with Python 3."""
import json
import os
import re
import tempfile
import xml.etree.ElementTree as ET
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SVG = 'http://www.w3.org/2000/svg'
INKSCAPE = 'http://www.inkscape.org/namespaces/inkscape'
ET.register_namespace('', SVG)
ET.register_namespace('inkscape', INKSCAPE)
CAST = {
  "pig": [
    "Pip",
    "pig",
    "peach"
  ],
  "raccoon": [
    "Pockets",
    "raccoon",
    "cookie"
  ],
  "dog": [
    "Crumpet",
    "puppy",
    "biscuit"
  ],
  "sheep": [
    "Posy",
    "lamb",
    "clover"
  ],
  "fox": [
    "Sorrel",
    "fox",
    "blueberries"
  ],
  "panda": [
    "Bao",
    "panda",
    "bamboo"
  ],
  "rabbit": [
    "Clover",
    "rabbit",
    "carrot"
  ],
  "bear": [
    "Maple",
    "bear",
    "honey"
  ],
  "cat": [
    "Fig",
    "tabby cat",
    "fish"
  ],
  "koala": [
    "Moss",
    "koala",
    "eucalyptus"
  ],
  "otter": [
    "Pebble",
    "otter",
    "shell"
  ],
  "deer": [
    "Hazel",
    "fawn",
    "apple"
  ],
  "pig_scarf": [
    "Plum",
    "spotted pig",
    "peach"
  ],
  "raccoon_scarf": [
    "Thimble",
    "raccoon",
    "cookie"
  ],
  "dog_patch": [
    "Pickle",
    "spotted puppy",
    "biscuit"
  ],
  "sheep_cocoa": [
    "Mallow",
    "lamb",
    "clover"
  ],
  "fox_silver": [
    "Ash",
    "silver fox",
    "blueberries"
  ],
  "panda_specs": [
    "Dumpling",
    "panda",
    "bamboo"
  ]
}
TREATS = {
  "peach": "Peach",
  "cookie": "Oat cookie",
  "biscuit": "Bone biscuit",
  "clover": "Clover",
  "blueberries": "Blueberries",
  "bamboo": "Bamboo",
  "carrot": "Carrot",
  "honey": "Honey pot",
  "fish": "Little blue fish",
  "eucalyptus": "Eucalyptus",
  "shell": "Scallop",
  "apple": "Apple"
}

def read_svg(folder, name):
    path = ROOT / folder / (name + '.svg')
    tree = ET.parse(path).getroot()
    if tree.tag != f'{{{SVG}}}svg' or 'viewBox' not in tree.attrib:
        raise ValueError(f'{path} needs a vector artboard with a viewBox')
    for node in tree.iter():
        tag = node.tag.split('}')[-1]
        if tag not in {'svg', 'g', 'title', 'desc', 'path', 'ellipse', 'circle', 'rect',
                       'polygon', 'polyline', 'line', 'metadata', 'defs'}:
            raise ValueError(f'{path} uses an unsupported element {tag}. Save as plain SVG.')
        for attr, value in node.attrib.items():
            local = attr.split('}')[-1].lower()
            if local.startswith('on') or local == 'href' or 'url(' in value.lower():
                raise ValueError(f'{path} contains a link or event attribute')
    return tree


def find(tree, prefix, part):
    group_id = prefix + '_' + part
    node = tree.find(f".//*[@id='{group_id}']")
    if node is None:
        raise ValueError(f'Restore the {group_id} group before rebuilding')
    return node


def vector(node):
    art = deepcopy(node)
    for part in art.iter():
        part.attrib.pop(f'{{{INKSCAPE}}}label', None)
    return re.sub(r'>\s+<', '><', ET.tostring(art, encoding='unicode').strip())


def save(path, content):
    temp = None
    try:
        with tempfile.NamedTemporaryFile('w', encoding='utf8', dir=path.parent, delete=False) as f:
            temp = Path(f.name)
            f.write(content)
        os.chmod(temp, 0o644)
        os.replace(temp, path)
    finally:
        if temp is not None:
            temp.unlink(missing_ok=True)


def rebuild():
    source = {key:read_svg('Characters', key) for key in CAST}
    poses = {key:read_svg('Snack poses', key) for key in CAST}
    snacks = {key:read_svg('Snacks', key) for key in TREATS}
    artwork = {}
    for key, (name, species, treat) in CAST.items():
        figure = deepcopy(source[key])
        for part in ('head', 'ear_left', 'ear_right', 'face', 'eye_left', 'eye_right',
                     'pupil_left', 'pupil_right', 'snout', 'nose', 'blush', 'smile', 'coat_markings'):
            find(figure, key, part)
        face = find(figure, key, 'face')
        for side in ('left', 'right'):
            lid = deepcopy(find(poses[key], key, 'lid_' + side))
            lid.set('display', 'none')
            face.append(lid)
        held = deepcopy(find(poses[key], key, 'holding'))
        holder = find(held, key, 'treat')
        for part in ('paw_left', 'paw_right'):
            find(held, key, part)
        holder.remove(find(holder, key, 'snack'))
        holder.append(deepcopy(find(snacks[treat], treat, 'snack')))
        held.set('display', 'none')
        figure.append(held)
        figure.set('viewBox', '0 0 320 340')
        figure.set('width', '320')
        figure.set('height', '340')
        artwork[key] = dict(name=name, species=species, snack=TREATS[treat], svg=vector(figure))
    output = 'window.LittleNeighborArt = Object.freeze(' + json.dumps(artwork, indent=2, ensure_ascii=False) + ');\n'
    save(ROOT / 'Web' / 'art.js', output)


if __name__ == '__main__':
    rebuild()
