# Little Neighbors

A sketchbook of 18 interactive animals. Move your pointer and the animals follow it. Give the fox a handful of blueberries, let the bear have a jar of honey, or choose **Feed everyone** to see all 12 snacks.

![The Little Neighbors gallery with a fox eating blueberries, a rabbit holding a carrot and Maple the bear enjoying honey](docs/screenshot.png)

## Try it

Download the project and open [index.html](index.html) in a browser. The gallery runs offline with plain HTML, CSS and JavaScript. There are no packages to install.

Choose **Treat**, **Pet**, **Boop** or **Turn**, then select an animal. In Turn mode, drag to guide its head. You can also use Tab and Enter to interact with the animals. The gallery respects your system’s reduced motion setting.

## Use an animal on your site

For a static portrait, copy any SVG from [Characters](Characters) or [Snack poses](Snack%20poses). The [Snacks](Snacks) folder contains the individual treats.

```html
<img src="Characters/fox.svg" width="160" height="160" alt="Sorrel the fox">
```

For an interactive character, copy `Web/art.js` and `Web/neighbors.js` into your project and load them in that order.

```html
<script defer src="Web/art.js"></script>
<script defer src="Web/neighbors.js"></script>

<little-neighbor animal="fox" action="treat"></little-neighbor>
```

Set `animal` to a filename from `Characters` without the `.svg` extension. Set `action` to `treat`, `pet`, `boop` or `turn`. Each character can also react to a call such as `document.querySelector("little-neighbor").react("wave")`.

## Edit the artwork

[Collection.svg](Collection.svg) contains all 48 illustrations on one sheet. Each portrait, snack and pose is also available as a separate SVG with a transparent background.

To update the interactive gallery, edit the individual SVGs and preserve the group IDs. The animation uses them to move the eyes, ears, muzzle and paws. Save the drawings as plain SVG, then run this command from the project folder with Python 3.9 or newer.

```sh
python3 Web/refresh.py
```

This rebuilds `Web/art.js`. Reload the gallery to see your changes. The combined sheet is a separate file.

## Inspiration

Inspired by [the animal sketchbook shared by @chetaslua](https://x.com/chetaslua/status/2101599959367999968). The illustrations and interactions were created for this project.

## License

The code and illustrations are available under the [MIT License](LICENSE).
